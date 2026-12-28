import type { ThinkingMode } from '../core/config.ts'

export type ThinkingArt = Exclude<ThinkingMode, 'host'>
type Context = CanvasRenderingContext2D
// Shared optical artwork for the conversation, settings swatches and enlarged study.
const { sin, cos, PI } = Math
const turn = PI * 2

function gradient(brush: CanvasGradient, stops: [number, string][]) {
  for (const [offset, color] of stops) brush.addColorStop(offset, color)
  return brush
}

function flare(ctx: Context, x: number, y: number, radius: number, color: string) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, radius)
  g.addColorStop(0, color)
  g.addColorStop(1, color.slice(0, 7) + '00')
  ctx.fillStyle = g
  ctx.fillRect(x - radius, y - radius, 2 * radius, 2 * radius)
}

// The two spans meet at the outer bends, so the returning span passes behind the crossing.
function current(ctx: Context, t: number) {
  const sway = sin(t * 1.9)
  const position = (a: number): [number, number] => {
    const x = 76 * sin(a) + 10 * sway * cos(a) ** 2
    const y = -32 * sin(2 * a) * (1 - 0.13 * cos(2 * a) + 0.12 * sin(a) * sway) + 5 * sin(a) * cos(t * 1.6)
    return [x, y]
  }
  const point = (a: number) => {
    const [x, y] = position(a)
    const [x1, y1] = position(a + 0.002)
    const nx = y1 - y,
      ny = x - x1
    const twist = sin(3 * a - t * 2.5)
    const r = (11.5 + 3.6 * twist + 1.8 * cos(a * 2)) / Math.hypot(nx, ny)
    return { a, x, y, dx: r * nx, dy: r * ny }
  }
  const shine = t * 2.35
  const [px, py] = position(shine)
  flare(ctx, -54, 6, 46, '#ff664234')
  flare(ctx, 54, -6, 46, '#428aff3f')
  flare(ctx, px * 0.86, py, 32, '#a785ff51')
  const palette = gradient(ctx.createLinearGradient(-92, 0, 92, 0), [
    [0, '#ff984e'],
    [0.16, '#ff533d'],
    [0.31, '#ff6d91'],
    [0.49 + 0.12 * sway, '#9959f6'],
    [0.69, '#304bfa'],
    [0.86, '#088cff'],
    [1, '#29dfef'],
  ])
  const segments = ctx.canvas.width < 100 ? 32 : 96
  for (const start of [PI / 2, -PI / 2]) {
    const back = start > 0
    const overlap = back ? 0.012 : 0
    const profile = Array.from({ length: segments + 1 }, (_, i) => point(start - overlap + ((PI + 2 * overlap) * i) / segments))
    const edge = ({ x, y, dx, dy }: ReturnType<typeof point>, v: number) => ctx.lineTo(x + v * dx, y + v * dy)
    const section = (from: number, to: number, color: string | CanvasGradient) => {
      ctx.beginPath()
      for (let i = 0; i <= segments; i++) edge(profile[i]!, from)
      for (let i = segments; i >= 0; i--) edge(profile[i]!, to)
      ctx.closePath()
      ctx.fillStyle = color
      ctx.fill()
    }
    ctx.save()
    section(-1, 1, palette)
    ctx.clip()
    if (back) flare(ctx, 0, 0, 46, '#3a1671bd')
    for (let k = 0; k < 12; k++) {
      section(-1, -1 + (k + 1) * 0.075, '#4d1c920e')
      section(1, 1 - (k + 1) * 0.084, '#ffffff14')
    }
    section(-0.98, -0.89, '#ffffff99')
    section(0.78, 0.92, '#ffffff88')
    // A narrow reflection changes sides on each fold.
    const seam = (a: number) => 0.64 * sin(3 * a - shine * 0.65)
    ctx.beginPath()
    for (let i = 0; i <= segments; i++) {
      const { a } = profile[i]!
      edge(profile[i]!, seam(a))
    }
    for (let i = segments; i >= 0; i--) {
      const { a } = profile[i]!
      edge(profile[i]!, seam(a) + 0.42 * cos(a * 2 - t) ** 2)
    }
    ctx.fillStyle = '#ffffff48'
    ctx.fill()
    if (back === (cos(shine) < 0) || Math.abs(cos(shine)) < 0.5) {
      flare(ctx, px, py, 24, '#ffffffde')
      ctx.beginPath()
      for (let j = 0; j <= 14; j++) ctx.lineTo(...position(shine - 0.34 + j * 0.025))
      ctx.strokeStyle = gradient(ctx.createLinearGradient(...position(shine - 0.34), px, py), [
        [0, '#ffffff00'],
        [1, '#ffffffdf'],
      ])
      ctx.lineWidth = 2.7
      ctx.lineCap = 'round'
      ctx.stroke()
      flare(ctx, px, py, 7, '#fffffffa')
    }
    ctx.restore()
  }
}

