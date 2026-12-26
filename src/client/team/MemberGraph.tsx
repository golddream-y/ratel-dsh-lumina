import { useId, useLayoutEffect, useRef, type CSSProperties, type ReactNode } from 'react'
import { BrandMark } from '../brand/artwork.tsx'
import { REDUCE_MOTION_QUERY } from '../core/motion.ts'
import { SilkPaint, Branch } from './MemberSilk.tsx'
import { LeadHalo } from './LeadHalo.tsx'
import type { TeamMember } from './model.ts'

interface GraphProps {
  shared?: boolean
  members: readonly TeamMember[]
  selected?: string
  onSelect: (id: string) => void
  motion: boolean
  entering: boolean
  locale: 'zh' | 'en'
}

const states = {
  running: ['运行中', 'Running'], idle: ['空闲', 'Idle'], done: ['本轮结束', 'Turn ended'],
  unknown: ['待确认', 'Unknown'], failed: ['执行失败', 'Failed'], approval: ['待审批', 'Approval'],
  question: ['待回答', 'Question'], review: ['待评审', 'Review'], continued: ['可补答', 'Can reply'],
} as const

export function memberStatus(status: TeamMember['status'], locale: GraphProps['locale']) {
  return states[status][locale === 'zh' ? 0 : 1]
}

// Only the finite reveals and arrival echoes use WAAPI. Position and path transitions retarget
// from their current interpolated values if more updates arrive mid-flight.
function useGraphMotion({ members, motion, entering }: GraphProps) {
  const graph = useRef<HTMLDivElement>(null)
  const previous = useRef<Map<string, TeamMember['status']> | null>(null)
  const animations = useRef(new Set<Animation>())
  useLayoutEffect(() => {
    const host = graph.current
    if (!host || !motion) return
    const doc = host.ownerDocument
    const view = doc.defaultView
    if (!view) return
    const preference = view.matchMedia?.(REDUCE_MOTION_QUERY)
    let visible = true
    const stop = () => {
      host.removeAttribute('data-lm-playing')
      for (const a of animations.current) a.cancel()
      animations.current.clear()
    }
    const sync = () => {
      if (visible && !doc.hidden && doc.hasFocus() && !preference?.matches) host.setAttribute('data-lm-playing', '')
      else stop()
    }
    const observer = view.IntersectionObserver && new view.IntersectionObserver(([entry]) => {
      visible = !!entry?.isIntersecting
      sync()
    })
    observer?.observe(host)
    view.addEventListener('blur', stop)
    view.addEventListener('focus', sync)
    doc.addEventListener('visibilitychange', sync)
    preference?.addEventListener('change', sync)
    sync()
    return () => {
      observer?.disconnect()
      view.removeEventListener('blur', stop)
      view.removeEventListener('focus', sync)
      doc.removeEventListener('visibilitychange', sync)
      preference?.removeEventListener('change', sync)
      stop()
    }
  }, [motion])
  useLayoutEffect(() => {
    const host = graph.current
    const before = previous.current
    previous.current = new Map(members.map(member => [member.id, member.status]))
    if ((!before && !entering) || !host?.hasAttribute('data-lm-playing') || !host.animate) return
    const added = members.filter(member => !before?.has(member.id))
    if (!added.length && !members.some(m => (m.status === 'running') !== (before?.get(m.id) === 'running'))) return
    const delays = new Map(added.map((m, i) => [m.id, before
      ? 95 + Math.min(150, i * 50)
      : 240 + Math.min(150, Math.max(0, i-1) * 50)]))
    function play(el: Element, frames: PropertyIndexedKeyframes, duration: number, delay: number) {
      const a = el.animate(frames, { duration, delay, easing: 'cubic-bezier(.22,.72,.23,1)', fill: 'backwards' })
      animations.current.add(a)
      a.onfinish = a.oncancel = () => animations.current.delete(a)
    }
    if (added.length) {
      for (const rect of host.querySelectorAll<SVGRectElement>('[data-lm-front]')) {
        const delay = delays.get(rect.dataset.lmFront!)
        if (delay !== undefined) play(rect, { transform: ['translateX(-562px)', 'translateX(0px)'] }, 320, delay)
      }
    }
    // The start of the branch reveal crosses the badge just after launch.
    // Port elements are removed as soon as their own member stops.
    for (const port of host.querySelectorAll<HTMLElement>('[data-lm-port]')) {
      const id = port.dataset.lmPort!
      if (before?.get(id) === 'running') continue
      play(port, { opacity: [0, 1, 0], scale: [.84, 1, 1.17] }, 335,
        delays.get(id) ?? Number(port.dataset.lmDelay))
    }
    for (const node of host.querySelectorAll<HTMLButtonElement>('[data-lm-node]')) {
      const id = node.dataset.lmNode!
      const delay = delays.get(id)
      if (delay === undefined) {
        const old = before?.get(id)
        const running = node.dataset.lmStatus === 'running'
        if (!old || (old === 'running') === running) continue
        const wave = node.querySelector('[data-lm-wave]')!
        // A new event can arrive before the previous ripple has finished.
        for (const a of wave.getAnimations?.() ?? []) a.cancel()
        if (running) {
          const arrival = node.hasAttribute('data-lm-parent') ? 0 : 360 + Number(node.dataset.lmDelay)
          play(wave, { opacity: [0, .94, 0], scale: [.88, 1.1, 1.65] }, 500, arrival)
        } else {
          play(wave, { opacity: [0, .65, 0], scale: [1.36, 1.09, .9] }, 280, 0)
        }
        continue
      }
      if (id === members[0]?.id) play(node, { opacity: [0,1], scale: [.94,1] }, 180, 140)
      else {
        play(node, { opacity: [0,1], translate: ['-7px 0','0 0'] }, 200, delay + 120)
        play(node.firstElementChild!, { scale: [.92,1] }, 200, delay + 120)
      }
    }
  }, [members, entering])
  return graph
}

