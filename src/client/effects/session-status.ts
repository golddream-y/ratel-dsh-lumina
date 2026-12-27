import type { LuminaClientContext } from '../index.ts'
import type { SessionSignal, SessionStatusAdapter, SessionStatusSnapshot } from '../adapter/session-status.ts'
import { editingInProgress, foldedTitle, runningCloudCount, sidebarDot, sidebarRequestLabel, sidebarStatusChanged, sidebarStatusRows } from '../adapter/targets.ts'
import { cancelMotionFrame, requestMotionFrame } from '../core/frame-scheduler.ts'
import { prefersReducedMotion, watchReducedMotion } from '../core/motion.ts'
import { renderBudget, SESSION_VISIBLE_LIMIT } from '../core/performance.ts'
import { en, LUMINA_LOCALE_NAMESPACE } from '../locales.ts'
import { clearSessionCloudCache, recoverSessionCloudCache } from './session-cloud-painter.ts'
import { createStatusPainter, isStatusPhase, statusOffset, type StatusPhase } from './session-status-painter.ts'
import { installStatusStyles, pulseStatus } from './session-status-view.ts'

interface Mark {
  id: string
  phase: StatusPhase
  dot: HTMLElement
  slot: HTMLElement
  label: HTMLElement | null
  context: CanvasRenderingContext2D
  seconds: number
  failed?: boolean
}

const nativeState = { approval: 'warning', question: 'warning', review: 'warning', failed: 'error', unread: 'done' }
const request = (signal?: SessionSignal) => signal?.kind === 'approval' || signal?.kind === 'question' || signal?.kind === 'review'

function release(mark: Mark) {
  mark.context.canvas.remove()
  mark.dot.removeAttribute('data-lumina-status-native')
  mark.slot.removeAttribute('data-lumina-status-slot')
  mark.label?.removeAttribute('data-lumina-status-label')
}

function prepare(row: HTMLElement, id: string, dot: HTMLElement, phase: StatusPhase) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = renderBudget().cloudResolution
  canvas.setAttribute('aria-hidden', 'true')
  canvas.dataset.luminaStatus = phase
  const context = canvas.getContext('2d')
  if (!context) return
  const label = nativeState[phase] === 'warning' ? sidebarRequestLabel(row) : null
  return { id, phase, dot, slot: dot.parentElement!, label, context, seconds: statusOffset(id, phase) }
}