function pearl(ctx: Context, t: number) {
  const blur = ctx.canvas.width < 100 ? 'none' : 'blur(3px)'
  const phase = t * 1.85
  const breath = sin(phase)
  const radius = 62 + 2.4 * breath
  flare(ctx, -19, 13, 81, '#36acff66')
  flare(ctx, 23, -15, 76, '#ff728e59')
  ctx.save()
  ctx.beginPath()
  for (let i = 0; i <= 160; i++) {
    const a = (turn * i) / 160
    const r = radius + 3.8 * sin(a * 3 - phase) + 2.6 * sin(a * 2 + phase * 1.4)
    ctx.lineTo(r * cos(a), r * sin(a))
  }
  ctx.closePath()
  ctx.clip()
  ctx.fillStyle = gradient(ctx.createLinearGradient(-34, 55, 30, -55), [
    [0, '#61eeff'],
    [0.15, '#108cf9'],
    [0.38, '#293aed'],
    [0.54, '#8c55f2'],
    [0.8, '#ff5d88'],
    [1, '#ffb468'],
  ])
  ctx.fillRect(-80, -80, 160, 160)
  // Each glass fold has its own curvature and sweep. Keep the silhouette independent.
  const fold = (angle: number, y: number, bend: number, base: string, mid: string, rim: string) => {
    ctx.save()
    ctx.rotate(angle)
    ctx.translate(0, y)
    ctx.filter = blur
    ctx.beginPath()
    ctx.moveTo(-91, -36)
    ctx.bezierCurveTo(-22, -bend, 16, bend, 91, -27)
    ctx.lineTo(91, 100)
    ctx.lineTo(-91, 100)
    ctx.closePath()
    ctx.fillStyle = gradient(ctx.createLinearGradient(0, -34, 0, 64), [
      [0, rim],
      [0.34, mid],
      [0.8, base],
      [1, base.slice(0, 7) + '00'],
    ])
    ctx.fill()
    ctx.filter = 'none'
    ctx.strokeStyle = gradient(ctx.createLinearGradient(-65, 0, 65, 0), [
      [0, '#ffffff00'],
      [0.45, '#ffffff92'],
      [1, '#ffffff00'],
    ])
    ctx.lineWidth = 1.1
    ctx.stroke()
    ctx.restore()
  }
  fold(3.5 + 0.44 * cos(phase), -5 + 17 * breath, 58 * cos(phase * 0.85), '#ff713700', '#ff4079d0', '#ffdaff94')
  fold(-0.46 + 0.36 * breath, 4 + 14 * cos(phase), 55 * sin(phase + 0.7), '#004de870', '#2821e7bd', '#95eaffc2')
  fold(-1.23 + 0.29 * cos(phase), 13 + 12 * breath, 60 * cos(phase), '#16beff00', '#7c5cff99', '#ffcede8c')
  fold(0.33 + 0.57 * breath, 25 + 7 * cos(phase), 43 * cos(phase * 1.24), '#00fdff00', '#00e6ff98', '#dafbff95')
  flare(ctx, 30 * cos(phase), -18 * sin(phase), 32, '#fff3f9c5')
  flare(ctx, -34 + 10 * sin(phase), 18, 35, '#13edffad')
  flare(ctx, 23, -27 + 10 * cos(phase), 32, '#ff6384ac')
  ctx.rotate(0.54 * sin(phase))
  ctx.beginPath()
  ctx.moveTo(-53, 3)
  ctx.bezierCurveTo(-45, -54, -3, -58, 26, -46)
  ctx.bezierCurveTo(-22, -48, -36, -18, -53, 3)
  ctx.filter = blur
  ctx.fillStyle = gradient(ctx.createLinearGradient(-47, -8, 21, -51), [
    [0, '#ffffff00'],
    [0.46, '#ffffff94'],
    [1, '#ffffff00'],
  ])
  ctx.fill()
  ctx.filter = 'none'
  ctx.fillStyle = gradient(ctx.createRadialGradient(0, 0, 30, 0, 0, 67), [
    [0, '#ffeaff00'],
    [0.56, '#2630a413'],
    [0.82, '#f3faff51'],
    [1, '#ffffffdd'],
  ])
  ctx.fillRect(-80, -80, 160, 160)
  ctx.restore()
}

export function drawThinking(ctx: Context, variant: ThinkingArt, time: number) {
  const size = ctx.canvas.width
  ctx.setTransform(size / 200, 0, 0, size / 200, size / 2, size / 2)
  ctx.clearRect(-100, -100, 200, 200)
  if (variant === 'pearl') pearl(ctx, time)
  else current(ctx, time)
}
