// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { SessionSignal, SessionStatusAdapter, SessionStatusSnapshot } from '../src/client/adapter/session-status.ts'
import { installSessionAwareness } from '../src/client/effects/session-status.ts'

const mocks = vi.hoisted(() => ({
  draw: vi.fn(), tick: vi.fn(), stop: vi.fn(), clear: vi.fn(), pulse: vi.fn(),
  reduce: (_: boolean) => {},
}))
vi.mock('../src/client/core/frame-scheduler.ts', () => ({
  requestMotionFrame: mocks.tick, cancelMotionFrame: mocks.stop,
}))
vi.mock('../src/client/core/motion.ts', () => ({
  prefersReducedMotion: () => false,
  watchReducedMotion(callback: (value: boolean) => void) { mocks.reduce = callback; return () => {} },
}))
vi.mock('../src/client/effects/session-status-painter.ts', async importOriginal => ({
  ...await importOriginal<typeof import('../src/client/effects/session-status-painter.ts')>(),
  createStatusPainter: () => ({ draw: mocks.draw, clear: mocks.clear }),
}))

const empty = (): SessionStatusSnapshot => ({ ready: true, sessions: new Map(), groups: new Map(), failedGroups: new Set() })
const approval: SessionSignal = { kind: 'approval', requestKey: 'one' }
let visible: (row: Element, show: boolean) => void
let dispose = () => {}
let focused = true
function mount(initial: Record<string, SessionSignal>, animate = true) {
  let snapshot = { ...empty(), sessions: new Map(Object.entries(initial)) } as SessionStatusSnapshot
  const listeners = new Set<() => void>()
  const source: SessionStatusAdapter = {
    getSnapshot: () => snapshot, dispose() {}, setEnabled() {},
    subscribe(listener) { listeners.add(listener); return () => { listeners.delete(listener) } },
  }
  dispose = installSessionAwareness(source, animate)
  return (rows: Record<string, SessionSignal>, overrides: Partial<SessionStatusSnapshot> = {}) => {
    snapshot = { ...empty(), sessions: new Map(Object.entries(rows)), ...overrides }
    listeners.forEach(listener => listener())
  }
}

function appendRow(id: string, native = 'warning') {
  const row = document.createElement('div')
  row.dataset.rowKey = 'session:' + id
  row.setAttribute('role', 'treeitem')
  row.innerHTML = '<span><span aria-hidden="true" data-state="' + native
    + '"></span><span>native status</span></span><span>title</span><span><span aria-hidden="true">native label</span></span>'
  document.body.append(row)
  return row
}
const settle = async () => { for (let i = 0; i < 5; i++) await Promise.resolve() }
const marks = () => [...document.querySelectorAll<HTMLCanvasElement>('canvas[data-lumina-status]')]

