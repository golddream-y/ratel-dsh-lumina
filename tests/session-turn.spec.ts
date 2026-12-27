import { describe, expect, it, vi } from 'vitest'
import { createTurnWitness } from '../src/client/adapter/session-turn.ts'

const id = 'test-session'
const key = 'session:' + id

function turn(seq: number, number: number, kind?: string) {
  return { type: 'event', event: {
    seq, type: kind ? 'turn/end' : 'turn/start',
    data: { turn: number, reason: kind ? { kind } : undefined },
  } }
}

const start = turn(28, 4)
const done = turn(32, 4, 'completed')
const message = {
  type: 'event',
  event: { type: 'user/message', seq: 29, get data(): never { throw new Error('message accessed') } },
}
const live = { type: 'transient', get event(): never { throw new Error('live content accessed') } }

function fixture(initial: readonly unknown[] = [start, message, live]) {
  let entries = initial
  let revision = 7
  let kind = 'append'
  const getSnapshot = vi.fn(() => ({ entries, revision, change: { kind } }))
  const source = { getSnapshot, subscribe: vi.fn() }
  const active = { key: id }
  const current = { getSnapshot: () => active, subscribe: vi.fn() }
  const binding = {
    sessionId: id, eventSource: source,
    session: { getSnapshot: () => ({}), subscribe: vi.fn(), loadOlder: vi.fn() },
  }
  const ctx = {
    sessions: { binding: vi.fn(() => binding), retain: vi.fn() },
    uiSession: { current, adapter: { current } },
  }
  const publish = (next: readonly unknown[], change = 'append', version = revision + 1) => {
    entries = next
    revision = version
    kind = change
  }
  return { ctx, binding, source, active, publish, capture: createTurnWitness(ctx) }
}

describe('foreground turn witness', () => {
  it('uses two read-only snapshots and acknowledges a normal end just once', () => {
    const { capture, source, publish, binding, ctx } = fixture()
    const check = capture(key)
    expect(source.getSnapshot).toHaveBeenCalledTimes(1)
    publish([start, message, done, { type: 'event', event: { type: 'session/title' } }])
    expect(check?.()).toBe(true)
    expect(check?.()).toBe(false)
    expect(source.getSnapshot).toHaveBeenCalledTimes(2)
    expect(source.subscribe).not.toHaveBeenCalled()
    expect(ctx.sessions.retain).not.toHaveBeenCalled()
    expect(binding.session.loadOlder).not.toHaveBeenCalled()
  })

  it('borrows only a matching current binding and tolerates unavailable services', () => {
    const { capture, ctx, binding, source } = fixture()
    for (const row of ['session:', 'session:other', 'workspace:' + id, id]) {
      expect(capture(row)).toBeUndefined()
    }
    expect(ctx.sessions.binding).not.toHaveBeenCalled()
    binding.sessionId = 'wrong'
    expect(capture(key)).toBeUndefined()
    expect(source.getSnapshot).not.toHaveBeenCalled()
    expect(createTurnWitness({})(key)).toBeUndefined()
    expect(createTurnWitness({ uiSession: ctx.uiSession, sessions: { binding: () => undefined } })(key)).toBeUndefined()
    expect(createTurnWitness({ uiSession: ctx.uiSession, sessions: { binding: () => ({ session: binding.session }) } })(key)).toBeUndefined()
  })

  it('skips history, missing starts and stale windows', () => {
    expect(fixture([]).capture(key)).toBeUndefined()
    expect(fixture([message, live]).capture(key)).toBeUndefined()
    expect(fixture([start, done]).capture(key)).toBeUndefined()
    const { capture, publish } = fixture()
    const stale = capture(key)
    publish([start, done], 'append', 7)
    expect(stale?.()).toBe(false)
  })

  it.each(['aborted', 'blocked', 'error', 'max-tokens', 'interrupted', 'forked', 'unknown'])(
    'does not celebrate a %s end', reason => {
      const { capture, publish } = fixture()
      const check = capture(key)
      publish([start, message, turn(32, 4, reason)])
      expect(check?.()).toBe(false)
    })

  it('rejects a different turn, missing event, replay or later turn even when the last result succeeded', () => {
    for (const entries of [
      [start, message], [done], [start, turn(28, 4, 'completed')],
      [start, turn(32, 5, 'completed')], [turn(28, 4), done],
      [start, turn(31, 4, 'error'), done],
      [start, done, turn(33, 5)], [start, done, turn(33, 5), turn(34, 5, 'completed')],
    ]) {
      const { capture, publish } = fixture()
      const check = capture(key)
      publish(entries)
      expect(check?.()).toBe(false)
    }
    for (const change of ['replace', 'prepend', 'unknown']) {
      const { capture, publish } = fixture()
      const check = capture(key)
      publish([start, done], change)
      expect(check?.()).toBe(false)
    }
  })

  it('rejects a changed foreground session, lost event source or failed read without retrying', () => {
    const { capture, publish, active, binding, source } = fixture()
    const switched = capture(key), rebound = capture(key), failed = capture(key)
    publish([start, done])
    active.key = 'other'
    expect(switched?.()).toBe(false)
    active.key = id
    expect(switched?.()).toBe(false)
    binding.eventSource = { ...source }
    expect(rebound?.()).toBe(false)
    binding.eventSource = source
    source.getSnapshot.mockImplementation(() => { throw new Error('disconnected') })
    expect(failed?.()).toBe(false)
    expect(capture(key)).toBeUndefined()
  })
})
