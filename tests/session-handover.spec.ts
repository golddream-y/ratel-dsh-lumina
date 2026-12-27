// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { installSessionGalaxy } from '../src/client/effects/session-galaxy.ts'

const state = vi.hoisted(() => ({ drawable: true }))
vi.mock('../src/client/effects/session-cloud-painter.ts', () => ({
  createSessionCloudPainter: () => ({ draw: () => state.drawable, setPalette: vi.fn() }),
  recoverSessionCloudCache: vi.fn(), clearSessionCloudCache: vi.fn(), readSessionCloudPalette: () => ({}),
}))
vi.mock('../src/client/effects/session-galaxy-painter.ts', () => ({ createGalaxyPainter: () => vi.fn() }))
vi.mock('../src/client/core/frame-scheduler.ts', () => ({ requestMotionFrame: vi.fn(() => 1), cancelMotionFrame: vi.fn() }))
vi.mock('../src/client/core/motion.ts', () => ({ prefersReducedMotion: () => false, watchReducedMotion: () => vi.fn() }))

let dispose = () => {}
beforeEach(() => {
  vi.useFakeTimers()
  state.drawable = true
  document.body.innerHTML = ''
  document.documentElement.dataset.lumina = 'on'
  vi.spyOn(document, 'hasFocus').mockReturnValue(true)
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(250)
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(40)
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    const icon = this.tagName.toLowerCase() === 'svg' || this.getAttribute('data-state') === 'ongoing'
    return { x: icon ? 12 : 0, y: icon ? 14 : 0, left: icon ? 12 : 0, top: icon ? 14 : 0,
      width: icon ? 12 : 250, height: icon ? 12 : 40, right: icon ? 24 : 250, bottom: icon ? 26 : 40, toJSON: () => ({}) }
  })
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({ clearRect: vi.fn(), setTransform: vi.fn() } as never)
  class Observer { observe() {} unobserve() {} disconnect() {} }
  vi.stubGlobal('ResizeObserver', Observer)
  vi.stubGlobal('IntersectionObserver', Observer)
})
afterEach(() => { dispose(); vi.useRealTimers(); vi.restoreAllMocks(); vi.unstubAllGlobals(); document.body.innerHTML = ''; delete document.documentElement.dataset.lumina })
const addRunningRow = (markup = '<span data-state="ongoing" aria-hidden="true"><span></span></span>') => {
  const row = document.createElement('div')
  row.dataset.rowKey = 'session:handover'
  row.setAttribute('role', 'treeitem')
  row.innerHTML = markup
  document.body.append(row)
  return row.querySelector('[data-state="ongoing"]')!
}

describe('session first-frame handover', () => {
  it('checks for a slightly late turn start once and drops it on a session switch', async () => {
    const completed = vi.fn(() => true)
    const capture = vi.fn<() => (() => boolean) | undefined>().mockReturnValueOnce(undefined).mockReturnValue(completed)
    dispose = installSessionGalaxy(capture)
    const spinner = addRunningRow()
    const settle = async () => { for (let i = 0; i < 4; i++) await Promise.resolve() }
    await settle()
    vi.advanceTimersByTime(250)
    expect(capture).toHaveBeenCalledTimes(2)
    const river = document.querySelector<HTMLCanvasElement>('.lumina-session-galaxy')!
    river.animate = vi.fn()
    spinner.parentElement!.setAttribute('aria-selected','false')
    await settle()
    spinner.setAttribute('data-state', 'done')
    await settle()
    vi.advanceTimersByTime(600)
    expect(completed).not.toHaveBeenCalled()
    expect(river.animate).not.toHaveBeenCalled()
  })
  it('only contracts the last visible river on a confirmed end and yields to a new request', async () => {
    const completed = vi.fn(() => true)
    dispose = installSessionGalaxy(() => completed)
    const spinner = addRunningRow()
    const settle = async () => { for (let i = 0; i < 4; i++) await Promise.resolve() }
    await settle()
    const river = document.querySelector<HTMLCanvasElement>('.lumina-session-galaxy')!
    river.animate = vi.fn()
    spinner.setAttribute('data-state', 'done')
    await settle()
    expect(completed).not.toHaveBeenCalled()
    vi.advanceTimersByTime(120)
    expect(completed).toHaveBeenCalledOnce()
    expect(river.animate).toHaveBeenCalledTimes(2)
    expect(spinner.hasAttribute('data-lumina-session-cloud-ready')).toBe(false)
    spinner.setAttribute('data-state', 'warning')
    await settle()
    expect(river.isConnected).toBe(false)
    expect(completed).toHaveBeenCalledOnce()
  })
  it.each(['error', 'warning', 'blur', 'recycled'])('does not treat %s as a completed turn', async state => {
    const completed = vi.fn(() => true)
    dispose = installSessionGalaxy(() => completed)
    const spinner = addRunningRow()
    for (let i = 0; i < 4; i++) await Promise.resolve()
    const river = document.querySelector<HTMLCanvasElement>('.lumina-session-galaxy')!
    river.animate = vi.fn()
    if (state === 'blur') window.dispatchEvent(new Event('blur'))
    if (state === 'recycled') spinner.parentElement!.dataset.rowKey = 'session:different'
    spinner.setAttribute('data-state', state === 'error' || state === 'warning' ? state : 'done')
    for (let i = 0; i < 4; i++) await Promise.resolve()
    expect(completed).not.toHaveBeenCalled()
    expect(river.animate).not.toHaveBeenCalled()
    expect(river.isConnected).toBe(false)
  })
  it.each(['workspace:other', null])('releases a connected row when its session key becomes %s', async key => {
    dispose = installSessionGalaxy()
    const spinner = addRunningRow()
    const row = spinner.parentElement!
    for (let i = 0; i < 4; i++) await Promise.resolve()
    expect(row.querySelector('.lumina-session-galaxy')).not.toBeNull()
    expect(spinner.hasAttribute('data-lumina-session-cloud-ready')).toBe(true)

    if (key === null) row.removeAttribute('data-row-key')
    else row.dataset.rowKey = key
    spinner.remove()
    for (let i = 0; i < 4; i++) await Promise.resolve()
    expect(row.isConnected).toBe(true)
    expect(row.querySelector('.lumina-session-galaxy')).toBeNull()
    expect(spinner.hasAttribute('data-lumina-session-cloud-ready')).toBe(false)
  })
  it('adopts a newly inserted spinner during microtasks without waiting for any animation frame', async () => {
    dispose = installSessionGalaxy()
    const spinner = addRunningRow()
    for (let i = 0; i < 4; i++) await Promise.resolve()
    expect(spinner.hasAttribute('data-lumina-session-cloud-ready')).toBe(true)
    expect(document.querySelectorAll('.lumina-session-galaxy')).toHaveLength(1)
    dispose()
    expect(spinner.hasAttribute('data-lumina-session-cloud-ready')).toBe(false)
    dispose = () => {}
  })
  it('still adopts the legacy svg spinner', async () => {
    dispose = installSessionGalaxy()
    const spinner = addRunningRow('<svg data-state="ongoing"></svg>')
    for (let i = 0; i < 4; i++) await Promise.resolve()
    expect(spinner.hasAttribute('data-lumina-session-cloud-ready')).toBe(true)
  })
  it('leaves the native indicator visible when the first cloud draw cannot succeed', async () => {
    state.drawable = false
    dispose = installSessionGalaxy()
    const spinner = addRunningRow()
    for (let i = 0; i < 4; i++) await Promise.resolve()
    expect(spinner.hasAttribute('data-lumina-session-cloud-ready')).toBe(false)
  })
})
