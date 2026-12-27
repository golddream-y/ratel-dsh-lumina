import { describe, expect, it, vi } from 'vitest'
import { createSessionStatusAdapter } from '../src/client/adapter/session-status.ts'
import type { Request } from '../src/client/team/model.ts'

function source<T>(value: T) {
  const listeners = new Set<() => void>()
  return {
    getSnapshot: () => value,
    subscribe(fn: () => void) {
      listeners.add(fn)
      return () => { listeners.delete(fn) }
    },
    set(next: T) { value = next; for (const listener of listeners) listener() },
    count: () => listeners.size,
  }
}

const idle = { running: false, completionUnread: false, completionFailed: false }
const failure = { ...idle, completionUnread: true, completionFailed: true }
const running = { ...idle, running: true }
const unread = { ...idle, completionUnread: true }
const approval = { kind: 'approval', sessionId: 'a', key: 'one', answerable: true }
type Row = typeof idle & { pendingInteraction?: Request }

function setup(alias = 'uiSession:sessionStatus', initial: Row = idle) {
  const state = source('connected')
  const readingReady = source(true)
  const status = Object.assign(source(new Map<string, Row>([['a', initial]])), { readingReady })
  const summary = (id: string, origin?: string) => ({ id, origin, running: false, blank: false })
  const catalog = {
    phase: 'ready',
    ids: ['a', 'b', 'child', 'side', 'blank', 'other'],
    byId: {
      a: summary('a'), b: summary('b'), child: summary('child', 'subagent'),
      side: summary('side', 'side'), blank: { ...summary('blank'), blank: true }, other: summary('other'),
    },
    projectionsBySession: { a: { values: { subagentCatalog: [{ id: 'child' }] } } },
  }
  const list = source(catalog)
  const workspace = {
    phase: 'ready', state: 'idle', archivedSessionIds: [] as string[],
    items: [{ workspaceId: 'nested:one', sessionIds: ['a', 'b', 'child', 'side', 'blank'] }],
  }
  const groups = source(workspace)
  let cleanup: (() => void) | undefined
  const adapter = createSessionStatusAdapter({
    inject(deps, activate) {
      if (!deps.includes(alias)) return
      expect(deps).toEqual(expect.arrayContaining(['uiSession', 'sessions', 'workspaces', 'connection']))
      activate({
        effect(start: () => () => void) { cleanup = start() },
        uiSession: { sessionStatus: status }, sessions: { list }, workspaces: { list: groups }, connection: { state },
      })
    },
  })
  const set = (a: Row, b: Row = idle) => status.set(new Map([['a', a], ['b', b]]))
  const row = () => adapter.getSnapshot().sessions.get('a')
  return { state, status, readingReady, list, catalog, groups, workspace, adapter, set, row, unload: () => cleanup?.() }
}

