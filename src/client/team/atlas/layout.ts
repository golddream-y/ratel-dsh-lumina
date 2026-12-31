import type { TeamMember } from '../model.ts'

export interface Position {
  x: number
  y: number
}
export interface Camera extends Position {
  scale: number
}
interface LabelBox extends Position {
  w: number
  h: number
}
export type AtlasLayout = ReturnType<typeof layout>
export type AtlasPoint = AtlasLayout['points'][number]
export type AtlasNode = ReturnType<typeof placeNodes>[number]

// All geometry is derived from identities, parentage and the viewport. Activity
// can affect labels, never a member's place in the constellation.
export const clamp = (x: number, min: number, max: number) => Math.max(min, Math.min(max, x))
const turn = Math.PI * 2
const golden = Math.PI * (3 - Math.sqrt(5))

// Add points in the open spaces of the disc. A prefix has exactly the same
// positions after a new child arrives. No force simulation or frame loop.
// Start with a balanced silhouette, then fill gaps without moving these anchors.
const disc: Position[] = (
  [
    [0.67, -0.41],
    [-0.62, -0.5],
    [0.04, -0.81],
    [0.84, 0.05],
    [-0.55, 0.64],
    [-0.02, 0.84],
    [-0.79, 0.04],
    [0.56, 0.61],
  ] as const
).map(([x, y]) => ({ x, y }))
function slot(index: number) {
  while (disc.length <= index) {
    const i = disc.length
    let best = disc[0]!,
      score = -1
    for (let j = 0; j < 72; j++) {
      const a = golden * i - 0.73 + j * 1.097
      const r = 0.38 + 0.61 * ((j * 0.618034 + i * 0.237 + 0.85) % 1)
      const x = r * Math.cos(a),
        y = r * Math.sin(a)
      let space = Math.min(0.49, r - 0.25, 1.21 - r)
      for (const p of disc) space = Math.min(space, Math.hypot((x - p.x) * 1.25, y - p.y))
      const value = space * (1 - 0.002 * j)
      if (value > score) {
        score = value
        best = { x, y }
      }
    }
    disc.push(best)
  }
  return disc[index]!
}

function sectors(children: Map<string, TeamMember[]>, root: string) {
  const result = new Map<string, Position>()
  // Reserve a continuous sector for each subtree. Its leaf count determines
  // arc length, while the remaining depth determines the radial spacing.
  const metrics = new Map<string, { leaves: number; depth: number }>()
  function measure(id: string) {
    const family = children.get(id) ?? []
    let leaves = 0,
      depth = 0
    for (const child of family) {
      const sub = measure(child.id)
      leaves += sub.leaves
      depth = Math.max(depth, sub.depth)
    }
    const metric = { leaves: leaves || 1, depth: depth + 1 }
    metrics.set(id, metric)
    return metric
  }
  const { leaves, depth } = measure(root)
  const stagger = clamp((leaves - 32) / 120, 0, 0.11)
  const outer = 0.98 - stagger / 2
  // With a single long chain, use angular space too. A fixed radius table
  // leaves every generation beyond the last ring on the same pixel.
  const drift = leaves === 1 ? clamp((depth - 4) * 0.12, 0, 0.32) : 0
  function place(id: string, angle: number, spread: number, radius: number) {
    const family = children.get(id)
    if (!family?.length) return
    const total = metrics.get(id)!.leaves
    // Anchor the first spoke near its single-level position. A growing branch
    // should expand on both sides rather than spin the whole team.
    const start =
      id === root ? angle - (spread * metrics.get(family[0]!.id)!.leaves) / total / 2 : angle - spread / 2
    let cursor = start,
      leafIndex = 0
    for (const c of family) {
      const sub = metrics.get(c.id)!
      const width = (spread * sub.leaves) / total
      const a = cursor + width / 2 + (id === root ? 0 : drift)
      const r =
        sub.depth === 1
          ? (id === root ? 0.82 : outer) + (leafIndex++ % 2 ? -0.5 : 0.5) * stagger
          : id === root
            ? Math.max(0.34, outer / sub.depth + 0.08)
            : radius + (outer - radius) / sub.depth
      result.set(c.id, { x: r * Math.cos(a), y: r * Math.sin(a) })
      place(c.id, a, Math.min(width, Math.PI * 0.86), r)
      cursor += width
    }
  }
  place(root, -0.65, turn, 0)
  return result
}

