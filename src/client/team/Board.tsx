import { useId, useLayoutEffect, useMemo, useRef, useState } from 'react'
import taskIllustration from '../../../assets/team/empty-task-dependencies.webp'
import { REDUCE_MOTION_QUERY } from '../core/motion.ts'
import type { TeamMember, TeamTask } from './model.ts'
import { MemberGraph, memberStatus } from './MemberGraph.tsx'
import { MemberBadge, memberBadges, type MemberBadges } from './MemberBadge.tsx'
import { TeamSignature } from './TeamSignature.tsx'
import { Graph, type AtlasControls, type AtlasView } from './atlas/Graph.tsx'

/** The tab owns this view. Only UI coordinates and identities survive hiding it. */
export interface BoardView {
  badges?: MemberBadges
  dependencies?: boolean
  person?: string
  task?: string
  scrollTop?: number
  atlas?: AtlasView
}

interface BoardProps {
  members: readonly TeamMember[]
  tasks: readonly TeamTask[]
  shared?: boolean
  stale: boolean
  partial: boolean
  entering: boolean
  motion: boolean
  locale: 'zh' | 'en'
  openMember?: (id: string) => void
  goToRoot?: () => void
  rootTitle?: string
  retry?: () => void
  view: BoardView
}

const glyphs = {
  active: 'M21 11a9 9 0 1 1-9-9M17 4.5l.1.1m2.7 3 .1.1',
  done: 'M21 12a9 9 0 1 1-9-9 9 9 0 1 1 9 9M8 12l3 3 5-6',
  blocked: 'M6 10h12q2 0 2 2v7q0 2-2 2H6q-2 0-2-2v-7q0-2 2-2M8 10V7a4 4 0 1 1 8 0v3M12 14v2',
  ready: 'M5 4l15 8-15 8Z',
  unknown: 'M21 12a9 9 0 1 1-9-9 9 9 0 1 1 9 9M12 6v6l4 2',
  member: 'M15.5 7.5a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0ZM5 20a7 7 0 0 1 14 0',
  chevron: 'M9 6l6 6-6 6',
  open: 'M5 19 19 5M7 5h12v12',
}
function Icon({ name }: { name: keyof typeof glyphs }) {
  return <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none"
    stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round">
    <path d={glyphs[name]} />
  </svg>
}

type Phase = 'active' | 'done' | 'blocked' | 'ready' | 'unknown'
interface Item {
  task: TeamTask
  phase: Phase
  owner?: TeamMember
  ownerLabel: string
  upstream: Item[]
  waiting: Item[]
  next: Item[]
  incomplete: boolean
  label: string
  progress: string
}

/** Project the whole board. A predecessor can reopen without changing any successor's revision. */
function project(tasks: readonly TeamTask[], members: readonly TeamMember[], zh: boolean) {
  const directory = new Map(members.map(member => [member.id, member]))
  const items: Item[] = tasks.map(task => {
    const owner = task.ownerId ? directory.get(task.ownerId) : undefined
    const ownerLabel = owner?.name || task.ownerName || (task.ownerId
      ? zh ? '负责人未知' : 'Unknown owner'
      : zh ? '未分配' : 'Unassigned')
    return { task, owner, ownerLabel, upstream: [], next: [], waiting: [], incomplete: false, phase: 'unknown', label: '', progress: '' }
  })
  const index = new Map(items.map(item => [item.task.id, item]))
  for (const item of items) {
    for (const id of new Set(item.task.blockedBy)) {
      const parent = index.get(id)
      if (!parent || parent === item) { item.incomplete = true; continue }
      parent.next.push(item)
      item.upstream.push(parent)
      if (parent.task.status !== 'completed') item.waiting.push(parent)
    }
    const { status, ready } = item.task
    if (status === 'completed') item.phase = 'done'
    else if (status === 'in_progress') item.phase = 'active'
    else if (status === 'pending' && !item.incomplete) {
      if (ready === true && !item.waiting.length) item.phase = 'ready'
      else if (ready === false && item.waiting.length) item.phase = 'blocked'
    }
  }
  const labels = zh
    ? { active: '进行中', done: '已完成', unknown: '待确认', ready: '可认领', blocked: '等前置' }
    : { active: 'In progress', done: 'Completed', unknown: 'Unconfirmed', ready: 'Ready', blocked: 'Blocked' }
  for (const item of items) {
    item.label = labels[item.phase]
    item.progress = item.label
    if (item.incomplete) item.progress += zh ? ' · 依赖信息不全' : ' · Missing dependency'
    else if (item.phase === 'active' && item.waiting.length) item.progress += zh ? ' · 前置任务未完成' : ' · Unfinished prerequisite'
    else if (item.phase === 'blocked') {
      item.progress = (zh ? '等待' : 'Waiting for ') + item.waiting.map(t => t.task.subject).join(zh ? '、' : ', ')
    }
    if (item.phase !== 'done') {
      const count = item.next.filter(t => t.phase === 'blocked').length
      if (count) item.progress += zh ? ` · ${count} 项任务在等` : ` · ${count} waiting`
    }
  }
  return { items, index, directory }
}