// Distinct abstract marks. No role, assignment, or activity is inferred from
// a member's name or message text.
const marks = [
  'm3 8 9-5 9 5-9 5z M3 12l9 5 9-5M3 16l9 5 9-5',
  'M6 4h12q3 0 3 3v10q0 3-3 3H6q-3 0-3-3V7q0-3 3-3ZM3 9h18M9 9v11',
  'M4 7l8-4 8 4v10l-8 4-8-4zM4 7l8 4 8-4M12 11v10',
  'M12 2.5 21.5 12 12 21.5 2.5 12zM7 12l5-5 5 5-5 5z',
  'M4 16l8-13 8 13-8 5zM4 16l8-5 8 5M12 3v8',
  'M3 4h7v7H3zM14 4h7v7h-7zM3 15h7v5H3zM14 15h7v5h-7z',
]

function Node({ member, mark, y, parent, root, selected, onSelect, locale, shared = true, delay = 0, children }: {
  member: TeamMember; mark: number; y: number; parent?: TeamMember; root: boolean; delay?: number; children?: ReactNode
} & Pick<GraphProps, 'selected' | 'onSelect' | 'locale' | 'shared'>) {
  const status = memberStatus(member.status, locale)
  const name = parent ? `${parent.name} → ${member.name}` : member.name
  const action = shared ? (locale === 'zh' ? '查看分工' : 'Show assignments')
    : (locale === 'zh' ? '查看成员' : 'View member')
  return <button type="button" data-lm-node={member.id} data-lm-status={member.status}
    data-lm-tone={mark % marks.length} data-lm-parent={!parent || undefined} data-lm-root={root || undefined} data-lm-delay={delay}
    aria-pressed={selected === member.id} title={name}
    aria-label={`${name} · ${status} · ${action}`}
    style={{ '--lm-stagger': `${delay}ms`, transform: `translate(calc(var(--lm-icon) * -.5), calc(${y} * var(--lm-unit) - 50%))` } as CSSProperties}
    onClick={() => onSelect(member.id)}>
    <span data-lm-mark="" aria-hidden="true">
      <span data-lm-wave="" />
      {children}
      {root ? <BrandMark periodic={false} size={42}/> :
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
          <path d={marks[mark % marks.length]} fill="currentColor" fillOpacity=".12" />
        </svg>}
    </span>
    <span data-lm-label=""><span>{member.name}</span><small>{status}</small></span>
  </button>
}

function Family({ parent, children, props, indices }: {
  parent: TeamMember; children: TeamMember[]; props: GraphProps; indices: Map<string, number>
}) {
  const uid = 'lm-' + useId().replace(/[^a-zA-Z0-9_-]/g, '') + '-'
  const n = children.length
  // Reserve space for the first four direct reports so an expanding team
  // doesn't push an open task or the lead node down the panel.
  const height = Math.max(248, n * 62)
  const rows = children.map((member, i) => ({
    member, y: (i + .5) * height / n, delay: Math.min(4, i) * 32,
  }))
  return <div data-lm-family="" data-lm-alone={!n || undefined}
    style={{ height: `calc(${height} * var(--lm-unit))` }}>
    {n > 0 && <svg aria-hidden="true" data-lm-wires="" viewBox={`0 0 1000 ${height}`} preserveAspectRatio="none" fill="none">
      <SilkPaint uid={uid}/>
      {rows.map(({ member, y, delay }, index) => <Branch key={member.id} index={index} count={n} delay={delay} id={member.id} running={member.status === 'running'} uid={uid} y={y}
        height={height} selected={props.selected === member.id}/>)}
    </svg>}
    <Node {...props} member={parent} root={parent === props.members[0]} mark={indices.get(parent.id)!} y={height/2}>
      {parent === props.members[0] && <LeadHalo members={props.members} branches={rows}/>}
    </Node>
    {rows.map(({ member, y, delay }) => <Node key={member.id} {...props} member={member} delay={delay}
      mark={indices.get(member.id)!} root={false} parent={parent} y={y}/>)}
  </div>
}

export function MemberGraph(props: GraphProps) {
  const graph = useGraphMotion(props)
  const { members } = props
  const indices = new Map(members.map((member, i) => [member.id, Math.max(0, i-1)]))
  const families = new Map<string, TeamMember[]>()
  for (const child of members.slice(1)) {
    if (!child.parentId || !indices.has(child.parentId) || child.parentId === child.id) continue
    const children = families.get(child.parentId) ?? []
    children.push(child)
    families.set(child.parentId, children)
  }
  return <div ref={graph} data-lm-members="" data-lm-motion={props.motion}>
    {members.map((member, i) => {
      const children = families.get(member.id)
      // Keep unknown parentage unconnected. Nested parents get their own fan.
      if (!children && i && member.parentId && member.id !== member.parentId && indices.has(member.parentId)) return null
      return <Family key={member.id} parent={member} children={children ?? []} props={props} indices={indices}/>
    })}
  </div>
}