export function layout(members: readonly TeamMember[], w: number, h: number) {
  const lead = members[0]
  const agents = members.slice(1)
  const n = agents.length,
    cx = w / 2,
    cy = h / 2
  // A tall window can still have a very narrow team pane. Limit the vertical
  // reach of the shared SVG and node positions before choosing a layout.
  const reach = Math.min(h, w * 1.12)
  const fan =
    w >= 180 &&
    (n <= 5 || (n <= 8 && reach >= n * 39)) &&
    agents.every((m) => m.parentId === lead?.id)
  const width = Math.min(w - 18, 780),
    height = Math.min(h - 16, Math.max(220, reach), n * clamp(w * 0.21, 44, 82))
  const x0 = cx - width / 2,
    y0 = cy - height / 2
  const rx = Math.max(50, Math.min(cx - clamp(26 + (w - 500) * 0.26, 26, 65), (cy - 28) * 1.65))
  const ry = Math.max(55, Math.min(cy - 27, rx * 1.12))
  const ids = new Set(members.map((m) => m.id))
  const children = new Map<string, TeamMember[]>()
  for (const m of agents) {
    // An unconfirmed parent gets space in the graph, but no visible edge.
    const parent = m.parentId && ids.has(m.parentId) ? m.parentId : lead!.id
    const family = children.get(parent) ?? []
    family.push(m)
    children.set(parent, family)
  }
  const tree = children.size > 1 && lead ? sectors(children, lead.id) : null
  const points = members.map((member, i) => {
    let x = cx,
      y = cy
    if (fan && n) {
      x = x0 + width * (i ? 0.63 : 0.175)
      if (i) y = y0 + (height * (i - 0.5)) / n
    } else if (i) {
      const unit = tree?.get(member.id) ?? slot(i - 1)
      x += rx * unit.x
      y += ry * unit.y
    }
    return { x, y, member, id: member.id, index: i, space: Infinity }
  })
  for (const [i, point] of points.entries()) {
    for (let j = i + 1; j < points.length; j++) {
      const other = points[j]!
      const distance = Math.hypot(point.x - other.x, point.y - other.y)
      point.space = Math.min(point.space, distance)
      other.space = Math.min(other.space, distance)
    }
  }
  return { points, w, h, cx, cy, rx, ry, fan, x0, y0, width, height }
}

// Semantic zoom, independent of hardware quality settings.
export function placeNodes(base: AtlasLayout, camera: Camera, focus?: string, members?: readonly TeamMember[]) {
  const { scale, x, y } = camera
  const { w, h, points, fan } = base
  const density = Math.sqrt((Math.min(w, h * 1.65) * Math.min(h, w)) / (points.length - 1)) * scale
  const hub = Math.min(clamp(Math.min(w, h) * 0.142, 36, 78), (points[0]?.space ?? Infinity) * 1.2)
  const nodes = points.map((p) => {
    const member = members?.[p.index] ?? p.member
    const px = base.cx + (p.x - base.cx) * scale + x
    const py = base.cy + (p.y - base.cy) * scale + y
    const level = fan ? (points.length < 7 ? 0 : 1) : density > 225 ? 1 : density > 134 ? 2 : density > 75 ? 3 : 4
    const active = member.status === 'running' || member.status === 'failed'
    const detailed = focus === p.id
    const icon =
      !p.index ||
      detailed ||
      (level <= 2 && (fan || p.space * scale >= 24)) ||
      (active && level === 3 && p.space * scale > 38)
    const size = !p.index
      ? hub
      : detailed
        ? 35
        : icon
          ? clamp(Math.min(p.space * scale * 0.67, level === 0 ? hub * 0.6 : 35), 20, 44)
          : Math.min(
              p.space * scale * 0.86,
              clamp(Math.min(p.space * scale * 0.55, density * 0.177), 5, 17) + (active ? 4 : 0),
            )
    return { ...p, member, x: px, y: py, size, icon, active, level }
  })
  return nodes
}