describe('optional DSH sidebar status projection', () => {
  it.each(['uiSession.sessionStatus', 'uiSession:sessionStatus'])('uses the %s service without occupying a UI slot', alias => {
    const { adapter, set, row } = setup(alias)
    expect(adapter.getSnapshot().ready).toBe(true)
    const changed = vi.fn()
    adapter.subscribe(changed)
    set({ ...running, pendingInteraction: approval })
    expect(row()).toEqual({ kind: 'approval', requestKey: 'one' })
    set({ ...running, pendingInteraction: { ...approval } })
    expect(changed).toHaveBeenCalledTimes(1)
    set({ ...running, pendingInteraction: { ...approval, key: 'two' } })
    expect(row()?.requestKey).toBe('two')
    expect(changed).toHaveBeenCalledTimes(2)
    for (const invalid of [{ sessionId: 'b' }, { answerable: false }, { review: {} }, { kind: 'other' }]) {
      set({ ...running, pendingInteraction: { ...approval, ...invalid } })
      expect(row()).toBeUndefined()
    }
    set(running)
    expect(row()?.kind).toBe('running')
    adapter.dispose()
  })

  it('listens to the card itself, drops continued requests from summaries and releases replaced cards', () => {
    const { adapter, set, row } = setup()
    const snapshot = source({ state: 'open', closed: false, channel: 'waterfall' })
    const card = { ...snapshot, sessionId: 'a', key: 'q1', kind: 'question' }
    set({ ...running, pendingInteraction: card })
    expect(row()?.kind).toBe('question')
    expect(snapshot.count()).toBe(1)
    snapshot.set({ state: 'continued', closed: false, channel: 'rpc' })
    expect(row()?.kind).toBe('continued')
    expect(adapter.getSnapshot().groups.size).toBe(0)
    snapshot.set({ state: 'open', closed: true, channel: 'waterfall' })
    expect(row()).toBeUndefined()
    set({ ...idle, pendingInteraction: { ...card, kind: 'plan-review', key: 'p1' } })
    snapshot.set({ state: 'open', closed: false, channel: 'waterfall' })
    expect(row()).toEqual({ kind: 'review', requestKey: 'p1' })
    expect(snapshot.count()).toBe(1)
    set(idle)
    expect(snapshot.count()).toBe(0)
    adapter.dispose()
  })

  it('matches workspace identities even while folded and omits uncertain archive-only groups', () => {
    const { adapter, groups, workspace, set, status, list, catalog } = setup()
    const snapshot = adapter.getSnapshot
    set({ ...idle, pendingInteraction: approval }, failure)
    expect(snapshot().groups.get('nested:one')).toBe('approval')
    expect(snapshot().failedGroups.has('nested:one')).toBe(true)
    groups.set({ ...workspace, archivedSessionIds: ['b'] })
    expect(snapshot().groups.size).toBe(0)
    expect(snapshot().sessions.has('b')).toBe(false)
    groups.set({ ...workspace, items: [...workspace.items, { workspaceId: 'two', sessionIds: ['a'] }] })
    expect(snapshot().groups.get('nested:one')).toBe('failed')
    expect(snapshot().groups.has('two')).toBe(false)
    groups.set(workspace)
    status.set(new Map([['child', failure], ['side', failure], ['blank', failure], ['other', failure]]))
    expect([...snapshot().groups]).toEqual([['', 'failed']])
    groups.set({ ...workspace, archivedSessionIds: ['unknown:old'] })
    expect(snapshot().groups.size).toBe(0)
    groups.set({ ...workspace, phase: 'pending' })
    expect(snapshot().groups.size).toBe(0)
    list.set({ ...catalog, phase: 'pending' })
    expect(snapshot().ready).toBe(false)
    expect(snapshot().sessions.size).toBe(0)
    adapter.dispose()
  })

  it('preserves host precedence when the root or a child is still busy', () => {
    const { adapter, status, row, set } = setup()
    status.set(new Map([['a', failure], ['child', running]]))
    expect(row()?.kind).toBe('running')
    expect(adapter.getSnapshot().groups.size).toBe(0)
    set({ ...failure, running: true })
    expect(row()?.kind).toBe('running')
    set(failure)
    expect(row()?.kind).toBe('failed')
    expect(adapter.getSnapshot().groups.get('nested:one')).toBe('failed')
    adapter.dispose()
  })

  it('isolates stale question cards and never reads the session title or request body', () => {
    const { adapter, list, catalog, set, row } = setup()
    const forbidden = vi.fn(() => { throw new Error('body access') })
    Object.defineProperty(catalog.byId.a, 'title', { get: forbidden })
    list.set(catalog)
    const pendingInteraction = { kind: 'question', sessionId: 'a', getSnapshot() { throw new Error('stale') } }
    Object.defineProperty(pendingInteraction, 'questions', { get: forbidden })
    set({ ...running, pendingInteraction }, failure)
    expect(row()).toBeUndefined()
    expect(adapter.getSnapshot().sessions.get('b')?.kind).toBe('failed')
    expect(forbidden).not.toHaveBeenCalled()
    adapter.dispose()
  })

  it('only decorates new unread edges paired with a live run, never old or later manual marks', () => {
    const { adapter, set, row } = setup(undefined, unread)
    expect(row()).toBeUndefined()
    set(idle)
    set(unread)
    expect(row()).toBeUndefined()
    set(running)
    set(unread)
    expect(row()?.kind).toBe('unread')
    expect(adapter.getSnapshot().groups.size).toBe(0)
    set(idle)
    set(unread)
    expect(row()).toBeUndefined()
    const clock = vi.spyOn(performance, 'now').mockReturnValue(10)
    try {
      set(running)
      set({ ...running, completionUnread: true })
      expect(row()?.kind).toBe('running')
      set(unread)
      expect(row()?.kind).toBe('unread')
      set(running)
      set(idle)
      clock.mockReturnValue(1010)
      set(unread)
      expect(row()).toBeUndefined()
    } finally {
      clock.mockRestore()
      adapter.dispose()
    }
  })

  it('withdraws stale facts on disconnect and never carries evidence across a replaced baseline', () => {
    const { adapter, state, readingReady, set, row, status, list, groups, unload } = setup()
    set(running)
    state.set('disconnected')
    expect(adapter.getSnapshot().ready).toBe(false)
    set(unread)
    state.set('connected')
    expect(row()).toBeUndefined()
    set(failure)
    readingReady.set(false)
    expect(row()).toBeUndefined()
    set({ ...running, pendingInteraction: approval })
    expect(row()?.kind).toBe('approval')
    unload()
    adapter.dispose()
    for (const input of [state, readingReady, status, list, groups]) expect(input.count()).toBe(0)
    expect(adapter.getSnapshot().ready).toBe(false)
  })

  it('suspends both row and card subscriptions while disabled, then takes a new baseline', () => {
    const { adapter, state, readingReady, set, row, status, list, groups } = setup()
    const card = source({ state: 'open', closed: false, channel: 'waterfall' })
    set({ ...running, pendingInteraction: { ...card, sessionId: 'a', key: 'q1', kind: 'question' } })
    expect(card.count()).toBe(1)
    adapter.setEnabled(false)
    for (const input of [state, readingReady, status, list, groups, card]) expect(input.count()).toBe(0)
    expect(adapter.getSnapshot().ready).toBe(false)
    set(unread)
    adapter.setEnabled(true)
    adapter.setEnabled(true)
    expect(row()).toBeUndefined()
    expect(status.count()).toBe(1)
    set(failure)
    expect(row()?.kind).toBe('failed')
    adapter.dispose()
    adapter.setEnabled(true)
    expect(status.count()).toBe(0)
  })

  it('leaves the sidebar native if optional services are absent', () => {
    for (const host of [{}, { inject() { throw new Error('unavailable') } }]) {
      const adapter = createSessionStatusAdapter(host)
      expect(adapter.getSnapshot().ready).toBe(false)
      adapter.dispose()
    }
  })
})
