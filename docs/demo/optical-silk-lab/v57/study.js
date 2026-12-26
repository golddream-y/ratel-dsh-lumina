import { requestMotionFrame, cancelMotionFrame } from '/__lumina/source/core/frame-scheduler.js'
import { setRenderBudget, renderBudget } from '/__lumina/source/core/performance.js'
import { RIBBON_FLOW } from '/__lumina/source/style/tokens.js'

const $ = selector => document.querySelector(selector)
const stage = $('.window'), canvas = $('canvas'), card = $('.composer')
const play = $('#play'), reset = $('#reset'), slider = $('input'), output = $('output')
const theme = $('#theme'), solo = $('#solo'), ref = $('#reference'), status = $('[role="status"]')
const modes = [...document.querySelectorAll('[data-mode]')]
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const query = new URLSearchParams(location.search)
setRenderBudget('quality')
const budget = renderBudget()
const { period } = RIBBON_FLOW
slider.max = period
let running = !reduced.matches && !query.has('t')
const start = Math.max(0, Math.min(period, Number(query.get('t')) || 0))
let time = running ? 0 : period + start
let renderer, mode, scene, ticket = 0, previous = 0, active = 0, settle
let pending = Promise.resolve()
const dark = () => document.documentElement.hasAttribute('data-night')

function resize() {
  const {x,y,width,height} = canvas.getBoundingClientRect()
  if (!width || !height) return
  const scale = Math.min(devicePixelRatio,budget.ribbonDpr,Math.sqrt(budget.ribbonPixels/(width*height)))
  const w = Math.round(width*scale), h = Math.round(height*scale)
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w
    canvas.height = h
  }
  const crop = {x,y,width,height}
  scene = {frame:crop,crop,box:stage.hasAttribute('data-solo') ? null : card.getBoundingClientRect()}
  refresh()
}
function draw() {
  if (!scene || !renderer || document.hidden || mode==='banner') return
  renderer.draw({...scene, time, dark:dark()})
  const position = !running && time===2*period ? period : time%period
  slider.value = position
  output.value = position.toFixed(2)+' s'
}
function tick(now) {
  if (previous) time += Math.min(.075,(now-previous)/1000)
  previous = now
  draw()
  ticket = requestMotionFrame(tick,'background')
}
function refresh() {
  cancelMotionFrame(ticket)
  clearTimeout(settle)
  previous = 0
  const viewing = mode==='banner'
  play.textContent = running ? '暂停' : '播放'
  play.disabled = reset.disabled = viewing || reduced.matches
  solo.disabled = theme.disabled = slider.disabled = viewing
  if (!renderer || document.hidden || viewing) return
  draw()
  if (running) ticket = requestMotionFrame(tick,'background')
  // A one-off scrub can arrive while the previous GPU submission is pending.
  else settle = setTimeout(draw, 90)
}
function select(next) {
  const token = ++active
  for (const b of modes) b.setAttribute('aria-pressed', String(b.dataset.mode===next))
  renderer?.dispose()
  renderer = null
  mode = next
  ref.hidden = mode!=='banner'
  status.textContent = ''
  refresh()
  if (mode==='banner') {
    if (!ref.src) ref.src = '/__lumina/optical-banner.png'
    return
  }
  status.textContent = '正在准备光绸…'
  // A late device.dispose() also unconfigures its canvas. Finish cleanup
  // before letting a new version configure the same WebGPU context.
  pending = pending.then(() => prepare(token,next))
}
async function prepare(token,next) {
  if (token!==active) return
  const fail = error => {
    if (token !== active) return
    renderer = null
    refresh()
    status.textContent = 'WebGPU 初始化失败，请用支持 WebGPU 的浏览器打开。'
    if (error) console.error(error)
  }
  try {
    const mod = next==='client'
      ? await import('/__lumina/source/effects/optical-silk/renderer.js')
      : await import('/__lumina/source/effects/optical-silk/renderer.js?crystal')
    if (token!==active) return
    const nextGlass = await mod.createGlass(canvas,fail)
    if (token!==active) { nextGlass?.dispose(); return }
    if (!nextGlass) { fail(); return }
    renderer = nextGlass
    status.textContent = ''
    resize()
  } catch (error) { fail(error) }
}

for (const b of modes) b.onclick = () => { if (b.dataset.mode!==mode) select(b.dataset.mode) }
play.onclick = () => { running = !running; refresh() }
reset.onclick = () => { time = 0; running = true; refresh() }
slider.oninput = () => { running = false; time = period+Number(slider.value); refresh() }
theme.onclick = () => {
  theme.setAttribute('aria-pressed',String(document.documentElement.toggleAttribute('data-night')))
  refresh()
}
solo.onclick = () => {
  const hide = stage.toggleAttribute('data-solo')
  solo.textContent = hide ? '显示输入框' : '隐藏输入框'
  solo.setAttribute('aria-pressed',String(hide))
  resize()
}
document.addEventListener('keydown',e => {
  if (e.code==='Space' && !e.repeat && !e.target.closest('button,input')) {
    e.preventDefault()
    play.click()
  }
})
reduced.onchange = () => { running = false; time = period+time%period; refresh() }
document.addEventListener('visibilitychange',refresh)
const resizeObserver = new ResizeObserver(resize)
resizeObserver.observe(stage)
resizeObserver.observe(card)
addEventListener('pagehide',() => {
  ++active
  renderer?.dispose()
  renderer = null
  refresh()
})
addEventListener('pageshow',e => { if (e.persisted) select(mode) })
if (query.get('solo')==='1') solo.click()
if (query.get('tone')==='dark') theme.click()
select(query.get('mode')==='client' ? 'client' : 'crystal')