export function labels(nodes: AtlasNode[], w: number, h: number, fan: boolean, focus?: string) {
  // On a relay, prefer the free side of the node for its name. A label
  // centred over the outgoing ribbon can hide the delegation entirely.
  const relays = new Map<string, AtlasNode[]>()
  for (const node of nodes) {
    const id = node.member.parentId
    if (!id || id === nodes[0]?.id) continue
    const family = relays.get(id) ?? []
    family.push(node)
    relays.set(id, family)
  }
  const taken = nodes.map((p) => {
    const r = p.size / 2 + (p.index ? 4 : 12)
    return { x: p.x - r, y: p.y - r, w: r * 2, h: r * 2 }
  })
  const overlap = (b: LabelBox) =>
    taken.some((a) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y)
  const priority = (p: AtlasNode) =>
    !p.index ? 0 : p.id === focus ? 1 : p.member.status === 'failed' ? 2 : p.active ? 3 : 4
  const marks = new Map<string, LabelBox>()
  let ordinary = 0
  for (const p of [...nodes].sort((a, b) => priority(a) - priority(b))) {
    const root = !p.index
    if (!root && !fan && p.id !== focus) {
      if (!p.active && p.level >= 3) continue
      if (p.level >= 2 && ordinary >= (w > 540 ? 9 : 4)) continue
    }
    // Reserve a full em for CJK glyphs and a minimum slot for short names like QA.
    let textWidth = 12
    for (const char of p.member.name) {
      textWidth += char.charCodeAt(0) > 255 ? (fan ? 14 : 12) : (fan ? 8.8 : 7.55)
      if (textWidth >= 147) break
    }
    // Keep the lead centred above its title even when its column is narrower
    // than the regular 88px label. Zoomed-out-of-view nodes stay unlabelled.
    const width = root && fan ? clamp((p.x - 3) * 2, 66, 88) : root ? 88 : clamp(textWidth, 42, 147)
    const height = root || (fan && p.level === 0) ? 39 : 22
    const gap = fan ? (w < 300 ? 8 : 12) : 9
    const d = p.size / 2 + (root ? 15 : gap)
    const bottom = [p.x - width / 2, p.y + d],
      top = [p.x - width / 2, p.y - d - height]
    const right = [p.x + d, p.y - height / 2],
      left = [p.x - d - width, p.y - height / 2]
    const options = root
      ? [bottom, top]
      : fan
        ? [right]
        : p.x < w / 2
          ? [left, bottom, top, right]
          : [right, bottom, top, left]
    let fallback: LabelBox | undefined
    for (const [x, y] of options as [number, number][]) {
      const box = { x, y, w: fan && !root ? Math.min(width, w - x - 3) : width, h: height }
      if (box.w < 36 || x < 3 || y < 2 || x + box.w > w - 2 || y + height > h - 2 || overlap(box)) continue
      fallback ??= box
      if (
        relays.get(p.id)?.some((child) => {
          const dx = child.x - p.x,
            dy = child.y - p.y
          const t = clamp(((x + box.w / 2 - p.x) * dx + (y + height / 2 - p.y) * dy) / (dx * dx + dy * dy), 0, 1)
          return (
            Math.abs(p.x + t * dx - x - box.w / 2) < box.w / 2 + 6 &&
            Math.abs(p.y + t * dy - y - height / 2) < height / 2 + 6
          )
        })
      )
        continue
      fallback = box
      break
    }
    if (fallback) {
      marks.set(p.id, fallback)
      taken.push(fallback)
      if (!root) ordinary++
    }
  }
  return marks
}
