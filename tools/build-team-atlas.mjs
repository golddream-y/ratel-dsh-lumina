/** Build the local atlas preview with the same React and team components as the client fixtures. */
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const require = createRequire(import.meta.url)
const root = fileURLToPath(new URL('../', import.meta.url))

export async function renderAtlas(preview = 'team-atlas') {
  const review = preview === 'coordination'
  // Resolve Vitest's build tools through their owners, including in pnpm's isolated layout.
  const vite = createRequire(require.resolve('vitest')).resolve('vite')
  const { build } = createRequire(vite)('esbuild')
  const define = { 'process.env.NODE_ENV': '"production"' }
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
<html lang="${review ? 'en' : 'zh-CN'}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>${review ? 'Ratel Lumina · Interactive demo' : '协作图谱早期稿 · Ratel Lumina'}</title>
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
