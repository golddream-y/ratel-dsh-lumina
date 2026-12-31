/** @vitest-environment jsdom */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { requestMotionFrame, cancelMotionFrame, disposeFrameScheduler } from '../src/client/core/frame-scheduler.ts'
import { setRenderBudget } from '../src/client/core/performance.ts'

let native: Map<number, FrameRequestCallback>, sequence: number
const tick = (now: number) => { const callbacks = [...native.values()]; native.clear(); callbacks.forEach(fn => fn(now)) }
beforeEach(() => {
  native = new Map(); sequence = 0
  vi.spyOn(document, 'hasFocus').mockReturnValue(true)
  vi.stubGlobal('requestAnimationFrame', (fn: FrameRequestCallback) => { native.set(++sequence, fn); return sequence })
  vi.stubGlobal('cancelAnimationFrame', (id: number) => native.delete(id))
  vi.stubGlobal('matchMedia', () => ({matches:false,addEventListener:()=>{},removeEventListener:()=>{}}))
  setRenderBudget('balanced')
})
afterEach(() => { disposeFrameScheduler(); setRenderBudget('balanced'); vi.restoreAllMocks(); vi.unstubAllGlobals() })
describe('shared rendering scheduler', () => {
  it('limits an unfocused ribbon separately and promotes the same callback on focus', () => {
    let count = 0
    let idle = true
    const draw = () => { count++; requestMotionFrame(draw, idle ? 'ribbon-idle' : 'background') }
    requestMotionFrame(draw, 'ribbon-idle')
    for (let i = 0; i <= 120; i++) tick(i * 1000 / 60)
    expect(count).toBe(17)
    idle = false
    for (let i = 121; i <= 180; i++) tick(i * 1000 / 60)
    expect(count).toBeGreaterThan(50)
    expect(native.size).toBe(1)
  })
  it('uses one native callback and keeps separate 40 / 60 fps budgets', () => {
    let background = 0, interaction = 0
    const bg = () => { background++; requestMotionFrame(bg, 'background') }
    const fg = () => { interaction++; requestMotionFrame(fg) }
    requestMotionFrame(bg, 'background'); requestMotionFrame(fg)
    expect(native.size).toBe(1)
    for(let i=0;i<=120;i++) tick(i*1000/60)
    expect(background).toBeGreaterThanOrEqual(79)
    expect(background).toBeLessThanOrEqual(81)
    expect(interaction).toBe(121)
    expect(native.size).toBe(1)
  })
  it('keeps drawing while the window is merely unfocused, and stops only when hidden', () => {
    let hidden = false
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden })
    const draw = vi.fn()
    const loop = () => { draw(); requestMotionFrame(loop, 'background') }
    requestMotionFrame(loop, 'background')

    // Losing focus is not losing sight of the window: the loop must survive it.
    window.dispatchEvent(new Event('blur'))
    expect(native.size).toBe(1)
    tick(1000)
    expect(draw).toHaveBeenCalled()

    hidden = true
    document.dispatchEvent(new Event('visibilitychange'))
    expect(native.size).toBe(0)
    expect(document.documentElement.hasAttribute('data-lumina-motion-paused')).toBe(true)
    const afterHide = draw.mock.calls.length
    tick(2000)
    expect(draw.mock.calls.length).toBe(afterHide)

    hidden = false
    document.dispatchEvent(new Event('visibilitychange'))
    expect(native.size).toBe(1)
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => false })
  })

  it('cancels the last task without leaving an idle loop behind', () => {
    const draw = vi.fn()
    const id = requestMotionFrame(draw, 'background')
    cancelMotionFrame(id)
    const next = requestMotionFrame(draw)
    cancelMotionFrame(next)
    expect(native.size).toBe(0)
  })
  it('follows the selected profile and does not let a failing task stop the others', () => {
    setRenderBudget('performance')
    const warn = vi.spyOn(console,'warn').mockImplementation(()=>{})
    let count=0
    const draw=()=>{count++;requestMotionFrame(draw,'background')}
    requestMotionFrame(()=>{throw Error('fixture')});requestMotionFrame(draw,'background')
    for(let i=0;i<=60;i++)tick(i*1000/60)
    expect(count).toBe(31)
    expect(warn).toHaveBeenCalledTimes(1)
  })
})

it('rearms retained tasks and clears a stale pause marker on focus or page restoration', () => {
  let hidden = true
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden })
  const draw=vi.fn()
  requestMotionFrame(draw,'background')
  expect(native.size).toBe(0)
  hidden=false
  // Model a return notification without the visibilitychange previously relied on.
  window.dispatchEvent(new Event('focus'))
  expect(native.size).toBe(1)
  expect(document.documentElement.hasAttribute('data-lumina-motion-paused')).toBe(false)
  window.dispatchEvent(new Event('pageshow'))
  expect(native.size).toBe(1)
  tick(1000)
  expect(draw).toHaveBeenCalledTimes(1)
  disposeFrameScheduler()
  window.dispatchEvent(new Event('focus'))
  expect(native.size).toBe(0)
  Object.defineProperty(document, 'hidden', { configurable: true, value: false })
})
