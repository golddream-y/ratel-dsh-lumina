import { requestStatus, type Request, type SessionStatus } from '../team/model.ts'
import type { ReadFace } from './send-transfer.ts'

type Attention = 'approval' | 'question' | 'review' | 'failed'
export type SessionSignalKind = Attention | 'continued' | 'running' | 'unread'
export interface SessionSignal {
  kind: SessionSignalKind
  /** Host identity, scoped to the session. Missing keys must never trigger a reminder. */
  requestKey?: string
}
export interface SessionStatusSnapshot {
  ready: boolean
  /** Keys are the exact suffix of session: and workspace: respectively. */
  sessions: ReadonlyMap<string, SessionSignal>
  groups: ReadonlyMap<string, Attention>
  failedGroups: ReadonlySet<string>
}
export interface SessionStatusAdapter extends ReadFace<SessionStatusSnapshot> {
  setEnabled(enabled: boolean): void
  dispose(): void
}

interface Catalog {
  phase: string
  ids: readonly string[]
  byId: Readonly<Record<string, { id: string; running: boolean; origin?: string; blank: boolean }>>
  projectionsBySession: Readonly<Record<string, { values: { subagentCatalog?: readonly { id: string }[] } }>>
}
interface Workspaces {
  phase: string
  state: string
  items: readonly { workspaceId: string; sessionIds: readonly string[] }[]
  archivedSessionIds: readonly string[]
}
interface Status extends SessionStatus { completionUnread: boolean }
interface Scope {
  effect(callback: () => () => void, reason: string): void
  connection: { state: ReadFace<string | undefined> }
  sessions: { list: ReadFace<Catalog> }
  workspaces: { list: ReadFace<Workspaces> }
  uiSession: { sessionStatus: ReadFace<ReadonlyMap<string, Status>> & { readingReady: ReadFace<boolean> } }
}
interface Context {
  inject?(dependencies: string[], activate: (scope: unknown) => void): unknown
}

const unavailable: SessionStatusSnapshot = {
  ready: false, sessions: new Map(), groups: new Map(), failedGroups: new Set(),
}

// The public status combines automatic and manual unread. Don't open another
// reading stream or access private records. Only decorate a new unread edge
// observed alongside the same row's live run stopping, in either event order.
// This signal never establishes *how* the turn ended.
type Run = 'armed' | 'unread' | { since: number; first: 'stop' | 'unread' }
function observeUnread(previous: Run | undefined, running: boolean, unread: boolean, now: number): Run | undefined {
  if (running && !unread) return 'armed'
  if (previous === 'unread') return unread ? 'unread' : undefined
  if (previous === undefined) return
  if (previous === 'armed') {
    if (unread && !running) return 'unread'
    return { since: now, first: running ? 'unread' : 'stop' }
  }
  if (now - previous.since > 400) return
  if (unread && !running) return 'unread'
  if (previous.first === (running ? 'unread' : 'stop')) return previous
}

function groupSummaries(workspaces: Workspaces, archived: ReadonlySet<string>, signals: ReadonlyMap<string, SessionSignal>) {
  const groups = new Map<string, Attention>()
  const failedGroups = new Set<string>()
  const attention = new Map<string, Attention>()
  for (const [id, { kind }] of signals) {
    if (kind === 'approval' || kind === 'question' || kind === 'review' || kind === 'failed') attention.set(id, kind)
  }
  if (!attention.size || workspaces.phase !== 'ready' || workspaces.state !== 'idle') return { groups, failedGroups }

  const owners = new Map<string, string | null>()
  const ungroupedArchives = new Set(archived)
  for (const { workspaceId, sessionIds } of workspaces.items) {
    // The archive-only filter is private. A mixed workspace might be visible
    // solely because of its archives, in which case its live rows are hidden.
    const ambiguous = sessionIds.some(id => archived.has(id))
    for (const id of sessionIds) {
      ungroupedArchives.delete(id)
      if (attention.has(id)) owners.set(id, ambiguous || owners.has(id) ? null : workspaceId)
    }
  }
  for (const [id, kind] of attention) {
    const owner = owners.get(id)
    if (owner === null || (owner === undefined && ungroupedArchives.size)) continue
    const group = owner ?? '' // DSH places unaccounted top-level rows under workspace:
    if (kind === 'failed') failedGroups.add(group)
    if (!groups.has(group) || groups.get(group) === 'failed') groups.set(group, kind)
  }
  return { groups, failedGroups }
}

function sameSignals(a: SessionStatusSnapshot, b: SessionStatusSnapshot) {
  if (a.ready !== b.ready || a.sessions.size !== b.sessions.size || a.groups.size !== b.groups.size
    || a.failedGroups.size !== b.failedGroups.size) return false
  for (const [id, signal] of a.sessions) {
    const next = b.sessions.get(id)
    if (signal.kind !== next?.kind || signal.requestKey !== next.requestKey) return false
  }
  for (const [id, group] of a.groups) if (b.groups.get(id) !== group) return false
  for (const id of a.failedGroups) if (!b.failedGroups.has(id)) return false
  return true
}

