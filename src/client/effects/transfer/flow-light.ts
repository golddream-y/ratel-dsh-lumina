import { smooth } from '../liquid-geometry.ts'
import type { Point } from './types.ts'

/** Local x follows the chord. Local y is perpendicular to it, in CSS pixels. */
export function flowRoute(from: Point, to: Point) {
  const dx = to.x - from.x, dy = to.y - from.y
  const length = Math.hypot(dx, dy)
  const x = length ? dx / length : 1, y = length ? dy / length : 0
  // Bound the initial tangent in both axes. A level send gets at most 4px
  // of lift and a vertical send stays vertical, including as dx crosses zero.
  const limit = Math.min(40, Math.max(4, Math.abs(dy) * .22))
  const bend = Math.max(-limit, Math.min(limit, -dx * .14))
  const height = (u: number) => 4 * bend * u * (1 - u)
  const slope = (u: number) => 4 * bend * (1 - 2 * u)
  return { length, rise: Math.abs(dy), height, slope, transform: `matrix(${x} ${y} ${-y} ${x} ${from.x} ${from.y})` }
}

const NS = 'http://www.w3.org/2000/svg'
let serial = 0

function append<K extends keyof SVGElementTagNameMap>(parent: Element, tag: K, attrs: Record<string, string> = {}) {
  const el = document.createElementNS(NS, tag)
  for (const [key, value] of Object.entries(attrs)) el.setAttribute(key, value)
  parent.append(el)
  return el
}

type Stop = [number, string, number]
const ice = 'var(--lumina-hi)', blue = 'var(--lf-blue)', warm = 'var(--lf-warm)'
const iris = 'var(--lf-iris)'

// Overlapping strokes approximate a continuous falloff across the light path.
// Width in CSS pixels and incremental opacity, from the faintest edge inward.
const falloff = [
  [32, .022], [24, .035], [18, .053], [13, .081],
  [9, .123], [6, .19], [4, .26], [2.5, .36],
] as const

/** Restrict the arc to the visible span. A small deflection between the tips
 * trails the moving peak. It is zero at either tip and at the peak itself. */
function trace(route: ReturnType<typeof flowRoute>, tail: number, head: number, peak: number) {
  const span = head - tail
  const start = route.length * tail, end = route.length * head
  const length = end - start
  const lag = Math.min(10, length * .038, route.rise * .08)
  const first = route.height(tail), last = route.height(head)
  const c1 = first + (route.slope(tail) * span + 8 * lag * peak) / 3
  const c2 = last - (route.slope(head) * span + 8 * lag * (1 - peak)) / 3
  const d = `M${start} ${first}C${start + length / 3} ${c1} ${end - length / 3} ${c2} ${end} ${last}`
  const u = tail + span * peak
  const tangent = route.slope(u) * span - 8 * lag * peak * (1 - peak)
  const angle = Math.atan2(tangent, length) * 180 / Math.PI
  const pose = `translate(${route.length * u} ${route.height(u)}) rotate(${angle})`
  return { d, pose, start, end, length }
}

export function flowLight(ink: HTMLElement) {
  const id = 'lumina-light-' + ++serial
  const svg = append(ink, 'svg', { class: 'lumina-transfer-flow', fill: 'none', 'aria-hidden': 'true' })
  const defs = append(svg, 'defs')
  function paint(name: string, stops: Stop[], radial = false) {
    const key = id + '-' + name
    const node = radial ? append(defs, 'radialGradient', { id: key })
      : append(defs, 'linearGradient', { id: key, gradientUnits: 'userSpaceOnUse' })
    for (const [pos, color, opacity] of stops) {
      append(node, 'stop', { offset: String(pos), 'stop-color': color, 'stop-opacity': String(opacity) })
    }
    return { node, url: 'url(#' + key + ')' }
  }
  const aura = paint('aura', [
    [0, blue, 0], [.25, blue, .16], [.55, blue, .67], [.74, blue, .91],
    [.9, iris, .62], [1, warm, 0],
  ])
  const core = paint('core', [[0, ice, 0], [.48, ice, .19], [.8, ice, .78], [.94, ice, 1], [1, ice, 0]])
  const bloom = paint('bloom', [
    [0, ice, 1], [.1, ice, .96], [.25, warm, .54], [.45, warm, .24],
    [.72, warm, .065], [1, warm, 0],
  ], true)
  const body = append(svg, 'g', { 'data-flow-part': 'light' })
  const halo = falloff.map(([width, opacity]) => ({
    width,
    path: append(body, 'path', { stroke: aura.url, 'stroke-opacity': String(opacity) }),
  }))
  const glow = append(body, 'ellipse', { fill: bloom.url })
  const filament = append(body, 'path', { stroke: core.url })
  const landing = append(svg, 'ellipse', { fill: bloom.url })
  function lens(node: SVGEllipseElement, radius: number, spread: number, transform: string) {
    node.setAttribute('rx', String(radius))
    node.setAttribute('ry', String(spread))
    node.setAttribute('transform', transform)
  }
  return {
    draw(from: Point, to: Point, head: number, tail: number, time: number) {
      const route = flowRoute(from, to)
      const fade = smooth(time / 100) * (1 - smooth((time - 375) / 144))
      const strength = .88 - .19 * smooth((route.length - 120) / 360)
      const visible = route.length * (head - tail) > .5
      // First-send handoff places the origin before the first visible segment.
      body.setAttribute('transform', route.transform)
      body.setAttribute('opacity', visible ? String(strength * fade) : '0')
      if (visible) {
        const peak = .69 + .24 * smooth((time - 80) / 318)
        const arc = trace(route, tail, head, peak)
        const scale = Math.min(1, arc.length / 46) * (1 - .32 * smooth((time - 315) / 145))
        for (const { path, width } of halo) {
          path.setAttribute('d', arc.d)
          path.setAttribute('stroke-width', String(width * scale))
        }
        filament.setAttribute('d', arc.d)
        filament.setAttribute('stroke-width', String(1.6 * scale))
        // Let only diffuse colour lead the moving peak.
        aura.node.setAttribute('x1', String(arc.start))
        aura.node.setAttribute('x2', String(arc.end))
        core.node.setAttribute('x1', String(arc.start))
        core.node.setAttribute('x2', String(arc.start + arc.length * (peak + .06)))
        lens(glow, Math.min(45, arc.length * .28), Math.min(16 * scale, arc.length * .14), arc.pose)
      }
      const contact = .45 * smooth((time - 365) / 48) * (1 - smooth((time - 413) / 117))
      landing.setAttribute('opacity', String(contact))
      if (contact) lens(landing, 10 + 16 * smooth((time - 365) / 165), 6, `translate(${to.x} ${to.y})`)
    },
    dispose() { svg.remove() },
  }
}
