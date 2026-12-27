import { RENDER_BUDGETS, SESSION_CLOUD_RESOURCE_BUDGET, type RenderBudget } from '../core/performance.ts'
import { createSessionCloudPainter } from './session-cloud-painter.ts'

const presets = {
  approval: { time: .12, shadow: [207, 45, 0], lit: [255, 172, 0], veil: [255, 246, 166] },
  question: { time: 2.08, shadow: [22, 67, 212], lit: [148, 40, 253], veil: [165, 222, 255] },
  review:   { time: 4.28, shadow: [76, 31, 183], lit: [43, 106, 255], veil: [226, 173, 255] },
  failed:   { time: 6.04, shadow: [189, 5, 78], lit: [255, 56, 36], veil: [255, 173, 122] },
  unread:   { time: 1.96, shadow: [0, 98, 139], lit: [0, 180, 93], veil: [121, 252, 199] },
} as const
const clamp = (n: number) => Math.max(0, Math.min(1, n))
const TAU = Math.PI * 2
const periods = { approval: 2.3, question: 2.65, review: 3.1, failed: 3.8, unread: 4.4 }

export type StatusPhase = keyof typeof presets
export function isStatusPhase(value: string): value is StatusPhase {
  return Object.hasOwn(presets, value)
}

export function statusOffset(id: string, phase: StatusPhase): number {
  let seed = 0
  for (const c of id) seed = (seed * 31 + c.charCodeAt(0)) % 997
  return periods[phase] * seed / 997
}

interface Material {
  phase: StatusPhase
  pixels: Uint8ClampedArray
  n: number
  // One cycle plus a separate static sample. A failed frame does not
  // invalidate the other mode or any other phase.
  frames: (HTMLCanvasElement | null | undefined)[]
}

// Remap the entire radius, including the halo,
// so there is no clipped rim, hard mask or painted-on specular dot.
function radius(phase: StatusPhase, angle: number): number {
  switch (phase) {
    case 'approval': return .92 + .12 * Math.cos(4 * angle) + .012 * Math.cos(8 * angle)
    case 'question': return .926 + .18 * Math.cos(2 * (angle + .57))
    case 'review': return .918 + .164 * Math.cos(2 * (angle - .5)) - .032 * Math.cos(4 * (angle - .5))
    case 'failed': return .9 + .145 * Math.sin(3 * angle) - .018 * Math.cos(6 * angle)
    case 'unread': return .728
  }
}

// Read the GPU once per material and quality, never once per row or tick.
function makeMaterial(phase: StatusPhase, budget: RenderBudget): Material | null {
  const preset = presets[phase]
  const n = budget.cloudResolution
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = n
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  const painter = createSessionCloudPainter(0, budget)
  if (!ctx || !painter.draw(ctx, n / 2, n / 2, n * .57, preset.time, 1)) return null

  const pixels = ctx.getImageData(0, 0, n, n).data
  if (ctx.isContextLost?.()) return null
  return { phase, pixels, n, frames: new Array(budget.cloudSteps / 2 + 1) }
}

