import type { AtlasPoint, Position } from './layout.ts'
import type { MemberBadges } from '../MemberBadge.tsx'

export type AtlasLink = ReturnType<typeof connection> & {
  id: string
  index: number
  tone: NonNullable<ReturnType<MemberBadges['get']>>['tone']
}

// All distances are in a frame from the parent (0, 0) to the member (length, 0).
// Use identity, not the order of updates, to keep the same fold on every visit.
function profile(id: string) {
  let seed = 2166136261
  for (const c of id) seed = Math.imul(seed ^ c.charCodeAt(0), 16777619)
  const cut = (seed >>> 4) & 3
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const side = rand() < 0.5 ? -1 : 1
  // A rising S, a shallow wave, a long arch and a return fold. Vary the
  // silhouette as well as the crease so adjacent strands aren't mirror copies.
  const [arch, sweep, waist, turns] = (
    [
      [0.043, 0.115, 0.54, 1.14],
      [0.028, -0.075, 0.32, 1.56],
      [-0.104, -0.014, 0.69, 0.8],
      [-0.052, -0.117, 0.44, 1.03],
    ] as const
  )[cut]!
  return {
    bow: side * arch * (0.86 + rand() * 0.29),
    sweep: side * sweep * (0.8 + rand() * 0.35),
    width: 0.83 + rand() * 0.4,
    waist: waist + (rand() - 0.5) * 0.15,
    turn: turns + (rand() - 0.5) * 0.3,
    phase: rand() * Math.PI * 2,
    period: 4.8 + rand() * 2.65,
    travel: 2.05 + rand() * 1.38,
  }
}

const round = (n: number) => Math.round(n * 100) / 100
export function connection(from: Position & { index: number }, to: Position & { id: string }) {
  const dx = to.x - from.x,
    dy = to.y - from.y
  const length = Math.hypot(dx, dy)
  const angle = Math.atan2(dy, dx)
  const shape = profile(to.id)
  // Keep quiet neighbours nearly parallel so each line can still be followed.
  const bend = length * (from.index ? 0.045 : 0.12 + Math.sin(angle * 2) * 0.035)
  const thread =
    'M0 0C' + [length * 0.32, bend, length * 0.69, bend * (0.4 + shape.sweep), length, 0].map(round).join(' ')
  return {
    length,
    shape,
    thread,
    transform: 'translate(' + from.x + ' ' + from.y + ') rotate(' + (angle * 180) / Math.PI + ')',
  }
}

// Move the bow a little when another member would look like a stop along
// the route. Compare only the few broad strands, never per animation frame.
export function routeSilk(link: AtlasLink, points: readonly AtlasPoint[], width: number) {
  const { length, shape, index } = link
  const to = points[index]!
  const from = points.find((p) => p.id === to.member.parentId)!
  const cos = (to.x - from.x) / length,
    sin = (to.y - from.y) / length
  const obstacles: { gap: number; taper: number; margin: number }[] = []
  for (const p of points) {
    if (p === to || p === from) continue
    const x = p.x - from.x,
      y = p.y - from.y,
      t = (x * cos + y * sin) / length
    if (t <= 0 || t >= 1) continue
    const taper = Math.sin(t * Math.PI)
    const gap = y * cos - x * sin - length * taper * (shape.bow + shape.sweep * Math.cos(Math.PI * t))
    const margin = Math.min(10, p.space * 0.32) + width * 1.75 * taper
    if (Math.abs(gap) < margin + length * 0.085) obstacles.push({ gap, taper, margin })
  }
  const score = (shift: number) =>
    obstacles.reduce(
      (loss, { gap, taper, margin }) => {
        const intrusion = Math.max(0, margin - Math.abs(gap - length * shift * taper))
        return loss + intrusion * intrusion
      },
      0.04 * (shift * length) ** 2,
    )
  const change = [0.035, -0.035, 0.06, -0.06, 0.085, -0.085].reduce(
    (best, s) => (Math.abs(shape.bow + s) <= 0.145 && score(s) < score(best) ? s : best),
    0,
  )
  return change ? { ...link, shape: { ...shape, bow: shape.bow + change } } : link
}

// Equal x intervals and shared tangents keep folds smooth. Every keyframe has
// the same cubic segments so the browser can interpolate d without a JS loop.
function edge(ys: number[], length: number, reverse = false) {
  const y = reverse ? ys.slice().reverse() : ys
  const n = y.length - 1
  const x = (i: number) => round(length * (reverse ? 1 - i / n : i / n))
  const slope = (i: number) => (y[Math.min(i + 1, n)]! - y[Math.max(0, i - 1)]!) / (i === 0 || i === n ? 3 : 6)
  let d = reverse ? '' : 'M0 0'
  for (let i = 0; i < n; i++) {
    d +=
      'C' +
      [
        x(i + 1 / 3),
        round(y[i]! + slope(i)),
        x(i + 2 / 3),
        round(y[i + 1]! - slope(i + 1)),
        x(i + 1),
        round(y[i + 1]!),
      ].join(' ')
  }
  return reverse ? d + 'Z' : d
}

export function silkFrame({ length, shape: s }: ReturnType<typeof connection>, width: number, step: number) {
  const center = [],
    upper = [],
    lower = [],
    fold = [],
    curl = [],
    ridge = []
  const phase = s.phase + (step * Math.PI) / 2
  for (let i = 0; i <= 10; i++) {
    const t = i / 10,
      u = t * Math.PI,
      taper = Math.sin(u)
    const wave = Math.sin(phase - 1.55 * u)
    const y = taper * (length * (s.bow + s.sweep * Math.cos(u)) + width * 1.08 * wave)
    // Turn the front and rear lips around the centreline. The moving crease
    // pinches the surface, while a second translucent edge slips behind it.
    const angle = (t - s.waist) * Math.PI * s.turn + 0.74 * Math.sin(phase - u)
    const roll = Math.sin(angle)
    const radius = width * s.width * Math.pow(taper, 0.65)
    const half = radius * (0.4 + 0.83 * roll * roll)
    const mid = y + radius * 0.25 * Math.cos(angle)
    center.push(y)
    upper.push(mid - half)
    lower.push(mid + half)
    fold.push(mid + half * roll * 0.93)
    curl.push(y - radius * Math.sin(angle + 0.82) * 1.28)
    ridge.push(mid + half * (0.63 * roll + 0.23 * Math.cos(angle)))
  }
  const surface = (a: number[], b: number[]) => edge(a, length) + edge(b, length, true)
  return {
    axis: edge(center, length),
    body: surface(upper, lower),
    veil: surface(curl, upper),
    back: surface(fold, lower),
    reflection: surface(ridge, fold),
    rim: edge(curl, length),
    crease: edge(fold, length),
  }
}
