/** Local design preview with the actual client bundle, React supplied by devDependencies. */
import { reactScript, reactDomScript } from './fixture-react.mjs'
import ts from 'typescript'
import { createServer } from 'node:http'
import { createRequire } from 'node:module'
import { readFile } from 'node:fs/promises'
import { resolve, extname, sep, dirname, relative } from 'node:path'
const root = resolve('docs/demo')
const require = createRequire(import.meta.url)
const port = Number(process.env.LUMINA_DEMO_PORT ?? 8766)
const assets = {
  '/assets/deepseek-harness-logo-v2.svg': resolve('assets/deepseek-harness-logo-v2.svg'),
  '/assets/team/empty-task-dependencies.webp': resolve('assets/team/empty-task-dependencies.webp'),
  '/assets/brand/lumina-icon.webp': resolve('assets/brand/lumina-icon.webp'),
  '/__lumina/optical-banner.png': resolve('assets/readme/hero-zh-CN-optical-v2.png'),
  '/__lumina/client.js': resolve('lib/client.js'),
  '/__lumina/silk-study.svg': resolve('assets/motion/silk-study.svg'),
  '/__lumina/brand.svg': resolve('assets/deepseek-harness-logo-v2.svg'),
  '/__lumina/reference.webp': resolve('assets/readme/hero-zh-CN.webp'),
}
createServer(async (request, response) => {
  try {
    const url = new URL(request.url, 'http://localhost')
    // Browser modules request the WebP as a script. Match the client's data URL loader.
    if (url.pathname.endsWith('.webp') && assets[url.pathname] && request.headers['sec-fetch-dest'] === 'script') {
      const data = await readFile(assets[url.pathname], 'base64')
      response.writeHead(200, { 'Content-Type': 'text/javascript', 'Vary': 'Sec-Fetch-Dest', 'Cache-Control': 'no-store' })
        .end(`export default 'data:image/webp;base64,${data}'`)
      return
    }
    if (url.pathname === '/team-atlas.html') {
      response.writeHead(302, { Location: '/archive/team-atlas.html' + url.search }).end()
      return
    }
    if (url.pathname === '/archive/team-atlas.html' || url.pathname === '/coordination.html') {
      const { renderAtlas } = await import('./build-team-atlas.mjs')
      const page = await renderAtlas(url.pathname === '/coordination.html' ? 'coordination' : 'team-atlas')
      response.writeHead(200, {'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}).end(page)
      return
    }
    if (url.pathname === '/__lumina/host-theme.css') {
      const styles = resolve(dirname(require.resolve('@deepseek-ai/dsh-client-ui-theme')), '../src/styles')
      const sheets = await Promise.all(['base', 'design-platform', 'focus', 'scrollbar'].map(
        name => readFile(resolve(styles, name + '.css'), 'utf8')))
      response.writeHead(200, { 'Content-Type': 'text/css' }).end(sheets.join('\n'))
      return
    }
    if (url.pathname === '/__lumina/react-module.js') {
      // Keep the hooks and the fixture's ReactDOM on the same React instance.
      const names = Object.keys(require('react')).filter(key => /^[a-zA-Z]\w*$/.test(key))
      response.writeHead(200, { 'Content-Type': 'text/javascript' })
        .end(`export default window.React; export const { ${names.join(', ')} } = window.React`)
      return
    }
    if (url.pathname === '/__lumina/react.js' || url.pathname === '/__lumina/react-dom.js') {
      response.writeHead(200, {'Content-Type':'text/javascript'}).end(url.pathname.endsWith('/react.js') ? reactScript : reactDomScript)
      return
    }
    if (url.pathname.startsWith('/__lumina/source/effects/optical-silk/')) {
      const name = url.pathname.split('/').pop()
      if (!/^[a-z-]+\.js$/.test(name)) { response.writeHead(403).end(); return }
      const module = await readFile(resolve('src/client/effects/optical-silk',name),'utf8')
      response.writeHead(200,{'Content-Type':'text/javascript','Cache-Control':'no-store'}).end(module.replace(/\.ts'/g, ".js'"))
      return
    }
    if(url.pathname.startsWith('/__lumina/source/')) {
      const sourceRoot=resolve('src/client')
      const name = decodeURIComponent(url.pathname.slice('/__lumina/source/'.length))
      const sourcePath = resolve(sourceRoot, name.replace(/\.js(x?)$/, '.ts$1'))
      if (!/\.jsx?$/.test(name) || !sourcePath.startsWith(sourceRoot + sep)) { response.writeHead(403).end(); return }
      const source = (await readFile(sourcePath, 'utf8')).replace(/(['"])(\.{1,2}\/[^'"]+)\.ts(x?)\1/g, '$1$2.js$3$1')
      const result = ts.transpileModule(source, {
        fileName: sourcePath,
        compilerOptions: { target: ts.ScriptTarget.ES2024, module: ts.ModuleKind.ESNext, jsx: ts.JsxEmit.React },
      })
      response.writeHead(200,{'Content-Type':'text/javascript','Cache-Control':'no-store'}).end(result.outputText);return
    }
    const shared = {'/__lumina/ribbon-art.js':'src/client/effects/composer-ribbon-art.generated.ts','/__lumina/ribbon-art-shaders.js':'src/client/effects/composer-ribbon-art-shaders.ts','/__lumina/session-galaxy-painter.js':'src/client/effects/session-galaxy-painter.ts','/__lumina/tokens.js':'src/client/style/tokens.ts'}[url.pathname]
    if (url.pathname === '/__lumina/ribbon-renderer.js') {
      response.writeHead(200,{'Content-Type':'text/javascript','Cache-Control':'no-store'}).end("export * from '/__lumina/source/effects/composer-ribbon-renderer.js'")
      return
    }
    if (shared) {
      const source = (await readFile(resolve(shared), 'utf8')).replace(/(['"])(\.{1,2}\/[^'"]+)\.ts\1/g, (_match, quote, specifier) => quote + '/__lumina/source/' + relative(resolve('src/client'), resolve(dirname(resolve(shared)), specifier + '.ts')).replace(/\.ts$/, '.js') + quote)
      const result = ts.transpileModule(source, {compilerOptions:{target:ts.ScriptTarget.ES2024,module:ts.ModuleKind.ESNext}})
      response.writeHead(200, {'Content-Type':'text/javascript','Cache-Control':'no-store'}).end(result.outputText); return
    }
    const path = assets[url.pathname] ?? resolve(root, '.' + decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname))
    if (!assets[url.pathname] && !path.startsWith(root + sep)) { response.writeHead(403).end(); return }
    let body
    try {
      body = await readFile(path)
    } catch (error) {
      // Keep previously circulated links to archived standalone studies usable.
      if (error.code !== 'ENOENT' || dirname(path) !== root || extname(path) !== '.html') throw error
      await readFile(resolve(root, 'archive', relative(root, path)))
      response.writeHead(302, { Location: '/archive/' + url.pathname.slice(1) + url.search }).end()
      return
    }
    const types = { '.js': 'text/javascript', '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png' }
    response.writeHead(200, { 'Content-Type': types[extname(path)] ?? 'application/octet-stream', 'Cache-Control': 'no-store' })
    response.end(body)
  } catch { response.writeHead(404).end('Not found') }
}).listen(port, '127.0.0.1', () => console.log(`http://127.0.0.1:${port}/`))
