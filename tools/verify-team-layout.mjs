/** Run with tools/serve-motion.mjs serving the production Board component. */
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
const { chromium } = require(process.env.LUMINA_PLAYWRIGHT_PATH || 'playwright')
const origin = 'http://127.0.0.1:' + (process.env.LUMINA_DEMO_PORT || 8766)
const browser = await chromium.launch({ channel: 'chrome', headless: true })
try {
  const page = await browser.newPage({ hasTouch: true, reducedMotion: 'reduce' })
  page.setDefaultTimeout(5000)
  const board = page.locator('[data-lumina-team]')
  const links = board.locator('.lt-profile .lt-link')
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  for (const lang of ['zh', 'en']) {
    await page.goto(origin + '/team-board.html?lang=' + lang)
    await links.first().waitFor()
    await page.evaluate(() => {
      const button = document.body.appendChild(document.createElement('button'))
      button.id = 'diagnostics'
      button.style.cssText = 'position:fixed;right:15px;bottom:15px;width:36px;height:36px;border-radius:50%;z-index:10'
    })
    for (const width of [426, 280, 320, 379, 380, 475, 476, 900, 1024]) {
      await page.setViewportSize({ width, height: 340 })
      // Put each reachable action level with the floating button, including intermediate rows.
      const verify = async () => {
        const failures = await board.evaluate(root => {
          const knob = document.querySelector('#diagnostics').getBoundingClientRect()
          const failures = []
          if (root.scrollWidth > root.clientWidth) failures.push('horizontal overflow')
          for (const action of root.querySelectorAll('.lt-profile .lt-link, .lt-all')) {
            const box = action.getBoundingClientRect()
            root.scrollTop += box.y + box.height / 2 - (knob.y + knob.height / 2)
            const r = action.getBoundingClientRect()
            const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)
            if (!action.contains(hit) || (r.bottom > knob.top && r.right >= knob.left)) {
              failures.push(action.getAttribute('aria-label') || action.textContent)
            }
          }
          root.scrollTop = root.scrollHeight
          if (root.querySelector('.lt-profile li:last-child').getBoundingClientRect().bottom > knob.top) {
            failures.push('last row')
          }
          return failures
        })
        assert.deepEqual(failures, [], lang + ' ' + width + 'px: ' + failures.join(', '))
      }
      assert.equal(await links.count(), 5)
      await verify()
      await links.last().tap()
      await page.locator('dialog[open] button').click()
      await board.locator('.lt-summary').last().click()
      assert.equal(await links.count(), 1)
      await verify()
      await board.locator('.lt-summary').focus()
      await page.keyboard.press('Tab')
      assert.ok(await links.evaluate(el => el.matches(':focus-visible')))
      await page.keyboard.press('Enter')
      await page.locator('dialog[open] button').click()
      await board.locator('.lt-all').click()
      assert.equal(await links.count(), 5)
    }
    console.log(lang, 'team layout, touch and keyboard navigation passed')
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