function observe(scope: Scope, publish: (snapshot: SessionStatusSnapshot) => void) {
  const { sessionStatus } = scope.uiSession
  const { readingReady } = sessionStatus
  const cards = new Map<Request, () => void>()
  let runs = new Map<string, Run>()
  let stopped = false
  const release: Array<() => void> = []
  function reset() {
    for (const off of cards.values()) off()
    cards.clear()
    runs.clear()
    publish(unavailable)
  }
  function sync() {
    if (stopped) return
    const list = scope.sessions.list.getSnapshot()
    if (scope.connection.state.getSnapshot() !== 'connected' || list.phase !== 'ready') return reset()
    const workspace = scope.workspaces.list.getSnapshot()
    const statuses = sessionStatus.getSnapshot()
    const reading = readingReady.getSnapshot()
    const now = performance.now()
    const next = new Map<string, Run>()
    const sessions = new Map<string, SessionSignal>()
    const pending = new Set<Request>()
    const archived = new Set(workspace.archivedSessionIds)
    for (const id of list.ids) {
      const summary = list.byId[id]
      const status = statuses.get(id)
      if (!summary || summary.id !== id || !status || summary.origin === 'side' || summary.origin === 'subagent'
        || summary.blank || archived.has(id)) continue
      const running = status.running ?? summary.running
      const request = status.pendingInteraction
      if (request) {
        if (request.sessionId !== id) continue
        try {
          // A question can change state in-place without replacing the table entry.
          pending.add(request)
          if (request.subscribe && !cards.has(request)) cards.set(request, request.subscribe(() => refresh()))
          const kind = requestStatus(request)
          if (kind === 'approval' || kind === 'question' || kind === 'review' || kind === 'continued') {
            sessions.set(id, { kind, requestKey: request.key || undefined })
          }
        } catch { /* An unavailable card keeps its native warning. */ }
        continue
      }
      const run = reading && !status.completionFailed
        ? observeUnread(runs.get(id), running, status.completionUnread, now) : undefined
      if (run) next.set(id, run)
      const children = list.projectionsBySession[id]?.values.subagentCatalog
      if (running || children?.some(child => statuses.get(child.id)?.running ?? list.byId[child.id]?.running)) {
        sessions.set(id, { kind: 'running' })
      } else if (reading && status.completionUnread && status.completionFailed) {
        sessions.set(id, { kind: 'failed' })
      } else if (run === 'unread') {
        sessions.set(id, { kind: 'unread' })
      }
    }
    runs = next
    for (const [card, off] of cards) {
      if (pending.has(card)) continue
      cards.delete(card)
      off()
    }
    publish({ ready: true, sessions, ...groupSummaries(workspace, archived, sessions) })
  }
  function refresh() {
    try { sync() } catch { reset() }
  }
  function stop() {
    if (stopped) return
    stopped = true
    for (const off of release) off()
    reset()
  }
  try {
    for (const source of [sessionStatus, readingReady, scope.connection.state, scope.sessions.list, scope.workspaces.list]) {
      release.push(source.subscribe(refresh))
    }
    refresh()
  } catch { stop() }
  return stop
}

/** Optional service bridge, independent of whether the team tab is enabled. */
export function createSessionStatusAdapter(ctx: Context): SessionStatusAdapter {
  const listeners = new Set<() => void>()
  let current = unavailable
  let active: Scope | undefined
  let enabled = true
  let stop: (() => void) | undefined
  let disposed = false
  function publish(snapshot: SessionStatusSnapshot) {
    if (sameSignals(current, snapshot)) return
    current = snapshot
    for (const listener of listeners) listener()
  }
  function sync() {
    if (active && enabled && !disposed) {
      stop ??= observe(active, publish)
    } else {
      const release = stop
      stop = undefined
      release?.()
    }
  }
  // Cordis changed nested service names in DSH 0.4. Only the installed alias
  // activates. Neither dependency should gate the rest of the plugin.
  for (const key of ['uiSession:sessionStatus', 'uiSession.sessionStatus']) {
    try {
      ctx.inject?.(['uiSession', key, 'sessions', 'workspaces', 'connection'], context => {
        if (disposed || active) return
        const scope = context as Scope
        scope.effect(() => {
          active = scope
          sync()
          return () => {
            if (active !== scope) return
            active = undefined
            sync()
          }
        }, 'ratel-lumina: sidebar status')
      })
    } catch { /* Older hosts retain the native status dots. */ }
  }
  return {
    getSnapshot: () => current,
    setEnabled(value) {
      enabled = value
      sync()
    },
    subscribe(listener) {
      if (!disposed) listeners.add(listener)
      return () => { listeners.delete(listener) }
    },
    dispose() {
      disposed = true
      listeners.clear()
      active = undefined
      sync()
    },
  }
}
