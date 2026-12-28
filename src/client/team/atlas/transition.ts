import type { RefObject } from 'react'
import type { MemberBadges } from '../MemberBadge.tsx'
import type { Position, Camera, AtlasNode } from './layout.ts'

interface Pose extends Position {
  size: number
  opacity?: number
}
type Snapshot = (id: string) => Pose | undefined | null
type Play = (element: Element, frames: Keyframe[]) => Animation
type Phase = 'keep' | 'new' | 'in' | 'out'
interface Frame {
  nodes: AtlasNode[]
  badges: MemberBadges
  selected?: string | null
  fan: boolean
  w: number
  h: number
  camera: Camera
  playing: boolean
  dragging: boolean
  gradient: string
}

import { useLayoutEffect, useRef } from 'react'
import { clamp } from './layout.ts'

// The temporary strokes and the buttons use the same sampled trajectories.
// The browser interpolates both. No layout reads or React updates on each tick.
const steps = 8
const mix = (a: number, b: number, p: number) => a + (b - a) * p
const at = (a: Position, b: Position, p: number) => ({ x: mix(a.x, b.x, p), y: mix(a.y, b.y, p) })
const poses = <T>(fn: (time: number, index: number) => T) =>
  Array.from({ length: steps + 1 }, (_, i) => fn(i / steps, i))
// Arrive one beat before the animation ends. Only then cross-fade into
// the fully detailed, stationary SVG so no endpoints appear twice.
const landing = (steps - 1) / steps
const travel = <T>(fn: (time: number, index: number) => T) => poses((t, i) => fn(Math.min(1, t / landing), i))
const xy = (p: Position) => p.x.toFixed(2) + ' ' + p.y.toFixed(2)
const parentOf = (n: AtlasNode) => n.member.parentId

// Keep a partially visible arrival at its current brightness and apparent
// diameter when a new layout interrupts it. Frames share the path clock.
function appearance(p: AtlasNode, old?: Pose) {
  const wait = 0.1 + (p.index % 6) * 0.04
  return travel((t) => {
    const progress = old ? t : clamp((t - wait) / (0.83 - wait), 0, 1)
    const size = old
      ? mix(old.size, p.size, t)
      : p.size * (0.1 + 0.98 * progress - 0.08 * clamp((t - 0.83) / 0.17, 0, 1))
    return { size, opacity: mix(old?.opacity ?? (old ? 1 : 0), 1, progress) }
  })
}

function sample(path: Position[], t: number) {
  const pos = clamp(t, 0, 1) * steps,
    i = Math.min(steps - 1, Math.floor(pos))
  return at(path[i]!, path[i + 1]!, pos - i)
}

// Existing members turn about the moving lead via the shorter arc. This
// avoids flying through the whale, even when branches exchange sides.
function arc(a: Position, b: Position, oldLead: Position, lead: Position, w: number, h: number) {
  const ax = a.x - oldLead.x,
    ay = a.y - oldLead.y,
    bx = b.x - lead.x,
    by = b.y - lead.y
  const start = Math.atan2(ay, ax)
  const sweep = Math.atan2(ax * by - ay * bx, ax * bx + ay * by)
  const r0 = Math.hypot(ax, ay),
    r1 = Math.hypot(bx, by)
  const inside = (p: Position) => p.x >= 0 && p.x <= w && p.y >= 0 && p.y <= h
  const limit = inside(a) && inside(b)
  return travel((t) => {
    if (!t) return a
    if (t === 1) return b
    const center = at(oldLead, lead, t)
    const angle = start + t * sweep
    const r = mix(r0, r1, t)
    const x = center.x + r * Math.cos(angle),
      y = center.y + r * Math.sin(angle)
    if (!limit) return { x, y }
    // Keep the arc inside the viewport without flattening it onto an edge.
    const direct = at(a, b, t)
    const excess = Math.max(0, 20 - x, x - w + 20, 20 - y, y - h + 20)
    return at({ x, y }, direct, excess / (excess + 18))
  })
}

