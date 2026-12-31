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
    await page.setViewportSize({ width: 426, height: 676 })
    const names = board.locator('.stage .point:not(.lead) .caption > span')
    await page.waitForFunction(() => document.querySelectorAll('.stage .point:not(.lead) .caption > span').length === 4)
    assert.deepEqual(await names.allTextContents(), lang === 'zh'
      ? ['接口开发', '前端开发', '回归测试', '文档编写'] : ['API', 'Frontend', 'QA', 'Docs'])
    assert.deepEqual(await names.evaluateAll(items => items.filter(i => i.scrollWidth > i.clientWidth + 1).map(i => i.textContent)), [])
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
    await page.goto(origin + '/team-board.html?empty&lang=' + lang)
    const art = board.locator('.lt-empty-tasks img')
    await art.evaluate(img => img.decode())
    assert.equal(await board.locator('.lt-split').count(), 0)
    for (const width of [280, 432, 1024]) {
      await page.setViewportSize({ width, height: 580 })
      assert.ok(await art.evaluate(img => {
        const rect = img.getBoundingClientRect()
        return rect.width > 0 && Math.abs(rect.x + rect.width / 2 - innerWidth / 2) < 2
          && img.getAnimations().length === 0
      }))
    }
    await board.locator('.lt-toggle button').first().click()
    await board.locator('[data-lumina-atlas]').waitFor()
    assert.equal(await art.count(), 0)
  }
  // Drive the production board with directory updates, as the host does.
  await page.setViewportSize({ width: 432, height: 720 })
  await page.goto(origin + '/team-board.html')
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.evaluate(async () => {
    const { Board } = await import('/__lumina/source/team/Board.jsx')
    const { makeMembers } = await import('/team-atlas/fixtures.js')
    const host = document.querySelector('main')
    const panel = document.createElement('div')
    host.replaceWith(panel)
    panel.style.height = '100dvh'
    const root = ReactDOM.createRoot(panel)
    const view = {}
    window.renderAtlasBoard = (count, nested, stale = false) => {
      const members = makeMembers(count, 'mixed', 'zh', nested)
      if (nested) members.push({ id: 'unconfirmed', name: '未确认成员', status: 'unknown', external: true })
      root.render(React.createElement(Board, {
        members, tasks: [], shared: false, stale, partial: nested, entering: false, motion: true,
        locale: 'zh', view, openMember: id => { panel.dataset.opened = id },
      }))
    }
    window.renderNarrowTasks = () => {
      const tasks = ['接口', '下载', '校验'].map((subject, i) => ({
        id: String(i), subject, blockedBy: i === 2 ? ['0', '1'] : i ? ['0'] : [], status: 'pending',
      }))
      root.render(React.createElement(Board, {
        key: 'tasks', members: makeMembers(3), tasks, shared: true, locale: 'zh',
        motion: false, view: { dependencies: true },
      }))
    }
    window.renderAtlasBoard(5, false)
  })
  const stage = board.locator('[data-lumina-atlas] .stage')
  await stage.locator('[data-node="repo-map"]').waitFor()
  await page.waitForFunction(() => document.querySelector('.stage').hasAttribute('data-lm-playing'))
  assert.equal(await stage.getAttribute('data-layout'), 'fan')
  const fanHeight = (await stage.boundingBox()).height
  await page.evaluate(() => window.renderAtlasBoard(20, false))
  await page.waitForFunction(() => document.querySelector('.stage').dataset.shifting === 'layout')
  await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(() => done()))))
  assert.equal((await stage.boundingBox()).height, fanHeight)
  assert.equal(await stage.getAttribute('data-shifting'), 'layout')
  await page.evaluate(() => window.renderAtlasBoard(150, true))
  await page.waitForFunction(() => document.querySelector('.stage').dataset.layout === 'tree')
  await page.waitForFunction(() => !document.querySelector('.stage').hasAttribute('data-shifting'))
  assert.equal(await stage.locator('[data-node]').count(), 152)
  assert.equal(await stage.locator('[data-node="file-cache"]').getAttribute('data-parent'), 'vendor-scan')
  assert.equal(await stage.locator('[data-link="unconfirmed"]').count(), 0)
  await board.getByRole('button', { name: '查找成员', exact: true }).click()
  const query = board.getByRole('searchbox')
  await query.fill('schema-check')
  await page.waitForFunction(() => document.querySelectorAll('.lt-find-panel li').length === 2)
  assert.equal(await board.locator('.lt-find-panel li').count(), 2)
  await query.fill('file-cache')
  await query.press('Enter')
  await stage.locator('[data-node="file-cache"][aria-pressed="true"]').waitFor({state:'attached'})
  assert.equal(await stage.locator('[data-node][aria-pressed="true"]').getAttribute('data-node'), 'file-cache')
  assert.deepEqual(await board.locator('.lt-lineage button').allTextContents(), ['主 Agent', 'repo-map', 'vendor-scan'])
  await board.getByRole('button', { name: '打开会话 · file-cache' }).click()
  assert.equal(await board.evaluate(el => el.parentElement.dataset.opened), 'file-cache')
  await page.evaluate(() => window.renderAtlasBoard(150, true, true))
  await board.getByText('同步中断 · 上次同步结果', { exact: true }).waitFor()
  assert.equal(await stage.getAttribute('data-lm-playing'), null)
  assert.equal(await board.locator('.lt-profile .lt-link').count(), 0)
  console.log('Client board graph passed: live roster changes, hierarchy, name collisions and stale navigation')

  // Resize the actual tab, leaving the desktop viewport unchanged.
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 1220, height: 950 })
  const resize = async width => {
    await board.evaluate((el, w) => {
      el.parentElement.style.width = w + 'px'
      el.scrollTop = 0
    }, width)
    await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(() => done()))))
  }
  await page.evaluate(() => window.renderAtlasBoard(5, false))
  await stage.locator('[data-node]').nth(6).waitFor({ state: 'detached' })
  for (const width of [210, 240, 280, 320, 432]) {
    await resize(width)
    assert.equal(await stage.locator('.caption').count(), 6, 'Fan labels at ' + width)
    assert.ok(await stage.evaluate(el => {
      const box = el.getBoundingClientRect()
      const silk = el.querySelector('.silk').getBoundingClientRect()
      return silk.height <= box.width * 1.24 && [...el.querySelectorAll('.caption,.target')].every(node => {
        const r = node.getBoundingClientRect()
        return r.left >= box.left && r.right <= box.right && r.top >= box.top && r.bottom <= box.bottom
      })
    }), 'Fan shape at ' + width)
  }
  await page.evaluate(() => window.renderAtlasBoard(8, false))
  await stage.locator('[data-node]').nth(8).waitFor({ state: 'attached' })
  for (const width of [432, 240, 432]) {
    await resize(width)
    assert.equal(await stage.getAttribute('data-layout'), width === 240 ? 'radial' : 'fan')
  }
  await page.evaluate(() => window.renderNarrowTasks())
  const jobs = board.locator('.lt-job')
  await jobs.last().click()
  for (const width of [240, 280, 432, 260]) {
    await resize(width)
    assert.equal(await board.locator('.lt-diagram path[marker-end]').count(), 3)
    assert.ok(await board.locator('.lt-diagram').evaluate(el => el.scrollWidth <= el.clientWidth))
    assert.equal(await jobs.last().getAttribute('aria-pressed'), 'true')
    const [a, b, c] = await jobs.evaluateAll(items => items.map(el => [el.offsetLeft, el.offsetTop]))
    const [forward, fixed] = width === 432 ? [0, 1] : [1, 0]
    assert.ok(a[forward] < b[forward] && b[forward] < c[forward])
    assert.ok(a[fixed] === b[fixed] && b[fixed] === c[fixed])
  }
  console.log('Narrow sidebar passed: complete fan, radial fallback, task orientation and selection')
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