/** Status is host-owned. Each foreground visit coalesces new requests, never old reminders. */
export function installSessionAwareness(source: SessionStatusAdapter, animate: boolean, locale?: LuminaClientContext['locale']) {
  if (typeof IntersectionObserver === 'undefined') return () => {}
  const painter = createStatusPainter(renderBudget())
  const marks = new Map<HTMLElement, Mark>()
  const badges = new Map<HTMLElement, HTMLElement>()
  const observed = new Set<HTMLElement>()
  const visible = new Set<HTMLElement>()
  const lifetime = new AbortController()
  const events = { capture: true, signal: lifetime.signal }
  const style = installStatusStyles()
  let frame = 0, last = 0, disposed = false, queued = false
  let focused = document.hasFocus(), dragging = false, composing = false
  let reduced = prefersReducedMotion()
  let baseline: SessionStatusSnapshot | undefined
  let notice: ReturnType<typeof setTimeout> | undefined
  const pending = new Map<string, SessionSignal>()
  const seen = new Set<string>()
  const moving = () => animate && focused && !document.hidden && !reduced
  const interrupted = () => composing || dragging || editingInProgress() || window.getSelection()?.isCollapsed === false

  function paint(mark: Mark, time: number | null) {
    if (painter.draw(mark.context, mark.phase, time)) return true
    release(mark)
    mark.failed = true
    return false
  }
  function draw(now: number) {
    frame = 0
    if (disposed || !moving()) return
    const elapsed = last ? Math.min(100, now - last) / 1000 : 0
    last = now
    let alive = false
    for (const mark of marks.values()) {
      if (mark.failed) continue
      mark.seconds += elapsed
      if (paint(mark, mark.seconds)) alive = true
    }
    if (alive) frame = requestMotionFrame(draw, 'background')
  }
  function refreshClock() {
    if (moving() && [...marks.values()].some(mark => !mark.failed)) {
      if (!frame) frame = requestMotionFrame(draw, 'background')
      return
    }
    if (frame) cancelMotionFrame(frame)
    frame = last = 0
  }

  function updateBadge(title: HTMLElement, summary: 'pending' | 'failed' | 'both') {
    const key = summary === 'failed' ? 'sessionGroupFailed' : 'sessionGroupPending'
    const translate = locale?.bind(LUMINA_LOCALE_NAMESPACE)
    const text = translate?.(key) || en[key]
    const description = summary === 'both' ? translate?.('sessionGroupBoth') || en.sessionGroupBoth : text
    let badge = badges.get(title)
    if (!badge) {
      badge = document.createElement('span')
      badge.setAttribute('role', 'img')
      badges.set(title, badge)
    }
    badge.dataset.luminaSummary = summary
    if (badge.textContent !== text) badge.textContent = text
    badge.setAttribute('aria-label', description)
    title.dataset.luminaSummaryTitle = ''
    if (badge.parentNode !== title) title.append(badge)
  }

  function reconcile() {
    queued = false
    if (disposed) return
    const snapshot = source.getSnapshot()
    const rows = new Set<HTMLElement>()
    const titles = new Set<HTMLElement>()
    const next = new Map<HTMLElement, Mark>()
    const visibleLimit = SESSION_VISIBLE_LIMIT - runningCloudCount()
    const candidates = snapshot.ready && !document.hidden ? sidebarStatusRows() : []
    for (const row of candidates) {
      const key = row.dataset.rowKey!
      if (key.startsWith('workspace:')) {
        const id = key.slice('workspace:'.length)
        const kind = snapshot.groups.get(id)
        const title = kind && foldedTitle(row)
        if (title) {
          updateBadge(title, kind === 'failed' ? 'failed' : snapshot.failedGroups.has(id) ? 'both' : 'pending')
          titles.add(title)
        }
        continue
      }
      const id = key.slice('session:'.length)
      const phase = snapshot.sessions.get(id)?.kind
      if (!phase || !isStatusPhase(phase)) continue
      const dot = sidebarDot(row)
      if (!dot || dot.dataset.state !== nativeState[phase]) continue
      rows.add(row)
      if (!observed.has(row)) {
        observed.add(row)
        intersection.observe(row)
      }
      if (!visible.has(row) || next.size >= visibleLimit) continue
      const old = marks.get(row)
      if (old && old.id === id && old.phase === phase && old.dot === dot && old.slot === dot.parentElement
        && (old.failed || old.context.canvas.parentElement === old.slot) && (!old.label || old.label.isConnected)) {
        next.set(row, old)
        continue
      }
      const mark = prepare(row, id, dot, phase)
      if (mark) next.set(row, mark)
    }
    for (const row of observed) if (!rows.has(row)) {
      observed.delete(row)
      visible.delete(row)
      intersection.unobserve(row)
    }
    for (const [title, badge] of badges) if (!titles.has(title)) {
      badge.remove()
      title.removeAttribute('data-lumina-summary-title')
      badges.delete(title)
    }
    for (const [row, mark] of marks) if (mark !== next.get(row)) {
      release(mark)
      marks.delete(row)
    }
    for (const [row, mark] of next) {
      if (marks.has(row)) continue
      marks.set(row, mark)
      if (!paint(mark, moving() ? mark.seconds : null)) continue
      mark.slot.append(mark.context.canvas)
      mark.slot.dataset.luminaStatusSlot = ''
      mark.dot.dataset.luminaStatusNative = ''
      if (mark.label) mark.label.dataset.luminaStatusLabel = mark.phase
    }
    refreshClock()
    if (pending.size) highlight()
  }

  function schedule() {
    if (disposed || queued) return
    queued = true
    queueMicrotask(reconcile)
  }
  const intersection = new IntersectionObserver(entries => {
    for (const entry of entries) {
      const row = entry.target as HTMLElement
      if (!observed.has(row)) continue
      if (entry.isIntersecting && entry.intersectionRatio > 0) visible.add(row)
      else visible.delete(row)
    }
    schedule()
  })
  const observer = new MutationObserver(records => {
    if (records.some(sidebarStatusChanged)) schedule()
  })

  function cancelNotice() {
    clearTimeout(notice)
    notice = undefined
    pending.clear()
  }
  function highlight() {
    const snapshot = source.getSnapshot()
    if (disposed || !moving() || interrupted()) return cancelNotice()
    let first: Mark | undefined
    // Reconciliation runs after both status changes and native row commits.
    // Only a painted, still matching request can receive the highlight.
    for (const row of sidebarStatusRows()) {
      const mark = marks.get(row)
      if (!mark || mark.failed || row.getAttribute('aria-selected') === 'true') continue
      const change = pending.get(mark.id)
      if (change?.kind !== mark.phase || change.requestKey !== snapshot.sessions.get(mark.id)?.requestKey) continue
      first = mark
      if (mark.phase !== 'failed') break
    }
    if (first) {
      cancelNotice()
      pulseStatus(first.context.canvas, first.phase)
    }
  }
  function changed(returning = false) {
    schedule()
    const snapshot = source.getSnapshot()
    if (!snapshot.ready) {
      baseline = undefined
      cancelNotice()
      return
    }
    if (baseline && (!focused || document.hidden)) return
    const notify = baseline && moving() && !interrupted()
    let arrived = false
    for (const [id, signal] of snapshot.sessions) {
      const previous = baseline?.sessions.get(id)
      if (!returning && signal.kind === 'failed' && previous?.kind !== 'failed' && notify) {
        pending.set(id, signal)
        arrived = true
      }
      if (!request(signal) || !signal.requestKey) continue
      const identity = JSON.stringify([id, signal.requestKey])
      if (seen.has(identity)) continue
      seen.add(identity)
      if (seen.size > 512) seen.delete(seen.values().next().value!)
      if (notify && previous?.requestKey !== signal.requestKey) {
        pending.set(id, signal)
        arrived = true
      }
    }
    baseline = snapshot
    // Never queue a reminder for a later scroll, expansion or host reconnect.
    if (arrived) {
      clearTimeout(notice)
      notice = setTimeout(cancelNotice, 350)
    }
  }

  function pause() {
    cancelNotice()
    for (const mark of marks.values()) {
      for (const animation of mark.context.canvas.getAnimations?.() ?? []) animation.cancel()
    }
    refreshClock()
  }
  const blur = () => {
    focused = dragging = composing = false
    pause()
    if (document.hidden) schedule()
  }
  const resume = () => {
    if (document.hidden) return blur()
    const returning = !focused && document.hasFocus()
    focused = document.hasFocus()
    if (returning) {
      recoverSessionCloudCache()
      if ([...marks.values()].some(mark => mark.failed)) painter.clear()
      for (const [row, mark] of marks) if (mark.failed) marks.delete(row)
      changed(true)
    } else schedule()
  }
  window.addEventListener('blur', blur, { signal: lifetime.signal })
  window.addEventListener('focus', resume, { signal: lifetime.signal })
  window.addEventListener('pageshow', resume, { signal: lifetime.signal })
  document.addEventListener('visibilitychange', resume, events)
  document.addEventListener('compositionstart', () => { composing = true }, events)
  document.addEventListener('compositionend', () => { composing = false }, events)
  document.addEventListener('dragstart', () => { dragging = true }, events)
  document.addEventListener('dragend', () => { dragging = false }, events)
  const unwatch = watchReducedMotion(value => {
    reduced = value
    if (value) {
      pause()
      for (const mark of marks.values()) if (!mark.failed) paint(mark, null)
    } else refreshClock()
  })
  const unsubscribe = source.subscribe(changed)
  const offLocale = locale?.subscribe?.(schedule)
  observer.observe(document.body, { childList: true, subtree: true, attributes: true,
    attributeFilter: ['aria-expanded', 'data-row-key', 'data-state', 'data-lumina-session-cloud-ready'] })
  changed()

  return () => {
    disposed = true
    lifetime.abort()
    unwatch()
    offLocale?.()
    unsubscribe()
    observer.disconnect()
    intersection.disconnect()
    cancelNotice()
    if (frame) cancelMotionFrame(frame)
    for (const mark of marks.values()) release(mark)
    for (const [title, badge] of badges) {
      badge.remove()
      title.removeAttribute('data-lumina-summary-title')
    }
    painter.clear()
    if (!animate) clearSessionCloudCache()
    style()
  }
}