const taskColumn = 98

/** Kahn layers run left to right, or top to bottom if that fits more of the graph. */
function layout(items: Item[], capacity: number) {
  if (items.length > 16 || items.reduce((sum, t) => sum + t.upstream.length, 0) > 20) return null
  const indegree = new Map(items.map(item => [item, item.upstream.length]))
  const isolated = items.filter(t => !t.upstream.length && !t.next.length)
  const layers: Item[][] = []
  let layer = items.filter(t => !t.upstream.length && t.next.length)
  while (layer.length) {
    layers.push(layer)
    const nextLayer: Item[] = []
    for (const item of layer) for (const to of item.next) {
      const left = indegree.get(to)! - 1
      indegree.set(to, left)
      if (!left) nextLayer.push(to)
    }
    layer = nextLayer
  }
  // Do not draw plausible-looking paths for cycles or an unreadably dense graph.
  if (layers.flat().length + isolated.length !== items.length || layers.length > 5) return null
  const breadth = layers.reduce((max, layer) => Math.max(max, layer.length), 0)
  const vertical = layers.length > capacity && breadth < layers.length
  const cols = (vertical ? breadth : layers.length) || Math.min(3, capacity, isolated.length)
  const rows = vertical ? layers.length : breadth
  const positions = new Map<Item, { x: number, y: number }>()
  const rowH = 108, pad = vertical ? 6 : 32
  layers.forEach((column, x) => column.forEach((item, row) => {
    positions.set(item, vertical
      ? { x: (row + .5) * cols / column.length, y: pad + (x + .5) * rowH }
      : { x: x + .5, y: pad + (row + .5) * rowH * rows / column.length })
  }))
  isolated.forEach((item, i) => {
    const count = Math.min(cols, isolated.length - Math.floor(i / cols) * cols)
    positions.set(item, { x: (i % cols + .5) * cols / count, y: pad + (rows + Math.floor(i / cols) + .5) * rowH })
  })
  // Use the outside gutter for one long edge. Several edges sharing it would
  // look like a single, incorrect dependency, so show the direct links instead.
  let bypass = false
  for (const to of items) for (const from of to.upstream) {
    const a = positions.get(from)!, b = positions.get(to)!
    if (vertical ? b.y - a.y <= rowH : b.x - a.x <= 1) continue
    if (bypass) return null
    bypass = true
  }
  return { cols, rows, vertical, rowH, height: pad + (rows + Math.ceil(isolated.length / cols)) * rowH, positions }
}