function tracks(previous: Frame, next: Frame, interrupted?: Snapshot) {
  const before = new Map(previous.nodes.map((p) => [p.id, p]))
  const paths = new Map<string, Position[]>(),
    appearances = new Map<string, { size: number; opacity: number }[]>()
  const lead = next.nodes[0]!
  const start = (p: AtlasNode): Pose => interrupted?.(p.id) ?? p
  const oldLead = start(previous.nodes[0]!)
  const bulk = next.nodes.length - previous.nodes.length > 8
  let moved = false
  for (const p of next.nodes) {
    const old = before.get(p.id)
    if (!old) continue
    const a = start(old)
    if (Math.abs(a.size - p.size) > 0.5 || (a.opacity ?? 1) < 1) appearances.set(p.id, appearance(p, a))
    if (Math.hypot(a.x - p.x, a.y - p.y) > 0.1) moved = true
    paths.set(
      p.id,
      !p.index || (previous.fan && next.fan)
        ? travel((t) => at(a, p, t))
        : arc(a, p, oldLead, lead, next.w, next.h),
    )
  }
  // A single arrival comes out of its direct parent. Large batches only
  // travel the last part of their route, so the centre stays legible.
  for (const p of next.nodes) {
    if (before.has(p.id)) continue
    appearances.set(p.id, appearance(p))
    const parent = paths.get(parentOf(p) ?? '')
    const delay = bulk ? (p.index % 7) * 0.028 : 0
    paths.set(
      p.id,
      travel((t, i) => {
        const source = parent?.[i] ?? p
        const k = clamp((t - delay) / (1 - delay), 0, 1)
        return at(source, p, 1 - (bulk ? 0.14 : 0.88) * (1 - k) ** 2)
      }),
    )
  }
  return { paths, before, moved, appearances }
}

function drawTracks(
  layer: SVGGElement,
  next: Frame,
  { paths, before, moved }: ReturnType<typeof tracks>,
  play: Play,
) {
  // Batch paths by colour and phase, including at 150 members. On reparenting
  // retract the old edge before revealing the new one. Never tween parent IDs.
  const groups = new Map<string, { tone: string; phase: Phase; bright: boolean; silk: boolean; lines: string[] }>()
  const dense = next.nodes.length > 40
  const reachAt = (phase: Phase, t: number) => {
    if (phase === 'out') return clamp(1 - t * 3, 0, 1)
    const start = dense ? 0.55 : 0.38
    return phase === 'in' ? clamp((t - start) / (landing - start), 0, 1) : 1
  }
  let silkCount = 0
  function stroke(p: AtlasNode, parent: string | undefined, phase: Phase) {
    const source = paths.get(parent ?? ''),
      dest = paths.get(p.id)
    if (!source || !dest) return
    const tone = next.badges.get(p.id)!.tone
    const bright = p.id === next.selected || (p.member.status === 'running' && (!dense || p.index < 8))
    const silk = bright && phase === 'keep' && silkCount++ < 4
    const key = [phase, tone, bright, silk].join('/')
    if (!groups.has(key)) groups.set(key, { tone, phase, bright, silk, lines: poses(() => '') })
    const { lines } = groups.get(key)!
    for (let i = 0; i <= steps; i++) {
      const t = i / steps
      const reach = reachAt(phase, t)
      const a = source[i]!,
        b = at(a, dest[i]!, reach),
        m = at(a, b, 0.5)
      const bend = next.fan ? 0.045 : parent === next.nodes[0]!.id ? 0.11 : 0.045
      lines[i] +=
        'M' + xy(a) + 'Q' + xy({ x: m.x - (b.y - a.y) * bend, y: m.y + (b.x - a.x) * bend }) + ' ' + xy(b)
    }
  }
  for (const p of next.nodes.slice(1)) {
    const old = before.get(p.id)
    if (!moved && old) continue
    const changed = old && parentOf(old) !== parentOf(p)
    if (changed) stroke(p, parentOf(old), 'out')
    stroke(p, parentOf(p), changed ? 'in' : old ? 'keep' : 'new')
  }
  for (const { tone, bright, phase, silk, lines } of groups.values()) {
    const el = layer.ownerDocument.createElementNS('http://www.w3.org/2000/svg', 'path')
    el.setAttribute('data-lm-tone', tone)
    el.setAttribute('data-phase', phase)
    el.setAttribute('stroke-width', bright ? '1.9' : '1')
    el.setAttribute('opacity', bright ? '.8' : '.34')
    layer.append(el)
    const frames = lines.map((line, i) => {
      const t = i / steps
      const visibility = phase === 'new' ? Math.min(1, t * 2) : reachAt(phase, t)
      return { d: 'path("' + line + '")', opacity: visibility * (bright ? 0.8 : dense ? 0.18 : 0.34) }
    })
    if (silk) {
      const sheen = el.cloneNode() as SVGPathElement
      sheen.style.stroke = 'url(#' + next.gradient + ')'
      layer.insertBefore(sheen, el)
      play(
        sheen,
        frames.map(({ d }, i) => ({ d, opacity: 0.42, strokeWidth: 4 + 8 * ((2 * i) / steps - 1) ** 2 })),
      )
      el.style.stroke = 'white'
      el.setAttribute('stroke-width', '1')
    }
    play(el, frames)
  }
}

