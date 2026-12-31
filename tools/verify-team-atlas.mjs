/** Browser checks for the isolated graph. No DSH profile is needed. */
import { strict as assert } from 'node:assert'
import { createRequire } from 'node:module'
import { renderAtlas } from './build-team-atlas.mjs'
import { makeMembers } from '../docs/demo/team-atlas/fixtures.js'
import { labels, layout, placeNodes } from '../src/client/team/atlas/layout.ts'

const require = createRequire(import.meta.url)
const { chromium } = require(process.env.LUMINA_PLAYWRIGHT_PATH || 'playwright')
const home = { scale: 1, x: 0, y: 0 }
let layouts = 0
for (const count of [1, 2, 3, 4, 5, 6, 7, 8, 9, 20, 50, 150]) {
  for (const [w, h] of [
    [182, 236],
    [212, 488],
    [252, 290],
    [280, 275],
    [425, 330],
    [920, 600],
  ]) {
    for (const scene of ['idle', 'all', 'nested', 'mixed', 'restart', 'chain']) {
      if (scene === 'chain' && count > 12) continue
      const members = makeMembers(count, scene)
      if (scene === 'chain') {
        for (let i = 1; i < members.length; i++) members[i].parentId = members[i - 1].id
      }
      const base = layout(members, w, h)
      const singleLevel = members.slice(1).every((m) => m.parentId === members[0].id)
      const fits = count <= 5 || (count <= 8 && Math.min(h, w * 1.12) >= count * 39)
      assert.equal(base.fan, singleLevel && fits)
      if (scene === 'restart' && count >= 3) assert.equal(members.filter((m) => m.status === 'running').length, 3)
      layouts++
      const nodes = placeNodes(base, home)
      if (base.fan) {
        assert.equal(labels(nodes, w, h, true).size, nodes.length, 'Missing label at ' + [count, scene, w])
        assert(base.height <= Math.max(220, w * 1.12))
      }
      assert.equal(new Set(nodes.map((n) => n.id)).size, count + 1)
      for (const p of nodes) {
        assert(p.x >= 0 && p.x < w && p.y >= 0 && p.y < h)
        assert(!p.member.parentId || nodes.some((q) => q.id === p.member.parentId))
        for (const b of nodes.slice(p.index + 1)) {
          const gap = Math.hypot(p.x - b.x, p.y - b.y) - (p.size + b.size) / 2
          assert(gap >= 0, 'Overlap ' + [count, scene, w, p.id, b.id, gap].join(' '))
        }
      }
    }
  }
}
console.log(layouts + ' layouts: distinct nodes, reachable parents and no overlapping discs')
const browser = await chromium.launch({ channel: 'chrome', headless: true })
try {
  const page = await browser.newPage({ viewport: { width: 1320, height: 820 }, hasTouch: true })
  page.setDefaultTimeout(3200)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  const html = await renderAtlas()
  await page.setContent(html)
  const q = (s) => page.locator(s)
  const scene = q('.scenes select')
  const button = (name) => page.getByRole('button', { name, exact: true })
  const size = async (n) => {
    await q('.sizes button')
      .filter({ hasText: new RegExp('^' + n + '$') })
      .click()
    await page.waitForFunction((n) => document.querySelectorAll('[data-node]').length === n + 1, n)
  }
  const selected = () => q('[data-node][aria-pressed=true]').getAttribute('data-node')
  const point = (id) => q('[data-node="' + id + '"]')
  const settle = () => page.waitForFunction(() => !document.querySelector('.stage').hasAttribute('data-shifting'))
  const nested = button('多级委派')
  // Stop the actual browser animations at the same instant. Measure the
  // rendered paths, not just their declared target coordinates.
  const frameAt = (ms) =>
    page.evaluate((time) => {
      for (const a of document.getAnimations().filter((a) => a.id === 'atlas-shift')) {
        a.pause()
        a.currentTime = time
      }
      const center = (id) => {
        const r = document.querySelector('[data-node="' + id + '"]').getBoundingClientRect()
        return { x: r.x + r.width / 2, y: r.y + r.height / 2 }
      }
      const path = document.querySelector('.handoff path[data-phase="keep"]')
      const gap = (id, length) => {
        const p = path.getPointAtLength(length).matrixTransform(path.getScreenCTM())
        const target = center(id)
        return Math.hypot(p.x - target.x, p.y - target.y)
      }
      const joining = document.querySelector('[data-node="panel-kit"] .target')
      return {
        gap: Math.max(gap('lead', 0), gap('repo-map', path.getTotalLength())),
        repo: center('repo-map'),
        panel: center('panel-kit'),
        opacity: Number(getComputedStyle(joining).opacity),
        diameter: joining.getBoundingClientRect().width,
      }
    }, ms)
  const positions = () => q('[data-node]').evaluateAll((ns) => ns.map((n) => n.style.transform))
  const animation = () =>
    q('.ray .flux')
      .first()
      .evaluate((el) => getComputedStyle(el).transform)
  const motionState = () =>
    page.evaluate(() => ({
      poses: [...document.querySelectorAll('.ray[data-broad=true]')].map(
        (el) => getComputedStyle(el.querySelector('.fold')).d,
      ),
      offset: getComputedStyle(document.querySelector('.shuttle path')).strokeDashoffset,
    }))
  await q('.ray .flux').first().waitFor({ state: 'attached' })
  const first = await animation()
  const before = await motionState()
  await page.waitForTimeout(300)
  assert.notEqual(first, await animation())
  const after = await motionState()
  assert.equal(before.poses.length, 4)
  assert(
    before.poses.every((d, i) => d !== after.poses[i]),
    'The ribbon surface should turn under the highlight',
  )
  assert.notEqual(before.offset, after.offset, 'Light should travel down live thin paths')
  await button('暂停动效').click()
  assert.equal(await q('.flux,.fold').count(), 0)
  assert.equal(await q('.ray[data-live=true]').count(), 6)
  await button('恢复动效').click()
  await button('放大').click()
  await page.waitForTimeout(120)
  // The end of the ray and the corresponding button must travel together during zoom.
  const gap = await page.evaluate(() => {
    const path = document.querySelector('[data-atlas-glint=\"1\"]').closest('.ray').querySelector('path')
    const end = path.getPointAtLength(path.getTotalLength()).matrixTransform(path.getScreenCTM())
    const rect = document.querySelector('[data-node="repo-map"]').getBoundingClientRect()
    return Math.hypot(end.x - rect.x - rect.width / 2, end.y - rect.y - rect.height / 2)
  })
  assert(gap < 2, 'Detached ray during zoom: ' + gap)
  const zoomed = await positions()
  await button('加入一名子 Agent').click()
  assert.deepEqual((await positions()).slice(0, -1), zoomed)
  assert.equal(await q('.percent').textContent(), '133%')
  await size(3)
  assert.equal(await q('[data-lm-branch]').count(), 3)
  await button('加入一名子 Agent').click()
  assert.equal(await q('[data-lm-branch]').count(), 4)
  await size(5)
  assert.equal(await q('[data-lm-branch]').count(), 5)
  await settle()
  assert.equal(await q('.stage').getAttribute('data-layout'), 'fan')
  await size(20)
  assert.equal(await q('.stage').getAttribute('data-layout'), 'radial')
  const midway = await frameAt(181)
  assert(midway.gap < 1)
  assert(midway.opacity > 0 && midway.opacity < 1)
  await nested.click()
  const retarget = await frameAt(0)
  for (const key of ['repo', 'panel']) {
    assert(Math.hypot(retarget[key].x - midway[key].x, retarget[key].y - midway[key].y) < 1)
  }
  assert(Math.abs(retarget.opacity - midway.opacity) < 0.01)
  assert(Math.abs(retarget.diameter - midway.diameter) < 1)
  assert((await frameAt(237)).gap < 1)
  assert.equal(await q('.stage').getAttribute('data-layout'), 'tree')
  assert.equal(await point('vendor-scan').getAttribute('data-parent'), 'repo-map')
  assert.equal(await point('file-cache').getAttribute('data-parent'), 'vendor-scan')
  assert(await q('.handoff path[data-phase="out"]').count())
  assert(await q('.handoff path[data-phase="in"]').count())
  await button('暂停动效').click()
  assert.equal(await q('.handoff path').count(), 0)
  await button('恢复动效').click()
  await q('[data-row="file-cache"] .row').click()
  assert.deepEqual(await q('.lineage button').allTextContents(), ['主 Agent', 'repo-map', 'vendor-scan'])
  await button('聚焦分支').click()
  await nested.click()
  await nested.click()
  await settle()
  assert.equal(await selected(), 'file-cache')
  assert.equal(await q('.percent').textContent(), '200%')
  await q('.lineage button').last().click()
  assert.equal(await selected(), 'vendor-scan')
  await button('全景').click()
  await button('查看全部').click()
  await q('.query input').fill('schema-check')
  assert.equal(await q('.row').count(), 2)
  await q('.row').last().click()
  assert.equal(await selected(), 'refund-report')
  await q('.details .action').last().click()
  assert(await q('dialog').isVisible())
  await page.keyboard.press('Escape')
  assert.equal(await selected(), 'refund-report')
  await button('查看全部').click()
  await nested.click()
  await size(150)
  await scene.selectOption('idle')
  await settle()
  await page.waitForTimeout(260)
  assert.equal(await q('.ray[data-live=false]').count(), 150)
  assert.equal(await q('.flux,.fold').count(), 0)
  assert.equal(
    await page.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running').length),
    0,
  )
  const previous = await positions()
  await scene.selectOption('restart')
  assert.deepEqual(await positions(), previous)
  assert.equal(await q('.flux').count(), 3)
  await scene.selectOption('all')
  assert.equal(await q('.flux').count(), 7)
  assert.equal(await q('.ray[data-live=true]').count(), 150)
  assert.equal(await q('.ray[data-broad=true]').count(), 3)
  assert.equal(await q('.shuttle').count(), 4)
  const initial = await q('.shuttle').first().getAttribute('data-thread')
  await page.waitForFunction((id) => document.querySelector('.shuttle').dataset.thread !== id, initial)
  await page.keyboard.press('/')
  await q('.query input').fill('vendor-scan')
  await page.keyboard.press('Enter')
  assert.equal(await selected(), 'vendor-scan')
  await button('聚焦分支').click()
  assert.notEqual(await q('.percent').textContent(), '100%')
  const stage = q('.stage')
  const box = await stage.boundingBox()
  await page.mouse.move(box.x + 100, box.y + 70)
  await page.mouse.down()
  await page.mouse.move(box.x + 140, box.y + 102, { steps: 4 })
  await page.mouse.up()
  const afterDrag = await positions()
  await page.mouse.move(box.x + 160, box.y + 118)
  assert.deepEqual(await positions(), afterDrag)
  await button('全景').click()
  assert.equal(await selected(), 'vendor-scan')
  await button('查看全部').click()
  await point('lead').focus()
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('Enter')
  assert.notEqual(await selected(), 'lead')
  await button('查看全部').click()
  await button('共享任务').click()
  assert(await q('.tasks').getByText('未分配').isVisible())
  await page.keyboard.press('/')
  await q('.query input').fill('role-audit')
  await page.keyboard.press('Enter')
  assert(await q('.tasks').getByText('暂无负责的任务').isVisible())
  await button('成员分工').click()
  await button('右栏预览').click()
  await q('.grip').focus()
  for (let i = 0; i < 18; i++) await page.keyboard.press('ArrowLeft')
  assert((await stage.boundingBox()).height > 200)
  await button('返回宽屏').click()
  await q('.roster').evaluate((el) => (el.scrollTop = 800))
  await q('.row').nth(12).click()
  await button('查看全部').click()
  assert((await q('.roster').evaluate((el) => el.scrollTop)) >= 780)
  await button('全屏图谱').click()
  await point('lead').focus()
  await page.keyboard.press('Escape')
  assert((await q('.roster').evaluate((el) => el.scrollTop)) >= 780)
  await nested.click()
  assert(await q('.handoff path').count())
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await settle()
  await nested.click()
  assert.equal(await q('.handoff path').count(), 0)
  await page.setViewportSize({ width: 390, height: 830 })
  await scene.selectOption('mixed')
  await page.waitForTimeout(130)
  assert.equal(await q('.flux,.fold').count(), 0)
  await point('lead').tap()
  assert.equal(await selected(), 'lead')
  await button('查看全部').click()
  await button('切换明暗主题').click()
  await button('English').click()
  for (const w of [320, 390, 432, 768, 860, 1200]) {
    await page.setViewportSize({ width: w, height: 800 })
    await page.waitForTimeout(60)
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'page overflow ' + w)
    assert((await stage.boundingBox()).height > 180)
  }
  assert.deepEqual(errors, [])
  console.log(
    'Browser checks passed: motion, selection, zoom, drag, search, tasks, keyboard, touch, resizing and reduced motion',
  )
} finally {
  await browser.close()
}