function Dependencies({ items, selected, select, zh }: {
  items: Item[], selected?: string, select: (id: string) => void, zh: boolean
}) {
  const marker = useId()
  const panel = useRef<HTMLDivElement>(null)
  const [capacity, setCapacity] = useState(5)
  const graph = useMemo(() => items.length ? layout(items, capacity) : null, [items, capacity])
  const showingGraph = !!graph
  useLayoutEffect(() => {
    const el = panel.current
    if (!el) return
    const measure = () => {
      const width = el.clientWidth
      if (width) setCapacity(Math.max(1, Math.min(5, Math.floor(width / taskColumn))))
    }
    const win = el.ownerDocument.defaultView
    const observer = win?.ResizeObserver && new win.ResizeObserver(measure)
    observer?.observe(el)
    if (!observer) win?.addEventListener('resize', measure)
    measure()
    return () => {
      observer?.disconnect()
      win?.removeEventListener('resize', measure)
    }
  }, [showingGraph])
  if (!items.length) return null
  if (!graph) {
    const focus = items.find(item => item.task.id === selected) ?? items.find(item => item.upstream.length || item.next.length) ?? items[0]!
    const title = (text: string, count: number) => count > 3 ? `${text} · 3/${count}` : text
    return <div className="lt-closeup">
      <h3>{zh ? '单项依赖' : 'Task dependencies'}</h3>
      <button type="button" className="lt-link" onClick={() => select(focus.task.id)}>{focus.task.subject}<Icon name="chevron"/></button>
      {!focus.upstream.length && !focus.next.length && !focus.incomplete && <p>{zh ? '暂无直接依赖' : 'No direct dependencies'}</p>}
      {focus.incomplete && <p>{zh ? '依赖信息不全' : 'Missing dependency information'}</p>}
      <Relations title={title(zh ? '前置任务' : 'Prerequisites', focus.upstream.length)} items={focus.upstream.slice(0, 3)} select={select} />
      <Relations title={title(zh ? '后续任务' : 'Dependent tasks', focus.next.length)} items={focus.next.slice(0, 3)} select={select} />
    </div>
  }
  const { cols, height, positions } = graph
  // Keep node endpoints in the same coordinate system as the connectors on resize.
  const width = cols * 150
  return <div className="lt-diagram" ref={panel}>
    <div style={{ minWidth: cols * taskColumn, height }}>
      <svg viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" aria-hidden="true">
        <defs><marker id={marker} markerWidth="8" markerHeight="8" refX="6" refY="4" orient="auto">
          <path d="M1 1 6 4 1 7" fill="none" stroke="context-stroke" strokeWidth="1.4" />
        </marker></defs>
        {items.map(to => to.upstream.map(from => {
          const a = positions.get(from)!, b = positions.get(to)!
          const x1 = 150 * a.x + 59, x2 = 150 * b.x - 62
          // Follow the gutters between columns before crossing above row one.
          const start = 150 * a.x + 75, end = 150 * b.x - 75
          let path = `M${x1} ${a.y} C${x1+18} ${a.y} ${x2-18} ${b.y} ${x2} ${b.y}`
          if (graph.vertical) {
            const x = 150 * a.x, next = 150 * b.x
            const top = a.y + 40, bottom = b.y - 43
            // Leave parallel tasks unobstructed when skipping a layer.
            path = b.y - a.y <= graph.rowH
              ? `M${x} ${top} C${x} ${top+16} ${next} ${bottom-16} ${next} ${bottom}`
              : `M${x+24} ${top} q0 14 12 14 H${width-15} q10 0 10 10 V${bottom-21} q0 10 -10 10 H${next+36} q-12 0 -12 11`
          } else if (b.x - a.x > 1 && graph.rows === 1) {
            path = `M${150*a.x} ${a.y-40} C${150*a.x} 4 ${150*b.x} 4 ${150*b.x} ${b.y-43}`
          } else if (b.x - a.x > 1) {
            path = `M${150*a.x} ${a.y-40} V${a.y-41} Q${150*a.x} ${a.y-48} ${start-10} ${a.y-48}`
              + ` Q${start} ${a.y-48} ${start} ${a.y-58} V26 Q${start} 12 ${start+14} 12 H${end-14}`
              + ` Q${end} 12 ${end} 26 V${b.y-58} Q${end} ${b.y-48} ${end+10} ${b.y-48}`
              + ` Q${150*b.x} ${b.y-48} ${150*b.x} ${b.y-43}`
          }
          const active = selected === to.task.id || selected === from.task.id
          return <path key={JSON.stringify([from.task.id, to.task.id])} d={path} fill="none"
            data-phase={from.phase === 'done' ? 'done' : active ? 'active' : undefined}
            stroke="currentColor" strokeWidth={active ? 2 : 1.4} vectorEffect="non-scaling-stroke" markerEnd={`url(#${marker})`} />
        }))}
      </svg>
      {items.map(item => {
        const { x, y } = positions.get(item)!
        return <button type="button" className="lt-job" key={item.task.id} aria-pressed={selected === item.task.id}
          style={{ left: x / cols * 100 + '%', top: y, width: 78 / cols + '%' }}
          title={item.task.subject} onClick={() => select(item.task.id)}>
          <strong>{item.task.subject}</strong><span>{item.ownerLabel}</span>
          <small data-phase={item.phase}><Icon name={item.phase} />{item.label}</small>
        </button>
      })}
    </div>
  </div>
}