function transition(host: HTMLDivElement, previous: Frame, next: Frame, interrupted?: Snapshot) {
  const layer = host.querySelector<SVGGElement>('.handoff g')!
  const projection = host.querySelector<HTMLDivElement>('.projection')!
  const trajectories = tracks(previous, next, interrupted)
  const { paths, before, moved, appearances } = trajectories
  const animations: Animation[] = []
  const timing: KeyframeAnimationOptions = {
    duration: moved ? 580 : 380,
    easing: 'cubic-bezier(.32,.08,.26,1)',
    fill: 'both',
  }
  const play: Play = (el, frames) => {
    const a = el.animate(frames, { ...timing, id: 'atlas-shift' })
    animations.push(a)
    return a
  }
  host.dataset.shifting = moved ? 'layout' : 'members'
  const clock = play(layer, [{ opacity: 1 }, { opacity: 1, offset: landing }, { opacity: 0 }])
  const reveal = [{ opacity: 0 }, { opacity: 0, offset: landing }, { opacity: 1 }]
  if (moved) play(projection, reveal)
  else
    for (const el of projection.querySelectorAll<SVGElement>('[data-link],[data-thread]')) {
      if (!before.has(el.dataset.link ?? el.dataset.thread ?? '')) {
        play(el, [
          { opacity: 0 },
          { opacity: 0, offset: landing },
          { opacity: Number(el.getAttribute('opacity') ?? 1) },
        ])
      }
    }
  drawTracks(layer, next, trajectories, play)
  const elements = host.querySelectorAll('[data-node]')
  for (const p of next.nodes) {
    const old = before.get(p.id),
      el = elements[p.index]!
    const path = paths.get(p.id)!
    if (!old || path[0]!.x !== p.x || path[0]!.y !== p.y) {
      play(
        el,
        path.map((pos) => ({ transform: 'translate(' + pos.x + 'px,' + pos.y + 'px)' })),
      )
    }
    const look = appearances.get(p.id)
    if (look)
      play(
        el.querySelector('.target')!,
        look.map(({ opacity, size }) => ({ opacity, scale: size / p.size })),
      )
    const label = el.querySelector('.caption')
    if (label && (moved || !old)) play(label, [{ opacity: 0 }, { opacity: 0, offset: 0.83 }, { opacity: 1 }])
  }
  const remaining = new Set(next.nodes.map((n) => n.id))
  const gone = layer.ownerDocument.createElementNS('http://www.w3.org/2000/svg', 'g')
  for (const old of previous.nodes) {
    if (remaining.has(old.id)) continue
    const pos: Pose = interrupted?.(old.id) ?? old
    if (pos.opacity === 0) continue
    const bead = layer.ownerDocument.createElementNS('http://www.w3.org/2000/svg', 'circle')
    bead.setAttribute('cx', String(pos.x))
    bead.setAttribute('cy', String(pos.y))
    bead.setAttribute('r', String(Math.min(pos.size / 2, 9)))
    bead.setAttribute('opacity', String(pos.opacity ?? 1))
    bead.setAttribute('data-lm-tone', previous.badges.get(old.id)!.tone)
    gone.append(bead)
  }
  if (gone.childElementCount) {
    layer.append(gone)
    const origin = paths.get(next.nodes[0]!.id)![0]!
    gone.style.transformOrigin = origin.x + 'px ' + origin.y + 'px'
    play(gone, [
      { opacity: 0.72, scale: 1 },
      { opacity: 0, scale: 0.88, offset: 0.43 },
      { opacity: 0, scale: 0.88 },
    ])
  }
  return {
    clock,
    snapshot(): Snapshot {
      const t = clock.effect?.getComputedTiming().progress ?? 1
      const current = new Map(next.nodes.map((p) => [p.id, p]))
      return (id) => {
        if (!paths.has(id)) return null
        const look = appearances.get(id)
        const pos = sample(paths.get(id)!, t)
        if (!look) return { ...pos, size: current.get(id)!.size, opacity: 1 }
        const atStep = clamp(t, 0, 1) * steps,
          i = Math.min(steps - 1, Math.floor(atStep))
        return {
          ...pos,
          size: mix(look[i]!.size, look[i + 1]!.size, atStep - i),
          opacity: mix(look[i]!.opacity, look[i + 1]!.opacity, atStep - i),
        }
      }
    },
    cancel() {
      clock.onfinish = null
      for (const a of animations) a.cancel()
      delete host.dataset.shifting
      layer.replaceChildren()
    },
  }
}

