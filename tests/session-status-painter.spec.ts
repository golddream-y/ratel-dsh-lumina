// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { RENDER_BUDGETS } from '../src/client/core/performance.ts'
import { createStatusPainter, isStatusPhase, statusOffset, type StatusPhase } from '../src/client/effects/session-status-painter.ts'

const renderVolume = vi.hoisted(() => vi.fn(() => true))
vi.mock('../src/client/effects/session-cloud-painter.ts', () => ({
  createSessionCloudPainter: () => ({ draw: renderVolume }),
}))

const budget = RENDER_BUDGETS.balanced
const periods = { approval: 2.3, question: 2.65, review: 3.1, failed: 3.8, unread: 4.4 }
const readVolume = vi.fn((_x: number, _y: number, width: number, height: number) => ({
  data: new Uint8ClampedArray(width * height * 4).fill(105),
}))
const putFrame = vi.fn((_frame: { data: Uint8ClampedArray }) => {})

beforeEach(() => {
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation((kind: string) => {
    if (kind !== '2d') throw new Error('The shared renderer owns WebGL')
    return {
      getImageData: readVolume,
      createImageData: (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }),
      putImageData: putFrame, drawImage() {},
    } as unknown as CanvasRenderingContext2D
  })
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.clearAllMocks()
})

function target() {
  const draws: { source: HTMLCanvasElement; alpha: number; blend: string }[] = []
  const ctx = {
    clearRect: vi.fn(), save: vi.fn(), restore: vi.fn(),
    globalAlpha: 1, globalCompositeOperation: 'source-over',
    drawImage(source: HTMLCanvasElement) {
      draws.push({ source, alpha: this.globalAlpha, blend: this.globalCompositeOperation })
    },
  }
  return { ctx: ctx as unknown as CanvasRenderingContext2D, draws }
}

describe('shared sidebar status painter', () => {
  it.each(Object.keys(periods) as StatusPhase[])('keeps the prototype timing and material for %s', phase => {
    const { ctx, draws } = target()
    const painter = createStatusPainter(budget)
    const period = periods[phase]
    expect(isStatusPhase(phase)).toBe(true)
    expect(statusOffset('ab', phase)).toBeCloseTo(((97 * 31 + 98) % 997) * period / 997)
    expect(statusOffset('ab', phase)).not.toBe(statusOffset('ba', phase))

    expect(painter.draw(ctx, phase, null)).toBe(true)
    expect(draws[0]).toMatchObject({ alpha: 1, blend: 'copy' })
    expect(painter.draw(ctx, phase, period / budget.cloudSteps)).toBe(true)
    expect(draws[1]).toMatchObject({ alpha: .5, blend: 'lighter' })
    expect(draws[2]).toMatchObject({ alpha: .5, blend: 'lighter' })
    expect(draws[0]!.source).not.toBe(draws[1]!.source)
    const [still, first, second] = putFrame.mock.calls.map(([frame]) => frame.data)
    expect(first!.some((byte, i) => byte !== still![i])).toBe(true)
    expect(first!.some((byte, i) => byte !== second![i])).toBe(true)

    const other = target()
    expect(painter.draw(other.ctx, phase, period)).toBe(true)
    expect(other.draws[0]!.source).toBe(draws[1]!.source)
    expect(painter.draw(other.ctx, phase, null)).toBe(true)
    expect(other.draws.at(-1)!.source).toBe(draws[0]!.source)
    expect(renderVolume).toHaveBeenCalledTimes(1)
    expect(readVolume).toHaveBeenCalledTimes(1)
    expect(putFrame).toHaveBeenCalledTimes(3)
  })

  it.each(Object.values(RENDER_BUDGETS))('bounds the cache at $cloudResolution px and resets on clear', profile => {
    const painter = createStatusPainter(profile)
    const { ctx, draws } = target()
    const count = profile.cloudSteps / 2
    expect(painter.draw(ctx, 'unread', null)).toBe(true)
    for (let i = 0; i < count * 3; i++) {
      expect(painter.draw(ctx, 'unread', (i + .25) * periods.unread / count)).toBe(true)
    }
    expect(draws[0]!.source.width).toBe(profile.cloudResolution)
    expect(putFrame).toHaveBeenCalledTimes(count + 1)
    expect(renderVolume).toHaveBeenCalledTimes(1)
    painter.clear()
    expect(painter.draw(ctx, 'unread', null)).toBe(true)
    expect(renderVolume).toHaveBeenCalledTimes(2)
    expect(draws.at(-1)!.source).not.toBe(draws[0]!.source)
  })

  it('isolates a failed volume by phase until the next lifecycle', () => {
    const painter = createStatusPainter(budget)
    const { ctx, draws } = target()
    renderVolume.mockReturnValueOnce(false)
    expect(painter.draw(ctx, 'failed', null)).toBe(false)
    expect(painter.draw(ctx, 'failed', 1)).toBe(false)
    expect(draws).toHaveLength(0)
    expect(renderVolume).toHaveBeenCalledTimes(1)
    expect(painter.draw(ctx, 'question', null)).toBe(true)
    painter.clear()
    expect(painter.draw(ctx, 'failed', null)).toBe(true)
  })

  it('keeps static and animated samples independent and isolates target errors', () => {
    const painter = createStatusPainter(budget)
    const { ctx } = target()
    putFrame.mockImplementationOnce(() => { throw new Error('no keyframe') })
    expect(painter.draw(ctx, 'approval', 0)).toBe(false)
    expect(ctx.clearRect).not.toHaveBeenCalled()
    expect(painter.draw(ctx, 'approval', null)).toBe(true)
    putFrame.mockImplementationOnce(() => { throw new Error('no still') })
    expect(painter.draw(ctx, 'review', null)).toBe(false)
    expect(painter.draw(ctx, 'review', 0)).toBe(true)
    const bad = target().ctx
    bad.drawImage = () => { throw new Error('lost target') }
    expect(painter.draw(bad, 'review', 0)).toBe(false)
    expect(bad.restore).toHaveBeenCalledOnce()
    expect(painter.draw(ctx, 'review', 0)).toBe(true)
  })

  it('rejects unknown states, non-finite time and oversized requests before reading the GPU', () => {
    const { ctx } = target()
    expect(isStatusPhase('constructor')).toBe(false)
    expect(createStatusPainter(budget).draw(ctx, 'unread', NaN)).toBe(false)
    expect(createStatusPainter({ ...budget, cloudSteps: 9998 }).draw(ctx, 'unread', 0)).toBe(false)
    expect(createStatusPainter({ ...budget, cloudResolution: 9999 }).draw(ctx, 'unread', 0)).toBe(false)
    expect(renderVolume).not.toHaveBeenCalled()
  })
})