function Relations({ title, items, select }: { title: string, items: Item[], select: (id: string) => void }) {
  if (!items.length) return null
  return <div className="lt-related">
    <h3>{title}</h3>
    {items.map(({ task, ownerLabel, label }) => <button key={task.id} type="button" onClick={() => select(task.id)}>
      <span>{task.subject}</span><small>{ownerLabel} · {label}</small><Icon name="chevron" />
    </button>)}
  </div>
}

function requestLabel(status: TeamMember['status'], zh: boolean) {
  switch (status) {
    case 'approval': return zh ? '主会话待审批' : 'Approval requested'
    case 'question': return zh ? '主会话待回答' : 'Question pending'
    case 'review': return zh ? '主会话待评审' : 'Plan review requested'
    case 'continued': return zh ? '主会话可补答' : 'You can still reply'
  }
}

export function Board({ members, tasks, shared = true, stale, partial, entering, motion, locale, openMember, goToRoot, rootTitle, retry, view }: BoardProps) {
  const zh = locale === 'zh'
  // DSH retains the last task board when collaboration is switched off.
  const { items, index, directory } = useMemo(() => project(shared ? tasks : [], members, zh), [shared, tasks, members, zh])
  const badges = useMemo(() => memberBadges(members, view.badges), [members, view])
  useLayoutEffect(() => { view.badges = badges }, [view, badges])
  const [showDependencies, setDependencies] = useState(shared && !!view.dependencies)
  const dependencies = shared && showDependencies
  // Only a confirmed empty board replaces both panes. A filter or a missing edge never does.
  const blank = dependencies && !items.length
  const [revealMembers, setRevealMembers] = useState(entering && !dependencies)
  const [personId, setPerson] = useState(view.person)
  const [finding, setFinding] = useState(false)
  const [query, setQuery] = useState('')
  const [taskId, setTask] = useState(view.task)
  // A partial directory is not a removal. Preserve a filter by ID while
  // refreshing, but never offer a link to an unconfirmed member.
  const person: TeamMember | undefined = personId ? directory.get(personId) ?? (partial || stale ? {
    id: personId, name: zh ? '所选成员' : 'Selected member', status: 'unknown', external: true,
  } : undefined) : undefined
  const selected = taskId ? index.get(taskId) : undefined
  const chosen = !person || person.id === selected?.task.ownerId ? selected : undefined
  const lineage: TeamMember[] = []
  const ancestors = new Set([person?.id])
  for (let current = directory.get(person?.parentId ?? ''); current && !ancestors.has(current.id);
    current = directory.get(current.parentId ?? '')) {
    ancestors.add(current.id)
    lineage.unshift(current)
  }
  const matching = useMemo(() => {
    const term = query.trim().toLocaleLowerCase()
    if (!term) return null
    return members.filter(member => [member.name, member.description]
      .some(value => value?.toLocaleLowerCase().includes(term)))
  }, [members, query])
  const matches = useMemo(() => matching && new Set(matching.map(member => member.id)), [matching])
  const graphMembers = useMemo(() => stale ? members.map(member => ({ ...member, status: 'unknown' as const })) : members,
    [members, stale])
  const controls = useRef<AtlasControls | null>(null)
  const memory = useMemo(() => view.atlas ??= {}, [view])
  const atlasAvailable = typeof ResizeObserver !== 'undefined' && !!members.length
  const shown = person ? items.filter(item => item.task.ownerId === person.id) : items
  const lead = members[0]
  const request = !stale && lead && requestLabel(lead.status, zh)
  const running = members.filter(m => m.status === 'running').length
  const done = items.filter(t => t.phase === 'done').length
  const board = useRef<HTMLDivElement>(null)
  const illustration = useRef<HTMLImageElement>(null)
  const diagram = useRef<HTMLElement>(null)
  const intro = useRef<HTMLDivElement>(null)
  const rows = useRef(new Map<string, HTMLButtonElement>())
  const jump = useRef<string | null>(null)
  const sectionHeading = useRef<HTMLHeadingElement>(null)
  const profiles = useRef<HTMLUListElement>(null)
  const revealProfile = useRef(false)
  const transitions = useRef(new Set<Animation>())
  const wasBlank = useRef(false)
  const previous = useRef<typeof index | null>(null)
  const id = useId()

  useLayoutEffect(() => {
    const node = board.current!
    node.scrollTop = view.scrollTop ?? 0
    return () => { view.scrollTop = node.scrollTop }
  }, [view])
  useLayoutEffect(() => {
    view.dependencies = dependencies
    view.person = person?.id
    view.task = shared && stale && !selected ? taskId : chosen?.task.id
    if (!shared && showDependencies) setDependencies(false)
    if (personId !== view.person) setPerson(view.person)
    if (taskId !== view.task) setTask(view.task)
    // Only a user following an edge moves focus. Live refreshes leave the reader in place.
    if (jump.current) {
      const row = rows.current.get(jump.current)
      jump.current = null
      row?.focus({ preventScroll: true })
      row?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' })
    }
  }, [view, shared, showDependencies, dependencies, person, chosen, personId, taskId, stale, selected])
  useLayoutEffect(() => {
    if (!motion || stale) return
    const doc = board.current!.ownerDocument
    const win = doc.defaultView
    const media = win?.matchMedia?.(REDUCE_MOTION_QUERY)
    const stop = () => {
      for (const animation of transitions.current) animation.cancel()
      transitions.current.clear()
    }
    media?.addEventListener('change', stop)
    win?.addEventListener('blur', stop)
    doc.addEventListener('visibilitychange', stop)
    return () => {
      stop()
      media?.removeEventListener('change', stop)
      win?.removeEventListener('blur', stop)
      doc.removeEventListener('visibilitychange', stop)
    }
  }, [motion, stale])
  useLayoutEffect(() => {
    const before = previous.current
    previous.current = index
    const fromBlank = wasBlank.current
    wasBlank.current = blank
    const profileChanged = revealProfile.current
    revealProfile.current = false
    if (profileChanged && personId) {
      profiles.current?.firstElementChild?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' })
    }
    const node = board.current!
    const doc = node.ownerDocument
    if (!motion || stale || (!before && !entering) || doc.hidden || !doc.hasFocus() ||
        doc.defaultView?.matchMedia?.(REDUCE_MOTION_QUERY).matches || !node.animate) return
    const track = (animation: Animation) => {
      transitions.current.add(animation)
      animation.onfinish = animation.oncancel = () => transitions.current.delete(animation)
    }
    if (!before && intro.current) track(intro.current.animate({ opacity: [0, 1] }, { duration: 160, fill: 'backwards', delay: 95 }))
    if (illustration.current && !fromBlank) {
      track(illustration.current.animate({ opacity: [0, 1], transform: ['translateY(8px) scale(.96)', 'none'] },
        { duration: 360, easing: 'cubic-bezier(.22,.72,.23,1)' }))
    }
    if (fromBlank && dependencies && index.size && diagram.current) {
      track(diagram.current.animate({ opacity: [0, 1], transform: ['translateY(6px)', 'none'] },
        { duration: 240, easing: 'cubic-bezier(.22,.72,.23,1)' }))
    }
    if (profileChanged && profiles.current) {
      track(profiles.current.animate({ opacity: [.45, 1], transform: ['translateY(5px)', 'translateY(0)'] },
        { duration: 200, easing: 'cubic-bezier(.22,.72,.23,1)' }))
    }
    let delay = before ? 0 : 220
    for (const item of index.values()) {
      if (transitions.current.size >= 10) break
      if (before?.has(item.task.id)) continue
      const row = rows.current.get(item.task.id)
      if (!row) continue
      track(row.animate({ opacity: [0, 1], transform: ['translateY(4px)', 'translateY(0)'] },
        { duration: 160, delay, easing: 'ease-out', fill: 'backwards' }))
      delay = Math.min(before ? 150 : 370, delay + 50)
    }
  }, [index, entering, motion, stale, personId, dependencies, blank])

  function toggleMember(id: string) {
    revealProfile.current = !shared
    setPerson(person?.id === id ? undefined : id)
  }

  function pickMember(id: string) {
    setFinding(false)
    setQuery('')
    if (controls.current) controls.current.inspect(id)
    else setPerson(id)
  }

  const select = (id: string) => {
    if (person && index.get(id)?.task.ownerId !== person.id) setPerson(undefined)
    if (chosen?.task.id === id) {
      const row = rows.current.get(id)
      row?.focus({ preventScroll: true })
      row?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' })
      return
    }
    jump.current = id
    setTask(id)
  }
  function conversation(owner?: TeamMember) {
    if (!owner || owner.external || stale) return null
    const isLead = owner === lead
    if (isLead ? !goToRoot : !openMember) return null
    const label = isLead ? (zh ? '返回主会话' : 'Back to main chat')
      : shared ? (zh ? `打开${owner.name}会话` : `Open chat with ${owner.name}`)
        : zh ? '打开会话' : 'Open chat'
    return <button type="button" className="lt-link" title={shared ? undefined : label}
      aria-label={isLead || shared ? label : `${label} · ${owner.name}`}
      onClick={() => isLead ? goToRoot?.() : openMember?.(owner.id)}>
      <span>{label}</span><Icon name="open" />
    </button>
  }
  const heading = zh ? '团队概览' : 'Team overview'
  const graph = zh ? '成员关系' : 'Members'
  const deps = zh ? '任务依赖' : 'Dependencies'
  const teamHeading = zh ? '成员分工' : 'Member assignments'
  const showAll = person && <button type="button" className="lt-all" onClick={() => {
    toggleMember(person.id)
    controls.current?.reset()
    sectionHeading.current?.focus({ preventScroll: true })
  }}>{zh ? '查看全部' : 'View all'}</button>

  const memberPath = !!lineage.length && <nav className="lt-lineage" aria-label={zh ? '委派路径' : 'Delegation path'}>
    {lineage.map(member => <button type="button" key={member.id}
      onClick={() => pickMember(member.id)}>{member.name}</button>)}
    <span aria-current="true">{person?.name}</span>
  </nav>

  return <div data-lumina-team="" ref={board} onScroll={e => { view.scrollTop = e.currentTarget.scrollTop }}>
    <div className="lt-body">
      <div className="lt-intro" ref={intro}>
        <div className="lt-title">
          <h1 title={rootTitle}><span>{heading}</span>{rootTitle && <span>{rootTitle}</span>}</h1>
          <TeamSignature zh={zh} />
        </div>
        <div className="lt-meta" role="status">
          {stale ? <span className="lt-alert">{zh ? '同步中断 · 上次同步结果' : 'Sync interrupted · Last synced data'}</span>
            : request ? goToRoot
              ? <button type="button" className="lt-alert" onClick={goToRoot}>{request}<Icon name="open" /></button>
              : <span className="lt-alert">{request}</span>
            : zh ? `${members.length} 名成员 · ${running} 人运行中` : `${members.length} member${members.length === 1 ? '' : 's'} · ${running} running`}
        </div>
        {shared && <div role="group" aria-label={zh ? '关系图' : 'Diagram'} className="lt-toggle">
          <button type="button" aria-pressed={!dependencies} onClick={() => setDependencies(false)}>{graph}</button>
          <button type="button" aria-pressed={dependencies} onClick={() => {
            setRevealMembers(false)
            setFinding(false)
            setQuery('')
            setDependencies(true)
            setPerson(undefined)
          }}>{deps}</button>
        </div>}
      </div>
      {(partial || (stale && retry)) && <div className="lt-warning">
        {partial && (zh ? '仅显示已加载的成员' : 'Showing loaded members only')}
        {retry && <button type="button" className="lt-link" onClick={retry}>{zh ? '重试' : 'Retry'}</button>}
      </div>}
      {blank ? !stale && <section className="lt-empty-tasks" role="status">
        <img ref={illustration} src={taskIllustration} alt="" width="640" height="320" draggable={false} />
        <h2>{zh ? '暂无共享任务' : 'No shared tasks yet'}</h2>
        <p>{zh ? '创建共享任务后，这里会显示分工与依赖关系。'
          : 'Task owners and dependencies will appear here when your team creates shared tasks.'}</p>
      </section> : <div className="lt-split">
        <section ref={diagram} data-team-graph="" aria-label={dependencies ? deps : graph}>
          {dependencies
            ? <Dependencies items={items} selected={chosen?.task.id} select={select} zh={zh} />
            : atlasAvailable ? <>
              {members.length > 1 && <div className="lt-find">
                <button type="button" className="lt-link" aria-expanded={finding} aria-controls={finding ? id + '-find' : undefined}
                  onClick={() => { setFinding(!finding); setQuery('') }}>{zh ? '查找成员' : 'Find member'}</button>
                {finding && <div id={id + '-find'} className="lt-find-panel" onKeyDown={event => {
                  if (event.key !== 'Escape') return
                  event.stopPropagation()
                  event.currentTarget.parentElement?.querySelector('button')?.focus()
                  setFinding(false)
                  setQuery('')
                }}>
                  <input autoFocus type="search" aria-label={zh ? '搜索成员或分工' : 'Search members or assignments'}
                    placeholder={zh ? '搜索成员或分工' : 'Search members or assignments'}
                    value={query} onChange={event => setQuery(event.target.value)}
                    onKeyDown={event => {
                      if (event.key !== 'Enter' || event.nativeEvent.isComposing) return
                      event.preventDefault()
                      event.stopPropagation()
                      const member = (matching ?? members)[0]
                      if (member) pickMember(member.id)
                    }} />
                  <ul>
                    {(matching ?? members).map(member => <li key={member.id}>
                      <button type="button" onClick={() => pickMember(member.id)}>
                        <MemberBadge badge={badges.get(member.id)} status={stale ? 'unknown' : member.status} />
                        <span><strong>{member.name}</strong><small>{[
                          directory.get(member.parentId ?? '')?.name, member.description,
                        ].filter(Boolean).join(' · ')}</small></span>
                      </button>
                    </li>)}
                  </ul>
                  {matching?.length === 0 && <p>{zh ? '没有匹配的成员' : 'No matching members'}</p>}
                </div>}
              </div>}
              <Graph members={graphMembers} badges={badges} selected={person?.id} locale={locale}
                select={(member, ensure) => {
                  if (ensure && member) setPerson(member)
                  else if (member) toggleMember(member)
                  else setPerson(undefined)
                }} motion={motion && !stale} matches={matches} controls={controls} memory={memory} />
            </> : <MemberGraph members={graphMembers}
                badges={badges} shared={shared} selected={person?.id} onSelect={toggleMember}
                motion={motion && !stale} entering={revealMembers} locale={locale} />}
        </section>
        {!shared ? <section className="lt-profile" aria-label={teamHeading}>
          <div className="lt-heading">
            <h2 ref={sectionHeading} tabIndex={-1}>{teamHeading}</h2>
            {showAll}
          </div>
          {atlasAvailable && memberPath}
          <ul ref={profiles}>
            {(person ? [person] : members).map(member => {
              const state = stale ? 'unknown' : member.status
              return <li key={member.id}>
                <button type="button" className="lt-summary" aria-pressed={person?.id === member.id} onClick={() => toggleMember(member.id)}
                  title={person ? (zh ? '查看全部成员' : 'Show all members') : (zh ? '只看这位成员的分工' : 'Show only this member')}>
                  <MemberBadge badge={badges.get(member.id)} status={state} />
                  <span className="lt-info">
                    <span className="lt-name">
                      <strong title={member.name}>{member.name}</strong>
                      <small data-lt-status={state}>{memberStatus(state, locale)}</small>
                    </span>
                    {member.description && <span>{member.description}</span>}
                  </span>
                </button>
                {conversation(member)}
              </li>
            })}
          </ul>
        </section> : <section className="lt-tasks">
          <div className="lt-heading">
            <h2 ref={sectionHeading} tabIndex={-1}>{person ? (zh ? `${person.name}的任务` : `Tasks for ${person.name}`) : zh ? '共享任务' : 'Shared tasks'}</h2>
            {person ? showAll
              : !!items.length && <span>{zh ? '已完成' : 'Completed'} {done}/{items.length}
                <i aria-hidden="true"><i style={{ width: done / items.length * 100 + '%' }} /></i></span>}
          </div>
          {person && <div className="lt-assignment">
            <div>
              <span><MemberBadge badge={badges.get(person.id)} status={stale ? 'unknown' : person.status} />
                {memberStatus(stale ? 'unknown' : person.status, locale)}</span>
              {conversation(person)}
            </div>
            {atlasAvailable && memberPath}
            {person.description && <p>{person.description}</p>}
          </div>}
          {!shown.length && !stale && <p className="lt-note">{person
            ? zh ? '暂无负责的任务' : 'No tasks assigned'
            : zh ? '暂无共享任务' : 'No shared tasks'}</p>}
          {shown.map(({ task, phase, owner, ownerLabel, progress, waiting, next, incomplete }, n) => {
            const expanded = chosen?.task === task
            const detail = id + '-detail-' + n
            const description = task.description?.trim() ? task.description : ''
            const link = expanded && !person && conversation(owner)
            return <div className="lt-record" key={task.id}>
              <button type="button" className="lt-row"
                ref={el => { if (el) rows.current.set(task.id, el); else rows.current.delete(task.id) }}
                aria-expanded={expanded} aria-controls={expanded ? detail : undefined}
                onKeyDown={e => {
                  if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return
                  const target = e.key === 'Home' ? 0 : e.key === 'End' ? shown.length - 1 :
                    e.key === 'ArrowUp' ? n - 1 : e.key === 'ArrowDown' ? n + 1 : undefined
                  if (target == null || !shown[target]) return
                  e.preventDefault()
                  rows.current.get(shown[target].task.id)?.focus()
                }}
                onClick={() => setTask(expanded ? undefined : task.id)}>
                <span data-phase={phase}><Icon name={phase} /></span>
                <span><strong title={task.subject}>{task.subject}</strong><small title={progress}>{progress}</small></span>
                {!person && <span className="lt-owner">
                  {owner ? <MemberBadge badge={badges.get(owner.id)} status={stale ? 'unknown' : owner.status} />
                    : task.ownerId && <Icon name="member" />}
                  <span title={ownerLabel}>{ownerLabel}</span>
                </span>}
                <Icon name="chevron" />
              </button>
              {expanded && <div id={detail} className="lt-extra">
                {description.length > 160 ? <details>
                  <summary>{zh ? '查看完整任务说明' : 'View full description'}</summary><p>{description}</p>
                </details> : description && <><h3>{zh ? '任务说明' : 'Description'}</h3><p>{description}</p></>}
                {!description && !incomplete && !waiting.length && !next.length && !link &&
                  <p>{zh ? '暂无任务说明' : 'No description provided'}</p>}
                {incomplete && <p>{zh ? '依赖信息不全' : 'Missing dependency information'}</p>}
                <Relations title={phase === 'blocked' ? zh ? '正在等待' : 'Waiting for' : zh ? '尚未完成的前置' : 'Unfinished prerequisites'}
                  items={waiting} select={select} />
                <Relations title={zh ? '后续任务' : 'Dependent tasks'} items={next} select={select} />
                {link}
              </div>}
            </div>
          })}
        </section>}
      </div>}
    </div>
  </div>
}
