import type { TeamMember } from '../model.ts'
import { REDUCE_MOTION_QUERY } from '../../core/motion.ts'

import {
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type RefObject,
  type CSSProperties,
  type MouseEvent,
  type PointerEvent,
  type KeyboardEvent,
} from 'react'
import { MemberMark, MemberBadge, type MemberBadges } from '../MemberBadge.tsx'
import { memberStatus } from '../MemberGraph.tsx'
import { LeadHalo } from '../LeadHalo.tsx'
import { clamp, layout, placeNodes, labels, type AtlasLayout, type AtlasNode, type Camera } from './layout.ts'
import { Links } from './links.tsx'
import { useAtlasMotion } from './transition.ts'
import { Tool, Icon } from './icons.tsx'

type View = Camera | { anchor: string; scale: number }
interface Drag {
  id: number
  x: number
  y: number
  camera: Camera
  moved: boolean
}
export interface AtlasView {
  view?: View
  branch?: string | null
}
export interface AtlasControls {
  inspect(id: string): void
  reset(): void
}
interface GraphProps {
  members: readonly TeamMember[]
  badges: MemberBadges
  selected?: string | null
  select: (id: string | null, ensure?: boolean) => void
  locale: 'zh' | 'en'
  playing?: boolean
  motion?: boolean
  matches?: ReadonlySet<string> | null
  wide?: boolean
  toggleWide?: () => void
  controls: RefObject<AtlasControls | null>
  memory?: AtlasView
}
function usePlaying(stage: RefObject<HTMLDivElement | null>, enabled: boolean) {
  const [playing, setPlaying] = useState(false)
  useLayoutEffect(() => {
    const element = stage.current
    if (!enabled || !element) return
    const doc = element.ownerDocument
    const win = doc.defaultView
    if (!win) return
    const media = win.matchMedia?.(REDUCE_MOTION_QUERY)
    let visible = !win.IntersectionObserver
    const sync = () => setPlaying(visible && !doc.hidden && doc.hasFocus() && !media?.matches)
    const blur = () => setPlaying(false)
    const observer =
      win.IntersectionObserver &&
      new win.IntersectionObserver(([entry]) => {
        visible = !!entry?.isIntersecting
        sync()
      })
    observer?.observe(element)
    win.addEventListener('focus', sync)
    win.addEventListener('blur', blur)
    doc.addEventListener('visibilitychange', sync)
    media?.addEventListener('change', sync)
    sync()
    return () => {
      observer?.disconnect()
      win.removeEventListener('focus', sync)
      win.removeEventListener('blur', blur)
      doc.removeEventListener('visibilitychange', sync)
      media?.removeEventListener('change', sync)
    }
  }, [stage, enabled])
  return enabled && playing
}

const home: Camera = { scale: 1, x: 0, y: 0 }
function bounded(base: AtlasLayout, scale: number, x: number, y: number) {
  const dx = (base.w * (scale - 0.6)) / 2,
    dy = (base.h * (scale - 0.6)) / 2
  return { scale, x: clamp(x, -dx, dx), y: clamp(y, -dy, dy) }
}