beforeEach(() => {
  vi.useFakeTimers()
  vi.clearAllMocks()
  focused = true
  vi.spyOn(document, 'hasFocus').mockImplementation(() => focused)
  document.documentElement.dataset.lumina = 'on'
  mocks.draw.mockReturnValue(true)
  mocks.tick.mockReturnValue(1)
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function(this: HTMLCanvasElement) {
    return { canvas: this } as CanvasRenderingContext2D
  })
  Object.defineProperty(HTMLCanvasElement.prototype, 'animate', { configurable: true, value: mocks.pulse })
  vi.stubGlobal('IntersectionObserver', class {
    constructor(callback: (entries: unknown[]) => void) {
      visible = (target, show) => callback([{ target, isIntersecting: show, intersectionRatio: Number(show) }])
    }
    observe(row: Element) { queueMicrotask(() => visible(row, true)) }
    unobserve() {}
    disconnect() {}
  })
})
afterEach(() => {
  dispose()
  dispose = () => {}
  document.body.replaceChildren()
  delete document.documentElement.dataset.lumina
  Reflect.deleteProperty(HTMLCanvasElement.prototype, 'animate')
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

describe('session status handover', () => {
  it('decorates only the native primary slot, without hiding accessible text, and follows row reuse', async () => {
    const row = appendRow('a')
    appendRow('b', 'ongoing')
    const update = mount({ a: approval, b: approval, c: {kind: 'review'} })
    await settle()
    expect(marks().map(c => c.dataset.luminaStatus)).toEqual(['approval'])
    expect(marks()[0]?.getAttribute('aria-hidden')).toBe('true')
    expect(row.querySelector('[data-lumina-status-native]')?.textContent).toBe('')
    expect(row.textContent).toContain('native status')
    row.dataset.rowKey = 'session:c'
    await settle()
    expect(marks().map(c => c.dataset.luminaStatus)).toEqual(['review'])
    update({ c: {kind:'continued'} })
    await settle()
    expect(marks()).toHaveLength(0)
    expect(row.querySelector('[data-lumina-status-native]')).toBeNull()
    expect(mocks.stop).toHaveBeenCalled()
  })
  it('shares one bounded task, reassigns offscreen capacity, and leaves the native mark on failure', async () => {
    const rows = Array.from({ length: 10 }, (_, i) => appendRow(String(i)))
    mount(Object.fromEntries(rows.map((_, i) => [String(i), approval])))
    await settle()
    expect(marks()).toHaveLength(8)
    expect(mocks.tick).toHaveBeenCalledTimes(1)
    visible(rows[0]!, false)
    await settle()
    expect(rows[0]!.querySelector('canvas')).toBeNull()
    expect(rows[8]!.querySelector('canvas')).not.toBeNull()
    mocks.draw.mockReturnValue(false)
    mocks.tick.mock.calls[0]![0](800)
    expect(document.querySelector('[data-lumina-status-native]')).toBeNull()
    expect(marks()).toHaveLength(0)
  })
  it('keeps static marks with no scheduler when effects are disabled', async () => {
    appendRow('a', 'done')
    appendRow('b', 'error')
    mount({ a: {kind:'unread'}, b: {kind:'failed'} }, false)
    await settle()
    expect(marks().map(c => c.dataset.luminaStatus)).toEqual(['unread','failed'])
    expect(mocks.draw.mock.calls.every(call => call[2] === null)).toBe(true)
    expect(mocks.tick).not.toHaveBeenCalled()
    dispose()
    expect(document.querySelector('[data-lumina-status-native], [data-lumina-status-slot], canvas')).toBeNull()
    expect(document.querySelector('style[data-effect=session-status]')).toBeNull()
    dispose = () => {}
  })
  it('restores motion after a live reduced-motion toggle without a new reminder', async () => {
    appendRow('a')
    mount({a: approval})
    await settle()
    mocks.reduce(true)
    expect(mocks.stop).toHaveBeenCalled()
    expect(mocks.draw.mock.lastCall?.[2]).toBeNull()
    mocks.reduce(false)
    expect(mocks.tick).toHaveBeenCalledTimes(2)
    expect(mocks.pulse).not.toHaveBeenCalled()
  })
  it('coalesces return notifications in visible row order and never replays old or resolved requests', async () => {
    for (const id of ['old','first','second','resolved']) appendRow(id)
    const update = mount({old: approval})
    await settle()
    vi.advanceTimersByTime(250)
    expect(mocks.pulse).not.toHaveBeenCalled()
    const leave = () => { focused = false; window.dispatchEvent(new Event('blur')) }
    const enter = async () => {
      focused = true
      window.dispatchEvent(new Event('focus'))
      window.dispatchEvent(new Event('pageshow'))
      await settle()
      vi.advanceTimersByTime(250)
    }
    leave()
    update({old: approval, resolved: approval})
    update({old: approval, second: approval, first: approval})
    await enter()
    expect(mocks.pulse).toHaveBeenCalledTimes(1)
    expect(mocks.pulse.mock.contexts[0]).toBe(marks()[1])
    leave()
    await enter()
    expect(mocks.pulse).toHaveBeenCalledTimes(1)
    update({first: {...approval,requestKey:'two'}})
    await settle()
    vi.advanceTimersByTime(250)
    expect(mocks.pulse).toHaveBeenCalledTimes(2)
  })
  it('does not highlight while editing, after reconnection, or on the selected row', async () => {
    const row = appendRow('a')
    const editor = document.createElement('textarea')
    document.body.append(editor)
    const update = mount({})
    editor.focus()
    update({a: approval})
    await settle()
    vi.advanceTimersByTime(250)
    editor.blur()
    update({}, {ready:false})
    update({a: {...approval,requestKey:'two'}})
    await settle()
    vi.advanceTimersByTime(250)
    row.setAttribute('aria-selected','true')
    update({a: {...approval,requestKey:'three'}})
    await settle()
    vi.advanceTimersByTime(250)
    expect(mocks.pulse).not.toHaveBeenCalled()
  })
  it('waits for the native warning during an empty composer autofocus, without replaying later', async () => {
    const row = appendRow('a', 'ongoing')
    const editor = document.createElement('div')
    editor.innerHTML = '<div data-conversation-session="main"><div data-input-scroll><div data-composer-input role="textbox" tabindex="0"></div><div data-composer-placeholder></div></div></div>'
    document.body.append(editor)
    editor.querySelector<HTMLElement>('[data-composer-input]')!.focus()
    const update = mount({})
    update({a: approval})
    await settle()
    vi.advanceTimersByTime(190)
    expect(mocks.pulse).not.toHaveBeenCalled()
    row.querySelector('[data-state]')!.setAttribute('data-state','warning')
    await settle()
    expect(mocks.pulse).toHaveBeenCalledTimes(1)
    visible(row, false)
    await settle()
    visible(row, true)
    await settle()
    expect(mocks.pulse).toHaveBeenCalledTimes(1)
  })
  it('shares the eight-row limit with existing running clouds', async () => {
    const running = appendRow('other', 'ongoing').querySelector('[data-state]')!
    running.setAttribute('data-lumina-session-cloud-ready','')
    const list = Array.from({length:8}, (_, i) => appendRow(String(i)))
    mount(Object.fromEntries(list.map((_, i) => [String(i),approval])))
    await settle()
    expect(marks()).toHaveLength(7)
    running.removeAttribute('data-lumina-session-cloud-ready')
    await settle()
    expect(marks()).toHaveLength(8)
  })
  it('shows a folded summary with both meanings, clearing it when expanded or disconnected', async () => {
    const group = document.createElement('div')
    group.innerHTML = '<span></span><span></span><span><span>Workspace</span></span><span></span>'
    group.setAttribute('role','treeitem')
    group.dataset.rowKey = 'workspace:group'
    group.setAttribute('aria-expanded','false')
    document.body.append(group)
    const update = mount({})
    update({}, {groups: new Map([['group','question']]), failedGroups: new Set(['group'])})
    await settle()
    expect(group.querySelector('[data-lumina-summary]')?.getAttribute('aria-label')).toMatch(/input and has errors/)
    group.setAttribute('aria-expanded','true')
    await settle()
    expect(group.textContent).toBe('Workspace')
    group.setAttribute('aria-expanded','false')
    await settle()
    update({}, { ready:false })
    await settle()
    expect(group.textContent).toBe('Workspace')
  })
})
