import type { TransferServices } from './send-transfer.ts'

// Read only the public, already materialized session window. Message payloads
// are deliberately absent from this projection of the 0.3 / 0.4 contracts.
interface TurnEvent {
  readonly type: string
  readonly seq: number
  readonly data: { readonly turn: number; readonly reason?: { readonly kind: string } }
}
interface EventWindow {
  readonly revision: number
  readonly change: { readonly kind: string }
  readonly entries: readonly (
    | { readonly type: 'event'; readonly event: TurnEvent }
    | { readonly type: 'transient' }
  )[]
}
interface EventBinding {
  readonly sessionId?: string
  readonly eventSource?: { getSnapshot(): EventWindow }
}

function currentSource(ctx: TransferServices, id: string) {
  const ui = ctx.uiSession as (TransferServices['uiSession'] & { adapter?: TransferServices['uiSession'] })
  const current = ui?.adapter?.current ?? ui?.current
  if (current?.getSnapshot().key !== id) return
  // binding() only borrows an existing retention. Never open or load a session here.
  const binding = ctx.sessions?.binding(id) as EventBinding | undefined
  return binding?.sessionId === id ? binding.eventSource : undefined
}

// The newest durable boundary is decisive. Do not search past an intervening
// turn, or trust an old successful end when the current start isn't available.
function boundary(window: EventWindow, before = window.entries.length) {
  for (let i = before - 1; i >= 0; i--) {
    const entry = window.entries[i]
    if (entry?.type === 'transient') continue
    if (entry?.type !== 'event') return
    const event = entry.event
    if (event.type === 'turn/start' || event.type === 'turn/end') return { event, index: i }
  }
}

export function createTurnWitness(ctx: TransferServices): (rowKey: string) => (() => boolean) | undefined {
  return rowKey => {
    if (!rowKey.startsWith('session:')) return
    const id = rowKey.slice('session:'.length)
    if (!id) return
    try {
      const source = currentSource(ctx, id)
      if (!source) return
      const window = source.getSnapshot()
      const revision = window.revision
      if (!Number.isSafeInteger(revision) || !Array.isArray(window.entries)) return
      const start = boundary(window)?.event
      if (start?.type !== 'turn/start' || !Number.isSafeInteger(start.seq) || start.seq < 0) return
      const turn = start.data.turn
      if (!Number.isSafeInteger(turn) || turn < 0) return

      let consumed = false
      return () => {
        if (consumed) return false
        consumed = true
        try {
          if (currentSource(ctx, id) !== source) return false
          const next = source.getSnapshot()
          if (!Number.isSafeInteger(next.revision) || next.revision <= revision || !Array.isArray(next.entries)) return false
          if (next.change.kind !== 'append' && next.change.kind !== 'settle-assistant') return false
          const end = boundary(next)
          if (end?.event.type !== 'turn/end' || !Number.isSafeInteger(end.event.seq) || end.event.seq <= start.seq) return false
          if (end.event.data.turn !== turn || end.event.data.reason?.kind !== 'completed') return false
          // Both hosts retain immutable durable event objects across live appends
          // and transient settlements. Reject replayed windows even if ids agree.
          return boundary(next, end.index)?.event === start
        } catch {
          return false
        }
      }
    } catch {
      return
    }
  }
}
