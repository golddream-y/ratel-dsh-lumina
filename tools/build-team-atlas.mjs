/** Build the local atlas preview with the same React and team components as the client fixtures. */
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const require = createRequire(import.meta.url)
const root = fileURLToPath(new URL('../', import.meta.url))

// Package the existing fixture for the review page, including the same client
// modules served by serve-motion. No second copy of the demo source to maintain.
async function taskPreview(build) {
  const dir = join(root, 'docs/demo')
  const read = file => readFile(join(dir, file), 'utf8')
  let html = (await read('team-workspace.html'))
    .replace('<div id="app">', '<div id="app" data-scene="empty">')
    .replace('</head>', '<style>[data-scene="empty"] :is(.graph-switch, .demo-actions) { display: none }</style></head>')
  for (const [tag, file] of html.matchAll(/<link rel="stylesheet" href="([^"]+)">/g)) {
    const css = await read(file)
    html = html.replace(tag, () => `<style>${css}</style>`)
  }
  for (const [file, type] of html.matchAll(/\.\.\/\.\.\/assets\/[\w/-]+\.(svg|webp)/g)) {
    const data = await readFile(resolve(dir, file), 'base64')
    html = html.replaceAll(file, `data:image/${type === 'svg' ? 'svg+xml' : type};base64,${data}`)
  }
  const scripts = /<script src="([^"]+)"><\/script>/g
  const sources = await Promise.all(Array.from(html.matchAll(scripts), ([, file]) => read(file)))
  const result = await build({
    stdin: { contents: sources.join('\n;\n'), resolveDir: dir },
    plugins: [{
      name: 'lumina-demo-sources',
      setup(api) {
        api.onResolve({ filter: /^\/__lumina\/source\// }, ({ path }) => ({
          path: join(root, 'src/client', path.slice('/__lumina/source/'.length).replace(/\.js$/, '.ts')),
        }))
      },
    }],
    bundle: true, minify: true, write: false, target: 'es2022', supported: { 'inline-script': true },
  })
  return html.replace(scripts, '').replace('</body>', () => `<script>${result.outputFiles[0].text}</script></body>`)
}

export async function renderAtlas(preview = 'team-atlas') {
  const review = preview === 'coordination'
  // Resolve Vitest's build tools through their owners, including in pnpm's isolated layout.
  const vite = createRequire(require.resolve('vitest')).resolve('vite')
  const { build } = createRequire(vite)('esbuild')
  const define = { 'process.env.NODE_ENV': '"production"' }
  if (review) {
    define.__TASKS_HTML__ = JSON.stringify(await taskPreview(build))
  }
  const { outputFiles } = await build({
    absWorkingDir: root,
    entryPoints: [review ? 'docs/demo/coordination/main.jsx' : 'docs/demo/archive/team-atlas/main.jsx'],
    outfile: 'atlas.js',
    bundle: true,
    write: false,
    minify: true,
    target: 'es2022',
    jsx: 'automatic',
    define,
    loader: { '.svg': 'dataurl', '.webp': 'dataurl', '.png': 'dataurl' },
    supported: { 'inline-script': true, 'inline-style': true },
    legalComments: 'eof',
  })
  const js = outputFiles.find(file => file.path.endsWith('.js')).text
  const css = outputFiles.find(file => file.path.endsWith('.css')).text
  // React, React DOM and Scheduler share the same MIT notice.
  const license = await readFile(join(dirname(require.resolve('react')), 'LICENSE'), 'utf8')
  return `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>${review ? 'Ratel Lumina · 主原型' : '协作图谱早期稿 · Ratel Lumina'}</title>
  <link rel="icon" href="data:,">
  <style>${css}</style>
</head>
<body>
  <div id="app"></div>
  <script>/*! React, React DOM and Scheduler
${license}*/
${js}</script>
</body>
</html>
`
}

if (import.meta.main) {
  const preview = process.argv.includes('--coordination') ? 'coordination' : 'team-atlas'
  const target = join(root, '.local/diagnostics', preview, 'index.html')
  await mkdir(dirname(target), { recursive: true })
  await writeFile(target, await renderAtlas(preview))
  console.log(target)
}