export function Graph({
  members,
  badges,
  selected,
  select,
  locale,
  playing: previewPlaying,
  motion = false,
  matches,
  wide,
  toggleWide,
  controls,
  memory,
}: GraphProps) {
  const zh = locale === 'zh'
  const stage = useRef<HTMLDivElement>(null),
    drag = useRef<Drag | null>(null),
    timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined),
    suppressClick = useRef(false)
  const [size, setSize] = useState<[number, number]>([0, 0])
  const [view, setView] = useState<View>(() => memory?.view ?? home)
  const [browse, setBrowse] = useState(false)
  const [dragging, setDragging] = useState(false)
  const [hover, setHover] = useState<string | null>(null)
  const [key, setKey] = useState<string | null>(null)
  const [candidates, setCandidates] = useState<{ x: number; y: number; near: AtlasNode[] } | null>(null)
  const [branch, setBranch] = useState<string | null>(() => memory?.branch ?? null)
  const [w, h] = size
  const gradient = 'lm-atlas-handoff-' + useId().replace(/[^a-zA-Z0-9_-]/g, '')
  const eligible = usePlaying(stage, motion)
  const playing = previewPlaying ?? eligible
  useLayoutEffect(() => {
    if (memory) {
      memory.view = view
      memory.branch = branch
    }
  }, [memory, view, branch])
  useLayoutEffect(() => {
    const element = stage.current!
    const win = element.ownerDocument.defaultView
    const update = () => {
      const { clientWidth: width, clientHeight: height } = element
      setSize((previous) => (previous[0] === width && previous[1] === height ? previous : [width, height]))
    }
    const observer = win?.ResizeObserver && new win.ResizeObserver(update)
    observer?.observe(element)
    if (!observer) win?.addEventListener('resize', update)
    update()
    return () => {
      observer?.disconnect()
      win?.removeEventListener('resize', update)
      clearTimeout(timer.current)
    }
  }, [])
  // Status and label refreshes leave the underlying geometry and folds in place.
  const structure = JSON.stringify(members.map(({ id, parentId }) => [id, parentId]))
  const base = useMemo(() => layout(members, w, h), [structure, w, h])
  const topology = base.fan
    ? 'fan'
    : members.some((m) => m.parentId && m.parentId !== members[0]?.id)
      ? 'tree'
      : 'radial'
  const camera = useMemo(() => {
    if (!('anchor' in view)) return view
    const node = base.points.find((p) => p.id === view.anchor)
    if (!node) return home
    return bounded(base, view.scale, (base.cx - node.x) * view.scale, (base.cy - node.y) * view.scale)
  }, [base, view])
  const focus = key || hover || selected || undefined
  const nodes = useMemo(() => placeNodes(base, camera, focus, members), [base, camera, focus, members])
  const tags = useMemo(() => labels(nodes, w, h, base.fan, focus), [nodes, w, h, base.fan, focus])
  const lookup = new Map(nodes.map((n) => [n.id, n]))
  const running = new Set(members.filter((m) => m.status === 'running' && m.parentId).map((m) => m.id))
  const highlight = new Set<string>()
  for (let p = lookup.get(focus ?? ''); p && !highlight.has(p.id); p = lookup.get(p.member.parentId ?? ''))
    highlight.add(p.id)
  const subtree = new Set([branch])
  if (branch) {
    const families = new Map<string | null | undefined, string[]>()
    for (const p of nodes.slice(1)) {
      const id = p.member.parentId
      const family = families.get(id) ?? []
      family.push(p.id)
      families.set(id, family)
    }
    for (const id of subtree) for (const child of families.get(id) ?? []) subtree.add(child)
  }
  const faded = new Set<string>(
    nodes
      .filter(
        (p) =>
          p.index && !highlight.has(p.id) && ((matches && !matches.has(p.id)) || (branch && !subtree.has(p.id))),
      )
      .map((p) => p.id),
  )

  function reset() {
    setView(home)
    setBranch(null)
    setCandidates(null)
    setBrowse(false)
    setHover(null)
  }
  function zoom(ratio: number, px = 0, py = 0) {
    setView((v) => {
      const prev = 'anchor' in v ? camera : v
      const s = clamp(prev.scale * ratio, 1, 6)
      return s <= 1
        ? home
        : bounded(base, s, px + ((prev.x - px) * s) / prev.scale, py + ((prev.y - py) * s) / prev.scale)
    })
    setHover(null)
    setCandidates(null)
  }
  function center(id: string, scale: number) {
    setView({ anchor: id, scale })
  }
  function inspect(id: string) {
    const node = lookup.get(id)
    if (!node) return
    clearTimeout(timer.current)
    setBranch(id)
    setBrowse(true)
    setCandidates(null)
    setHover(null)
    select(id, true)
    center(id, base.fan ? 1.45 : 2)
    stage.current?.querySelectorAll<HTMLButtonElement>('[data-node]')[node.index]?.focus({ preventScroll: true })
  }
  useAtlasMotion(stage, { nodes, badges, selected, fan: base.fan, w, h, camera, playing, dragging, gradient })
  useLayoutEffect(() => {
    setHover(null)
    setCandidates(null)
    if (!lookup.has(key ?? '')) setKey(null)
    if ('anchor' in view && !lookup.has(view.anchor)) reset()
    clearTimeout(timer.current)
  }, [topology, members.length])
  useLayoutEffect(() => {
    const target = lookup.get(selected ?? '')
    if (!target) setBranch(null)
    if (branch && selected !== branch) setBranch(null)
    if (target && camera.scale > 1 && (target.x < 25 || target.x > w - 25 || target.y < 25 || target.y > h - 25))
      center(target.id, camera.scale)
  }, [selected, w, h, topology, members.length])
  useLayoutEffect(() => {
    controls.current = { inspect, reset }
    const el = stage.current!
    function wheel(e: WheelEvent) {
      if (!browse || e.ctrlKey || e.metaKey) return
      e.preventDefault()
      const rect = el.getBoundingClientRect()
      zoom(Math.exp(-e.deltaY * 0.002), e.clientX - rect.left - w / 2, e.clientY - rect.top - h / 2)
    }
    el.addEventListener('wheel', wheel, { passive: false })
    return () => {
      el.removeEventListener('wheel', wheel)
      controls.current = null
    }
  })
  function start(e: PointerEvent<HTMLDivElement>) {
    suppressClick.current = false
    if (e.button !== 0 || (e.target as Element).closest('.candidates')) return
    drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, camera, moved: false }
  }
  function move(e: PointerEvent<HTMLDivElement>) {
    const d = drag.current
    if (!d || e.pointerId !== d.id || !(e.buttons & 1)) return
    const dx = e.clientX - d.x,
      dy = e.clientY - d.y
    if (!d.moved && Math.hypot(dx, dy) < 5) return
    d.moved = true
    if (!browse && (camera.scale === 1 || e.pointerType === 'touch')) return
    stage.current?.setPointerCapture?.(e.pointerId)
    setDragging(true)
    setHover(null)
    setKey(null)
    setCandidates(null)
    setView(bounded(base, d.camera.scale, d.camera.x + dx, d.camera.y + dy))
  }
  function finish() {
    suppressClick.current = !!drag.current?.moved
    drag.current = null
    setDragging(false)
  }
  function click(e: MouseEvent<HTMLDivElement>) {
    if ((e.target as Element).closest('.candidates')) return
    if (e.detail && suppressClick.current) {
      suppressClick.current = false
      return
    }
    setCandidates(null)
    const id = (e.target as Element).closest<HTMLElement>('[data-node]')?.dataset.node
    clearTimeout(timer.current)
    if (e.detail === 0) {
      if (id) select(id)
      return
    }
    if (
      'pointerType' in e.nativeEvent &&
      e.nativeEvent.pointerType === 'touch' &&
      !stage.current?.dataset.shifting &&
      !base.fan
    ) {
      const rect = stage.current!.getBoundingClientRect()
      const x = e.clientX - rect.left,
        y = e.clientY - rect.top
      const near = nodes.filter((n) => Math.hypot(n.x - x, n.y - y) < Math.max(18, n.size / 2))
      if (near.length > 1) {
        setCandidates({ x, y, near })
        return
      }
      if (!id && near.length === 1) {
        select(near[0]!.id)
        return
      }
    }
    if (!id) {
      select(null)
      setHover(null)
      return
    }
    if (e.detail > 1) {
      inspect(id)
      return
    }
    // Delay only the deselection, so a double-click never clears a focused member.
    if (selected === id) timer.current = setTimeout(() => select(id), 250)
    else select(id)
  }
  function keys(e: KeyboardEvent<HTMLDivElement>) {
    if (e.key === 'Escape') {
      if (candidates) setCandidates(null)
      else if (browse) setBrowse(false)
      else if (wide) toggleWide?.()
      else {
        setKey(null)
        select(null)
      }
      return
    }
    if (!['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Home'].includes(e.key)) return
    e.preventDefault()
    const a = lookup.get(key || selected || '') || nodes[0]!
    const dx = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0
    const dy = e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0
    let best = nodes[0]!,
      score = Infinity
    for (const n of nodes) {
      const x = n.x - a.x,
        y = n.y - a.y,
        along = x * dx + y * dy
      if (along <= 0) continue
      const s = along + Math.abs(y * dx - x * dy) * 2
      if (s < score) {
        best = n
        score = s
      }
    }
    if (best.x < 18 || best.y < 18 || best.x > w - 18 || best.y > h - 18) center(best.id, camera.scale)
    stage.current!.querySelectorAll<HTMLButtonElement>('[data-node]')[best.index]?.focus({ preventScroll: true })
  }
  const peek = lookup.get(key || hover || '')
  const parent = lookup.get(peek?.member.parentId ?? '')
  const showPeek = peek && !dragging && !candidates
  const { scale } = camera
  const hub = nodes[0]!
  const tabId = lookup.has(key ?? '') ? key : lookup.has(selected ?? '') ? selected : hub.id
  return (
    <div className="drawing" data-lumina-atlas="">
      <div
        ref={stage}
        className="stage"
        role="group"
        tabIndex={-1}
        aria-label={zh ? '成员关系' : 'Agent relationships'}
        data-lm-members=""
        data-lm-playing={playing ? '' : undefined}
        data-fan={base.fan}
        data-layout={topology}
        data-browse={browse}
        data-dragging={dragging}
        data-level={nodes[1]?.level}
        onPointerDown={start}
        onPointerMove={move}
        onPointerUp={finish}
        onPointerCancel={finish}
        onClick={click}
        onKeyDown={keys}
        onPointerLeave={() => setHover(null)}
      >
        {!!w && !!h && (
          <>
            <div
              className="projection"
              style={{ transform: 'translate(' + camera.x + 'px,' + camera.y + 'px) scale(' + scale + ')' }}
            >
              {!base.fan && (
                <svg className="orbits" width={w} height={h} aria-hidden="true">
                  {[0.34, 0.58, 0.81, 1.035].map((r, i) => (
                    <ellipse
                      key={r}
                      cx={base.cx}
                      cy={base.cy}
                      rx={base.rx * r}
                      ry={base.ry * r}
                      strokeDasharray={i % 2 ? '2 5' : undefined}
                    />
                  ))}
                </svg>
              )}
              <Links
                base={base}
                scale={scale}
                badges={badges}
                highlighted={highlight}
                faded={faded}
                running={running}
                playing={playing}
              />
            </div>
            <svg className="handoff" aria-hidden="true">
              <defs>
                <linearGradient id={gradient} x2="1" y2=".42">
                  <stop stopColor="var(--lm-coral)" />
                  <stop offset=".42" stopColor="var(--lm-iris)" />
                  <stop offset=".75" stopColor="var(--lm-accent)" />
                  <stop offset="1" stopColor="var(--lm-ice)" />
                </linearGradient>
              </defs>
              <g />
            </svg>
            {nodes.map((n) => {
              const { id, member, index, x, y, size, icon } = n
              const badge = badges.get(id)!,
                status = memberStatus(member.status, locale)
              const tag = tags.get(id)
              const mark = !index || tag || icon || n.level === 3
              return (
                <button
                  key={id}
                  type="button"
                  data-node={id}
                  data-parent={member.parentId}
                  data-lm-tone={badge.tone}
                  data-lm-status={member.status}
                  data-lm-root={!index || undefined}
                  data-dim={faded.has(id)}
                  data-current={focus === id}
                  className={'point ' + (!index ? 'lead' : icon ? 'glyph' : mark ? 'orb' : 'star')}
                  aria-label={[lookup.get(member.parentId ?? '')?.member.name, member.name, status]
                    .filter(Boolean)
                    .join(' · ')}
                  aria-pressed={selected === id}
                  tabIndex={id === tabId ? 0 : -1}
                  style={
                    { transform: 'translate(' + x + 'px,' + y + 'px)', '--diameter': size + 'px' } as CSSProperties
                  }
                  onPointerEnter={(e) => {
                    if (!dragging && e.pointerType === 'mouse' && !stage.current?.dataset.shifting) setHover(id)
                  }}
                  onPointerLeave={() => setHover(null)}
                  onFocus={(e) => {
                    if (e.target.matches(':focus-visible')) setKey(id)
                  }}
                  onBlur={() => setKey(null)}
                >
                  <span className="target">
                    <MemberMark badge={badge}>{!index && <LeadHalo members={members} branches={[]} />}</MemberMark>
                    {index > 0 && <span className="bead" />}
                    {member.status === 'failed' && <i className="errorFlag">!</i>}
                  </span>
                  {tag && (
                    <span
                      className="caption"
                      style={{ left: tag.x - x + 6, top: tag.y - y + 6, width: tag.w, height: tag.h }}
                    >
                      <span>{member.name}</span>
                      {tag.h > 25 && <small>{status}</small>}
                    </span>
                  )}
                </button>
              )
            })}
            {showPeek && (
              <div
                className="peek"
                style={{
                  left: clamp(peek.x - 110, 6, w - 232),
                  top: peek.y > h / 2 ? peek.y - 114 : peek.y + peek.size / 2 + 15,
                }}
              >
                <div>
                  <MemberBadge badge={badges.get(peek.id)} status={peek.member.status} />
                  <b>{peek.member.name}</b>
                </div>
                <span>
                  {parent && parent.member.name + ' → '}
                  {memberStatus(peek.member.status, locale)}
                </span>
                {peek.member.description && <p>{peek.member.description}</p>}
              </div>
            )}
            {candidates && (
              <div
                className="candidates"
                style={{ left: clamp(candidates.x, 6, w - 212), top: clamp(candidates.y, 5, h - 172) }}
              >
                {candidates.near.map((n) => (
                  <button
                    type="button"
                    key={n.id}
                    onClick={() => {
                      select(n.id, true)
                      setCandidates(null)
                    }}
                  >
                    <MemberBadge badge={badges.get(n.id)} status={n.member.status} />
                    {n.member.name}
                  </button>
                ))}
              </div>
            )}
          </>
        )}
      </div>
      <div className="zoom">
        <Tool
          icon="move"
          aria-pressed={browse}
          label={
            browse
              ? zh
                ? '退出图内浏览'
                : 'Stop browsing'
              : zh
                ? '浏览图谱 · 拖动平移，滚轮缩放'
                : 'Browse · Drag to pan, wheel to zoom'
          }
          onClick={() => {
            setBrowse(!browse)
            stage.current?.focus({ preventScroll: true })
          }}
        />
        <i />
        <Tool icon="minus" label={zh ? '缩小' : 'Zoom out'} disabled={scale <= 1} onClick={() => zoom(0.75)} />
        <button type="button" className="percent" onClick={reset} title={zh ? '恢复全景' : 'Reset view'}>
          {Math.round(scale * 100)}%
        </button>
        <Tool icon="plus" label={zh ? '放大' : 'Zoom in'} disabled={scale >= 6} onClick={() => zoom(4 / 3)} />
        <i />
        <button type="button" className="fit" onClick={reset}>
          <Icon name="fit" size={16} />
          {zh ? '全景' : 'Fit'}
        </button>
        {toggleWide && (
          <Tool
            icon={wide ? 'restore' : 'full'}
            label={wide ? (zh ? '退出全屏' : 'Exit full screen') : zh ? '全屏图谱' : 'Full screen'}
            onClick={toggleWide}
          />
        )}
      </div>
      {browse && (
        <button type="button" className="exitBrowse" onClick={() => setBrowse(false)}>
          {zh ? '退出浏览' : 'Done'} <Icon name="close" size={14} />
        </button>
      )}
      {(hub.x < 0 || hub.y < 0 || hub.x > w || hub.y > h) && (
        <button type="button" className="toRoot" onClick={reset}>
          <Icon name="back" size={14} />
          {hub.member.name}
        </button>
      )}
    </div>
  )
}
