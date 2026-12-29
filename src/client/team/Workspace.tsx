import { Component, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import type { TeamController, TeamTab, Source } from './controller.ts'
import { requestStatus, roster, visibleTasks, type Child, type SessionList, type Statuses, type TeamProjection } from './model.ts'
import { Board } from './Board.tsx'
import { TeamSignature } from './TeamSignature.tsx'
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
    <TeamSignature zh={zh} />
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

const emptyStatuses: Statuses = new Map()
const noStatus: Hook<Statuses> = select => select(emptyStatuses)

// Ordinary delegation does not turn on agentTeam. Follow the same reachable
// local members as the panel without requesting catalogs from the header.
function useRunningCount(scope: SessionProps, direct: readonly Child[] | undefined) {
  const id = scope.sessionId
  const list = scope.useSessions(s => direct && s.phase === 'ready' ? s : undefined)
  const local = useMemo(() => list && roster(id, direct, list, emptyStatuses, undefined, false).addresses,
    [id, direct, list])
  const useStatus = scope.useSessionStatus ?? noStatus
  return useStatus(statuses => {
    if (!local || !list) return 0
    let count = 0
    for (const child of local.keys()) {
      if (statuses.get(child)?.running ?? list.byId[child]?.running) count++
    }
    return count
  })
}

function Entry(props: Props) {
  const { controller, scope } = props
  const { id, root, ready, zh, team, direct, shared, hasMembers } = useRoot(props)
  const mounted = useSource(controller.host.sidebarRight.mounted)
  const active = mounted === id && root
  const loading = scope.useSessions(s => s.phase !== 'ready')
  const config = useSource(controller.store)
  const button = useRef<HTMLButtonElement>(null)
  const reflection = useRef<HTMLSpanElement>(null)
  const previous = useRef<boolean | undefined>(undefined)
  const viewed = useSyncExternalStore(controller.subscribeEntry, () => controller.entryViewed(id))
  const current = active && ready && !loading
  const collaboration = current && team?.failure === undefined ? team?.enabled : undefined
  const running = useRunningCount(scope, current && hasMembers ? direct : undefined)
  const engaged = running > 0 || collaboration === true ? true
    : collaboration === false && direct !== undefined ? false : undefined
  const guide = engaged === true && !viewed
  const invite = guide && running === 0
  const [failed, setFailed] = useState(false)
  const content = ready && !loading && team && direct
    ? hasMembers || (shared && team.tasks.some(task => task.status !== 'deleted'))
    : undefined

  useLayoutEffect(() => {
    // Clear the invitation only at the end of a known episode, never on disconnect.
    if (engaged === false) controller.setEntryViewed(id, false)
    if (viewed || engaged === false) setFailed(false)
  }, [controller, id, engaged, viewed])

  useEffect(() => {
    const justEnabled = previous.current === false && engaged === true
    previous.current = engaged
    const light = reflection.current
    if (!justEnabled || !light || !invite || !config.teamMotion) return
    const doc = light.ownerDocument
    if (doc.hidden || !doc.hasFocus() || doc.defaultView?.matchMedia?.(REDUCE_MOTION_QUERY).matches) return
    const sweep = light.animate?.([
      { transform: 'translateX(-100%)' },
      { transform: 'translateX(100%)' },
    ], { duration: 1050, easing: 'cubic-bezier(.25,.55,.32,1)' })
    return () => sweep?.cancel()
  }, [engaged, invite, config.teamMotion])

  useEffect(() => {
    if (!active) return
    // Always record an empty baseline, even when the shortcut is hidden.
    controller.observe(id, content, button.current?.ownerDocument ?? document)
  }, [active, content, controller, id])

  if (!active || !(shared || hasMembers || controller.store.themed)) return null
  const title = failed ? (zh ? '暂时无法打开团队，请重试' : 'Team unavailable, try again')
    : running > 0 ? (zh ? `${running} 个子智能体运行中，打开团队面板`
      : `${running} ${running === 1 ? 'subagent' : 'subagents'} running. Open team panel`)
    : collaboration ? (zh ? '团队协作已启用，打开团队面板' : 'Teamwork enabled. Open team panel')
    : (zh ? '打开团队' : 'Open team')
  return <button ref={button} type="button" data-lumina-team-entry="" title={title} aria-label={title}
    data-themed={controller.store.themed || undefined}
    data-guide={guide || undefined} data-shared={collaboration || undefined}
    data-running={running > 0 || undefined} data-motion={config.teamMotion || undefined}
    onClick={() => setFailed(!controller.open(id))}>
    {invite && config.teamMotion && <span ref={reflection} aria-hidden="true" />}
    {running > 0 && config.teamMotion &&
      <svg data-lt-wave="" aria-hidden="true" viewBox="0 0 120 12" preserveAspectRatio="none">
        {/* Two identical periods let the wave travel a full button width without a seam. */}
        <path fill="var(--lt-violet)" opacity=".36" d="M0 7C11 10 20 1 32 4S49 4 60 7C71 10 80 1 92 4S109 4 120 7V12H0Z"/>
        <path fill="currentColor" opacity=".25" d="M0 3C11 3 19 10 30 10S49 3 60 3S79 10 90 10S109 3 120 3V12H0Z"/>
        <path fill="none" stroke="currentColor" strokeOpacity=".62" d="M0 3C11 3 19 10 30 10S49 3 60 3S79 10 90 10S109 3 120 3"/>
      </svg>}
    <svg viewBox="0 0 24 24" fill="none" width="16" height="16" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true">
      <circle cx="9" cy="8" r="4"/><path d="M2 20a7 7 0 0 1 14 0"/>
      <path data-lt-partner="" d="M16 4.5a4 4 0 0 1 0 7M17 14a6 6 0 0 1 5 6"/>
    </svg>{zh ? '团队' : 'Team'}{failed && ' !'}
  </button>
}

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

  const engaged = shared || directory.members.some(member => member.parentId && member.status === 'running')
  useLayoutEffect(() => {
    if (engaged && !stale) controller.setEntryViewed(id, true)
  }, [controller, id, engaged, stale])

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