export function useAtlasMotion(stage: RefObject<HTMLDivElement | null>, frame: Frame) {
  const last = useRef<Frame | null>(null),
    active = useRef<ReturnType<typeof transition> | null>(null)
  const stop = () => {
    active.current?.cancel()
    active.current = null
  }
  useLayoutEffect(() => stop, [])
  useLayoutEffect(() => {
    const host = stage.current,
      previous = last.current
    last.current = frame
    if (!host) return
    if (!previous?.w || !frame.w || !frame.h || !frame.playing || frame.dragging || !host.animate) {
      stop()
      delete host.dataset.camera
      return
    }
    const resize = previous.w !== frame.w || previous.h !== frame.h
    // Switching between the full view and the sidebar can change the whole
    // level of detail. Small divider drags still follow the pointer directly.
    const reshape =
      Math.abs(previous.w - frame.w) > previous.w * 0.2 || Math.abs(previous.h - frame.h) > previous.h * 0.2
    const structure =
      reshape ||
      previous.fan !== frame.fan ||
      previous.nodes.length !== frame.nodes.length ||
      frame.nodes.some((n, i) => previous.nodes[i]!.id !== n.id || parentOf(previous.nodes[i]!) !== parentOf(n))
    const camera = (['x', 'y', 'scale'] as const).some((k) => previous.camera[k] !== frame.camera[k])
    if (!structure && !(active.current && camera && frame.camera.scale === previous.camera.scale)) {
      if (camera || resize) stop()
      if (resize) delete host.dataset.camera
      else if (camera) host.dataset.camera = ''
      return
    }
    let interrupted = active.current?.snapshot()
    if (!interrupted && host.hasAttribute('data-camera') && !resize) {
      // One transform read when a layout change interrupts a zoom. Every
      // node can be recovered from this same projection without DOM polling.
      const projection = host.querySelector<HTMLDivElement>('.projection')!
      if (
        projection.getAnimations().some((a) => 'transitionProperty' in a && a.transitionProperty === 'transform')
      ) {
        const matrix = new DOMMatrix(getComputedStyle(projection).transform)
        const { x, y, scale } = previous.camera
        const cx = previous.w / 2,
          cy = previous.h / 2
        const positions = new Map(
          previous.nodes.map((p) => [
            p.id,
            {
              x: cx + matrix.e + ((p.x - cx - x) * matrix.a) / scale,
              y: cy + matrix.f + ((p.y - cy - y) * matrix.d) / scale,
              size: p.size,
              opacity: 1,
            },
          ]),
        )
        interrupted = (id) => positions.get(id)
      }
    }
    delete host.dataset.camera
    stop()
    const job = transition(host, previous, frame, interrupted)
    active.current = job
    job.clock.onfinish = () => {
      if (active.current === job) stop()
    }
  })
}
