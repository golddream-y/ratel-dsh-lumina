import { Component, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import type { TeamController, TeamTab, Source } from './controller.ts'
import { requestStatus, roster, visibleTasks, type Child, type SessionList, type Statuses, type TeamProjection } from './model.ts'
import { Board } from './Board.tsx'
import { mainEditor, mainRequestCard } from '../adapter/targets.ts'
import { REDUCE_MOTION_QUERY } from '../core/motion.ts'

type Hook<T> = <V>(selector: (snapshot: T) => V) => V
interface SessionProps {
  sessionId: string
  useSession: Hook<{ openState: string; subagent: unknown; removed: boolean }>
  useSessions: Hook<SessionList>
  useSessionStatus?: Hook<Statuses>
  useProjection(key: 'agentTeam'): TeamProjection | undefined
  useProjection(key: 'subagentCatalog'): readonly Child[] | undefined
}
interface BodyProps extends SessionProps {
  useTabInfo(): { tab: TeamTab }
}
interface Props { controller: TeamController; scope: SessionProps }

/** The native guide sets the icon size according to its pinned tool count. */
export function TeamGlyph({ size = 22, className }: { size?: number; className?: string }) {
  return <svg aria-hidden="true" className={className} width={size} height={size} viewBox="0 0 24 24"
    fill="currentColor" style={{ color: 'var(--lumina-brand, var(--dsw-alias-state-business-primary))' }}>
    <circle cx="16.3" cy="8" r="3.1" opacity=".68" />
    <path d="M13 12.6c4.2-1.9 9 .5 9 4.5 0 .8-.5 1.4-1.4 1.4h-3.3c-.1-2.6-1.8-4.8-4.3-5.9Z" opacity=".68" />
    <circle cx="8.9" cy="8.6" r="3.8" />
    <path d="M2 18.7c0-3.1 3.1-5.1 6.9-5.1s6.9 2 6.9 5.1c0 .9-.6 1.5-1.6 1.5H3.6c-1 0-1.6-.6-1.6-1.5Z" />
  </svg>
}

function EmptyTeam({ zh }: { zh: boolean }) {
  return <div data-lumina-team-empty="" role="status">
    <TeamGlyph size={40} />
    <h2>{zh ? '还没有子智能体' : 'No subagents yet'}</h2>
    <p>{zh
      ? '请主 Agent 把部分工作交给子智能体，成员就会出现在这里。要使用共享任务，点击输入框右下角的模型名称，开启「智能体团队协作」。'
      : 'Ask the lead agent to delegate work to subagents. They’ll appear here. For shared tasks, select the model name in the composer and enable Agent teamwork.'}</p>
  </div>
}

function useSource<T>(source: Source<T>): T {
  return useSyncExternalStore(useCallback(listener => source.subscribe(listener), [source]), () => source.getSnapshot())
}

function useRoot({ scope, controller }: Props) {
  const id = scope.sessionId
  const zh = useSource(controller.host.locale).active.startsWith('zh')
  const rootSession = scope.useSession(s => !s.subagent && !s.removed)
  const open = scope.useSession(s => s.openState === 'open')
  const listedRoot = scope.useSessions(s => {
    const row = s.byId[id]
    return !!row && !row.parentId && row.origin !== 'subagent' && row.formatStatus !== 'migration-required'
  })
  const root = rootSession && listedRoot
  const connected = useSource(controller.host.connection.state) === 'connected'
  const team = scope.useProjection('agentTeam')
  const direct = scope.useProjection('subagentCatalog')
  const shared = team?.enabled === true
  const hasMembers = direct?.some(child => child.mode !== 'external') === true
  const ready = connected && open && root && (!shared || team.failure === undefined)
  return { id, zh, root, team, direct, shared, hasMembers, ready }
}

function Entry(props: Props) {
  const { controller, scope } = props
  const { id, root, ready, zh, team, direct, shared, hasMembers } = useRoot(props)
  const mounted = useSource(controller.host.sidebarRight.mounted)
  const active = mounted === id && root
  const loading = scope.useSessions(s => s.phase !== 'ready')
  const config = useSource(controller.store)
  const button = useRef<HTMLButtonElement>(null)
  const [failed, setFailed] = useState(false)
  const content = ready && !loading && team && direct
    ? hasMembers || (shared && team.tasks.some(task => task.status !== 'deleted'))
    : undefined

  useEffect(() => {
    if (!active) return
    // Record an empty baseline before the shortcut itself becomes visible.
    const el = button.current
    const doc = el?.ownerDocument ?? document
    const first = controller.observe(id, content, doc)
    if (!first || !el || !config.teamMotion || doc.hidden || !doc.hasFocus()
      || doc.defaultView?.matchMedia?.(REDUCE_MOTION_QUERY).matches) return
    const pulse = el.animate?.([{ opacity: .62 }, { opacity: 1, backgroundColor: 'var(--lumina-brand-soft)' },
      { opacity: 1 }], { duration: 220, easing: 'ease-out' })
    return () => pulse?.cancel()
  }, [active, content, controller, id, config.teamMotion])

  if (!active || !(shared || hasMembers)) return null
  const title = failed ? (zh ? '暂时无法打开团队，请重试' : 'Team unavailable, try again') : (zh ? '打开团队' : 'Open team')
  return <button ref={button} type="button" data-lumina-team-entry="" title={title} aria-label={title}
    onClick={() => setFailed(!controller.open(id))}>
    <svg viewBox="0 0 24 24" fill="none" width="16" height="16" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true">
      <circle cx="9" cy="8" r="4"/><path d="M2 20a7 7 0 0 1 14 0M16 4.5a4 4 0 0 1 0 7M17 14a6 6 0 0 1 5 6"/>
    </svg>{zh ? '团队' : 'Team'}{failed && ' !'}
  </button>
}

const emptyStatuses: Statuses = new Map()
const noStatus: Hook<Statuses> = select => select(emptyStatuses)

function VisibleBoard({ controller, scope, tab }: Props & { tab: TeamTab }) {
  const { id, root, ready, zh, team, direct, shared, hasMembers } = useRoot({ controller, scope })
  const config = useSource(controller.store)
  const list = scope.useSessions(s => s)
  const useStatus = scope.useSessionStatus ?? noStatus
  const statuses = useStatus(s => s)
  const current = statuses.get(id)?.pendingInteraction
  const request = current?.sessionId === id ? current : undefined
  const pending = useSyncExternalStore(
    useCallback(listener => request?.subscribe?.(listener) ?? (() => {}), [request]),
    () => requestStatus(request),
  )
  const [entering] = useState(() => controller.entering(id))
  const [failed, setFailed] = useState(false)
  const view = controller.view(id, tab)
  const enabled = root && (shared || hasMembers)
  const stale = !ready || list.phase !== 'ready'
  const directory = useMemo(() => roster(id, direct, list, statuses, pending, zh), [id, direct, list, statuses, pending, zh])
  const tasks = useMemo(() => team?.enabled ? visibleTasks(team) : [], [team])
  const { sessions, sidebarRight: side } = controller.host
  const wasEmpty = useRef(false)
  const empty = ready && !stale && !!team && !!direct && !enabled
  useLayoutEffect(() => { wasEmpty.current = empty }, [empty])

  useLayoutEffect(() => {
    controller.shown(id)
    return () => controller.hidden(id)
  }, [controller, id])

  // Only visible views discover missing descendant catalogs. The session service
  // coalesces reads; never open a chat, retain a child or start a migration here.
  const requested = useRef(new Set<string>())
  useEffect(() => {
    if (!enabled || stale || !sessions.refreshProjections || tab.signal.aborted) return
    for (const child of directory.missing) {
      if (requested.current.has(child)) continue
      requested.current.add(child)
      void sessions.refreshProjections(child).catch(() => { /* read state is published to sessions.list */ })
    }
  }, [directory, enabled, sessions, stale, tab.signal])

  if (empty) return <EmptyTeam zh={zh} />
  if (!enabled) return <div data-lumina-team-notice="" role="status">
    {!root && list.phase === 'ready' ? zh ? '请在主会话中查看团队' : 'Open the team from the main chat'
      : zh ? '正在读取团队信息…' : 'Loading team…'}
  </div>

  function goToRoot() {
    if (!controller.current(id) || tab.signal.aborted || stale) return
    const card = request?.key && requestStatus(request)
      ? mainRequestCard(document, id, request.kind, request.key) : undefined
    if (side.isFullscreen()) side.toggleExpanded()
    if (card) {
      card.scrollIntoView?.({ block: 'nearest' })
      // Never focus or click an answer control. In DSH, pressing Enter while
      // focus is inside an approval card can approve the pending operation.
      const outline = '2px solid color-mix(in srgb, var(--dsw-alias-state-business-primary) 65%, transparent)'
      const reduced = !config.teamMotion || document.defaultView?.matchMedia?.(REDUCE_MOTION_QUERY).matches
      card.animate?.({ outline: [outline, reduced ? outline : '2px solid transparent'], outlineOffset: '1px' },
        { duration: 900, easing: 'ease-in' })
      return
    }
    const input = mainEditor(document, id)
    input?.scrollIntoView?.({ block: 'nearest' })
    input?.focus({ preventScroll: true })
  }

  function openMember(member: string) {
    const address = directory.addresses.get(member)
    setFailed(!address || !controller.openChild(id, tab, address))
  }

  function retryCatalog() {
    if (stale || !controller.current(id) || tab.signal.aborted || !sessions.refreshProjections) return
    for (const child of directory.failed) {
      if (sessions.list.getSnapshot().projectionsBySession[child]?.state !== 'error') continue
      void sessions.refreshProjections(child).catch(() => { /* the failed branch stays available for retry */ })
    }
  }

  return <>
    {failed && <div role="status" data-lumina-team-notice="">{zh ? '成员会话暂不可用，请核对最新分工。' : 'Member chat unavailable. Check the current team.'}</div>}
    <Board key={id} view={view} locale={zh ? 'zh' : 'en'} members={directory.members} tasks={tasks} shared={shared}
      rootTitle={list.byId[id]?.title} stale={stale} partial={directory.partial}
      retry={!stale && directory.failed.length && sessions.refreshProjections ? retryCatalog : undefined}
      entering={entering || wasEmpty.current} motion={config.teamMotion} openMember={openMember} goToRoot={goToRoot} />
  </>
}

function Body({ controller, scope }: { controller: TeamController; scope: BodyProps }) {
  const { tab } = scope.useTabInfo()
  return tab.visible && !tab.signal.aborted
    ? <VisibleBoard key={scope.sessionId} scope={scope} controller={controller} tab={tab} /> : null
}

// An incompatible seat must never take down the surrounding conversation.
class Boundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  componentDidCatch(error: Error) { console.warn('[ratel-lumina] team view unavailable', error.name) }
  render() { return this.state.failed ? null : this.props.children }
}

export function teamSlots(controller: TeamController) {
  return {
    TeamEntry: (scope: SessionProps) => <Boundary key={scope.sessionId}><Entry scope={scope} controller={controller} /></Boundary>,
    TeamBody: (scope: BodyProps) => <Boundary key={scope.sessionId}><Body scope={scope} controller={controller} /></Boundary>,
  }
}
