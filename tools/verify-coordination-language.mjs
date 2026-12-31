/** Check the same entry points in a local build or the deployed Pages demo. */
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { createRequire } from 'node:module'

const { chromium } = createRequire(import.meta.url)(process.env.LUMINA_PLAYWRIGHT_PATH || 'playwright')
const base = new URL(process.env.LUMINA_COORDINATION_URL || '../.local/diagnostics/coordination/index.html', import.meta.url)
const browser = await chromium.launch({ channel: 'chrome', headless: true })
try {
  // A Chinese browser must still see English at the unqualified About link.
  const tab = await browser.newPage({ locale: 'zh-CN', viewport: {width: 1440, height: 930} })
  const errors = []
  tab.on('pageerror', error => errors.push(error.message))
  const switchLanguage = () => tab.locator('.options .language').click()
  const button = name => tab.getByRole('button', { name, exact: true })
  const scene = id => tab.locator('.review[data-scene="' + id + '"] main .heading h1').waitFor()
  const expectLanguage = async lang => {
    assert.equal(await tab.locator('html').getAttribute('lang'), lang === 'en' ? 'en' : 'zh-CN')
    assert.equal(await tab.locator('.language').innerText(), lang === 'en' ? '中文' : 'English')
    const label = await tab.locator('main').getAttribute('aria-label')
    assert.equal(await tab.title(), label + ' · Ratel Lumina')
    assert.equal(/[\p{Script=Han}]/u.test(label), lang === 'zh')
  }
  await tab.goto(base.href)
  await scene('team')
  await expectLanguage('en')
  const routes = await tab.locator('nav a').evaluateAll(links => links.map(a => a.hash))
  assert.equal(routes.length, 11)
  for (const [file, lang] of [['README.md', 'en'], ['README.zh.md', 'zh']]) {
    const source = await readFile(new URL('../' + file, import.meta.url), 'utf8')
    const links = source.match(/https:\/\/golddream-y\.github\.io\/ratel-dsh-lumina\/[^)\s]*/g) ?? []
    const urls = links.map(link => new URL(link))
    for (const url of urls) assert.equal(url.searchParams.get('lang'), lang, file + ' ' + url.href)
    assert.deepEqual(new Set(urls.map(url => url.hash)), new Set(['', ...routes]), file)
  }

  for (const width of [1440, 390]) {
    await tab.setViewportSize({ width, height: width === 390 ? 844 : 930 })
    for (const hash of routes) {
      if (await tab.locator('.browse').isVisible()) await tab.locator('.browse').click()
      await tab.locator('nav a[href="' + hash + '"]').click()
      await scene(hash.slice(1))
      await expectLanguage('en')
      const text = await tab.locator('main, nav').evaluateAll(areas => areas.flatMap(root => [
        root.innerText, ...Array.from(root.querySelectorAll('*'), el =>
          [el.title, el.alt, el.placeholder, el.dataset.placeholder, el.getAttribute('aria-label')].join(' ')),
      ]).join('\n'))
      assert.doesNotMatch(text, /\p{Script=Han}/u, hash + ' has untranslated text')
      assert(await tab.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), hash + ' at ' + width)
      await switchLanguage()
      assert.equal(new URL(tab.url()).hash, hash)
      await expectLanguage('zh')
      await switchLanguage()
      await expectLanguage('en')
    }
    console.log('Verified both languages across all scenes at', width)
  }

  const visit = async suffix => tab.goto(new URL(suffix, base).href)
  await visit('?lang=zh&count=20&nested=1#team')
  await scene('team')
  await expectLanguage('zh')
  await button('切换明暗').click()
  await button('模拟回应').click()
  await switchLanguage()
  const url = new URL(tab.url())
  assert.equal(url.hash, '#team')
  assert.equal(url.searchParams.get('lang'), 'en')
  assert.equal(url.searchParams.get('count'), '20')
  assert.equal(url.searchParams.get('nested'), '1')
  assert.equal(await tab.locator('.stepper output').innerText(), '20')
  assert.equal(await button('Two levels').getAttribute('aria-pressed'), 'true')
  assert.equal(await tab.locator('.review').getAttribute('data-dark'), 'true')
  await button('Finish API').waitFor()
  await visit('?lang=en#send')
  await scene('send')
  await expectLanguage('en')
  const draft = tab.locator('[data-composer-input]')
  await draft.fill('My own draft')
  await switchLanguage()
  assert.equal(await draft.innerText(), 'My own draft')
  assert.equal(new URL(tab.url()).searchParams.get('lang'), 'zh')
  await tab.reload()
  await scene('send')
  await expectLanguage('zh')
  await visit('?lang=unknown#tasks')
  await scene('tasks')
  await expectLanguage('en')
  assert.deepEqual(errors, [])
  console.log('Verified README links, language fallback, shared links, drafts, theme and team progress')
} finally { await browser.close() }
