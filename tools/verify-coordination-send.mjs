/** Build with node tools/build-team-atlas.mjs --coordination first. No DSH profile required. */
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { mkdir } from 'node:fs/promises'

const require = createRequire(import.meta.url)
const { chromium } = require(process.env.LUMINA_PLAYWRIGHT_PATH || 'playwright')
const url = new URL(process.env.LUMINA_COORDINATION_URL || '../.local/diagnostics/coordination/index.html', import.meta.url)
url.hash = 'send'
const out = process.env.LUMINA_EVIDENCE_DIR
if (out) await mkdir(out, { recursive: true })
const browser = await chromium.launch({ channel: 'chrome', headless: true })
try {
  const tab = await browser.newPage({ viewport: { width: 1360, height: 900 } })
  tab.setDefaultTimeout(6000)
  const errors = []
  tab.on('pageerror', e => errors.push(e.message))
  tab.on('console', m => { if (m.type() === 'error') errors.push(m.text()) })
  await tab.addInitScript(() => {
    window.draws = 0
    const draw = WebGL2RenderingContext.prototype.drawArraysInstanced
    WebGL2RenderingContext.prototype.drawArraysInstanced = function (...args) {
      if (this.canvas.matches('.lumina-composer-ribbon')) window.draws++
      return draw.apply(this, args)
    }
  })
  await tab.goto(url.href)
  // The private preview viewer embeds the same standalone file in a frame.
  const page = await Promise.any(tab.frames().map(async frame => {
    await frame.locator('[data-composer-input]').waitFor()
    return frame
  }))
  const button = name => page.getByRole('button', { name, exact: true })
  const input = page.locator('[data-composer-input]')
  const ribbon = '.lumina-composer-ribbon'
  const shot = name => out && tab.screenshot({ path: `${out}/${name}.png` })
  const opacity = value => page.waitForFunction(([selector, value]) => {
    const el = document.querySelector(selector)
    return el && Number(getComputedStyle(el).opacity) === value
  }, [ribbon, value])
  const draws = () => page.evaluate(() => window.draws)
  const stopped = async () => {
    const count = await draws()
    await page.waitForTimeout(350)
    assert.equal(await draws(), count, 'idle or paused ribbon must stop drawing')
  }
  await opacity(.72)
  assert.equal(await input.evaluate(el => el.contains(document.activeElement)), false)
  await page.waitForFunction(() => window.draws > 0)
  await page.waitForTimeout(2100)
  await stopped()
  await shot('idle')
  const idle = await draws()
  await input.click()
  await opacity(1)
  assert.ok(await draws() > idle)
  await shot('focused')

  // Sample in the page so even the short button highlight is observed.
  const send = async (key, flow, arc = true) => {
    const draft = (await input.innerText()).trim()
    assert.ok(draft)
    await page.evaluate(() => {
      const samples = window.samples = { heads: [], arcs: [] }
      const sample = () => {
        const film = document.querySelector('.lumina-transfer[data-mode="flow"]')
        const glow = document.querySelector('.lumina-send-ripple[data-active]')
        if (film?.querySelector('.lumina-transfer-flow')) samples.heads.push(film.dataset.flowHead)
        if (glow) samples.arcs.push(getComputedStyle(glow, '::after').transform)
        window.sampling = requestAnimationFrame(sample)
      }
      sample()
    })
    if (key) await input.press('Enter')
    else await button('发送消息').click()
    await page.waitForTimeout(900)
    const { heads, arcs } = await page.evaluate(() => {
      cancelAnimationFrame(window.sampling)
      return window.samples
    })
    assert.ok(flow ? new Set(heads).size > 1 : !heads.length, 'unexpected flow frames ' + heads)
    assert.ok(arc ? new Set(arcs).size > 1 : !arcs.length, 'unexpected arc frames ' + arcs)
    assert.ok((await page.locator('[data-chat-node-key]').allInnerTexts()).some(text => text.includes(draft)))
    assert.equal(await page.locator('.lumina-transfer, [data-lumina-transfer-mask], [data-lumina-transfer-pending], [data-lumina-flow-reveal], .lumina-send-ripple:is([data-active],[data-departing])').count(), 0)
    console.log({ key, flowFrames: heads.length, arcFrames: arcs.length })
  }
  await send(true, true)
  await page.locator(ribbon).waitFor({ state: 'detached' })
  await input.fill('再检查一次导出结果。')
  await send(false, true)
  await button('仅按钮').click()
  await input.fill('检查权限。')
  await send(false, false)
  await button('流光').click()
  await button('新会话').click()
  await opacity(.72)
  assert.equal(await page.locator('[data-chat-node-key]').count(), 0)
  await button('DSH 默认').click()
  await page.locator(ribbon).waitFor({ state: 'detached' })
  await input.click()
  if (await page.evaluate(async () => !!(await navigator.gpu?.requestAdapter()))) await opacity(1)
  // Native first send moves the composer and leaves just a brief glint.
  await input.press('Shift+Enter')
  await tab.keyboard.insertText('也检查只读账号。')
  await input.press('Enter')
  await page.locator('[data-lumina-layout-handoff="active"]').waitFor({ state: 'attached' })
  await page.locator('.lumina-transfer-flow').waitFor({ state: 'attached' })
  await page.locator('.lumina-transfer').waitFor({ state: 'detached' })
  assert.equal(await page.locator('[data-chat-node-key]').count(), 1)
  await button('填入示例').click()
  const text = await input.innerText()
  await button('Claude Style').click()
  assert.equal(await input.innerText(), text)
  await button('新会话').click()
  await opacity(.72)
  await button('暂停动效').click()
  await button('恢复动效').waitFor()
  await stopped()
  await button('恢复动效').click()
  await opacity(.72)
  await tab.emulateMedia({ reducedMotion: 'reduce' })
  assert.ok(await page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches))
  await page.locator(ribbon).waitFor({ state: 'detached' })
  await input.fill('减少动态时也能提交。')
  await send(true, false, false)
  await tab.emulateMedia({ reducedMotion: 'no-preference' })
  await button('新会话').click()
  await opacity(.72)
  await page.locator('a[href="#team"]').first().click()
  await page.locator('.team-views').waitFor()
  assert.equal(await page.locator('.lumina-composer-ribbon, .lumina-transfer, .lumina-send-ripple').count(), 0)
  assert.deepEqual(errors, [])
  console.log('Coordination send checks passed')
} finally {
  await browser.close()
}