// Everything is periodic. Moving the density and light inside the silhouette
// keeps a stationary centre and avoids treating these marks as spinners.
function makeFrame({ phase, pixels, n }: Material, t: number | null): HTMLCanvasElement | null {
  const preset = presets[phase]
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = n
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  const frame = ctx.createImageData(n, n)
  const center = (n - 1) / 2
  const moving = t !== null
  const breath = moving ? Math.sin(t) : 0
  const lean = phase === 'question' ? 1 : phase === 'review' ? -1 : 0
  const tilt = lean * .16 * breath
  const size = 1 + breath * (lean ? .086 : phase === 'approval' ? .065 : .043)
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = i - center, y = j - center - (phase === 'failed' ? .033 * n : 0)
    const angle = Math.atan2(y, x)
    const scale = radius(phase, angle + tilt) * size
    const dx = x / (n * .285 * scale), dy = y / (n * .285 * scale)
    const r = Math.sqrt(dx * dx + dy * dy)
    if (r > 1.65) continue
    let wave = 0, glint = 0
    if (moving) {
      // Gold folds inwards. The two violets travel up opposite diagonals.
      // Coral carries warmth between corners, jade has a slower inner current.
      if (phase === 'approval') {
        wave = Math.cos(t + r * 4.8 - .32 * Math.cos(angle * 4) * r)
      } else if (lean) {
        wave = Math.cos(t - (lean * dx * .84 - dy * .55) * 3.3 + .48 * Math.sin(4 * dy + t))
      } else {
        wave = Math.cos(t - angle + (phase === 'failed' ? .46 * Math.cos(3 * angle) : 1.3 * r)) * Math.min(1, r * 2)
      }
      glint = Math.pow(.5 + .5 * wave, 4)
    }
    const drift = wave * .085 * Math.max(0, 1 - r)
    // Bilinear sampling keeps subpixel detail from snapping between keys.
    const u = center + (dx + drift) * n * .285
    const v = center + (dy - drift) * n * .285
    const left = Math.floor(u), top = Math.floor(v)
    const a = 4 * (top * n + left), b = 4 * (j * n + i)
    const fx = u - left, fy = v - top
    for (let k = 0; k < 4; k++) {
      const p = a + k, q = p + 4 * n
      frame.data[b + k] = (1 - fy) * ((1 - fx) * pixels[p]! + fx * pixels[p + 4]!)
        + fy * ((1 - fx) * pixels[q]! + fx * pixels[q + 4]!)
    }
    const red = frame.data[b]! / 255, green = frame.data[b + 1]! / 255, blue = frame.data[b + 2]! / 255
    // Separate the two tinted volumes from their shared, pale membrane.
    const warm = clamp((red - blue + .61) / .83 + wave * (lean ? .56 : .42))
    const light = clamp((green - .32) * 1.65 + Math.min(red, blue) * .21 + glint * (lean ? .52 : .44))
    for (let k = 0; k < 3; k++) {
      const body = preset.shadow[k]! * (1 - warm) + preset.lit[k]! * warm
      frame.data[b + k] = body + (preset.veil[k]! - body) * light
    }
    frame.data[b + 3] = frame.data[b + 3]! * (1 + .18 * glint)
  }
  ctx.putImageData(frame, 0, 0)
  // Soften the subpixel folds once at the profile's resolution, before the
  // same icon is sampled at 1x and 2x. There are no per-row CSS filters.
  ctx.globalCompositeOperation = 'copy'
  ctx.filter = 'blur(' + n / 64 + 'px)'
  ctx.drawImage(canvas, 0, 0)
  return ctx.isContextLost?.() ? null : canvas
}

function keyframe(material: Material, index: number) {
  const { frames } = material
  const count = frames.length - 1
  const cached = frames[index]
  if (cached !== undefined) return cached
  try {
    frames[index] = makeFrame(material, index === count ? null : TAU * index / count)
  } catch {
    frames[index] = null
  }
  return frames[index]
}

// One painter per quality profile, shared by all managed rows. At most
// five sets of (24 cyclic + 1 static) 64² RGBA frames, just under 2 MiB.
export function createStatusPainter(budget: RenderBudget) {
  const materials = new Map<StatusPhase, Material | null>()
  const { cloudResolution: n, cloudSteps } = budget
  const count = cloudSteps / 2
  const valid = Number.isInteger(n) && n >= RENDER_BUDGETS.performance.cloudResolution
    && n <= SESSION_CLOUD_RESOURCE_BUDGET.maxTextureSize
    && Number.isInteger(count) && count > 0 && cloudSteps <= RENDER_BUDGETS.ultra.cloudSteps

  function draw(ctx: CanvasRenderingContext2D, phase: StatusPhase, seconds: number | null): boolean {
    if (!valid || !isStatusPhase(phase) || (seconds !== null && !Number.isFinite(seconds))) return false
    let material = materials.get(phase)
    if (material === undefined) {
      try {
        material = makeMaterial(phase, budget)
      } catch {
        material = null
      }
      materials.set(phase, material)
    }
    if (!material) return false

    const cycle = seconds === null ? 0 : (seconds / periods[phase]) % 1
    const at = (cycle < 0 ? cycle + 1 : cycle) * count
    const k = Math.floor(at)
    const first = keyframe(material, seconds === null ? count : k % count)
    if (!first) return false
    const second = seconds === null ? null : keyframe(material, (k + 1) % count)
    if (seconds !== null && !second) return false

    try {
      ctx.save()
      try {
        if (second) {
          // Add weighted premultiplied samples. Source-over would dim the overlap.
          ctx.globalCompositeOperation = 'lighter'
          ctx.clearRect(0, 0, n, n)
          ctx.globalAlpha = 1 - (at - k)
          ctx.drawImage(first, 0, 0)
          ctx.globalAlpha = at - k
          ctx.drawImage(second, 0, 0)
        } else {
          ctx.globalCompositeOperation = 'copy'
          ctx.globalAlpha = 1
          ctx.drawImage(first, 0, 0)
        }
        return !ctx.isContextLost?.()
      } finally {
        ctx.restore()
      }
    } catch {
      return false
    }
  }

  // The running cloud owns the shared GPU renderer and handles its recovery.
  return { draw, clear() { materials.clear() } }
}
