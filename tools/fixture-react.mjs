/** React 19 no longer ships UMD files. Expose the installed production
 * modules only to local demos and browser fixtures, never to the plugin. */
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'

const resolve = createRequire(import.meta.url).resolve
const dom = resolve('react-dom')
const scheduler = createRequire(dom).resolve('scheduler')

function moduleSource(entry, name) {
  const code = readFileSync(join(dirname(entry), 'cjs', name + '.production.js'), 'utf8')
  return `((exports) => {\n${code}\nreturn exports\n})({})`
}

export const reactScript = `window.React = ${moduleSource(resolve('react'), 'react')};`
export const reactDomScript = `(() => {
  const modules = { react: window.React, scheduler: ${moduleSource(scheduler, 'scheduler')} };
  const require = name => modules[name];
  modules['react-dom'] = ${moduleSource(dom, 'react-dom')};
  window.ReactDOM = { ...modules['react-dom'], ...${moduleSource(dom, 'react-dom-client')} };
})();`
