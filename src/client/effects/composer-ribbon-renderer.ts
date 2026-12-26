import { createGlass } from './optical-silk/renderer.js'
import type { RibbonBox, RibbonViewport } from './composer-ribbon-bounds.ts'

export interface RibbonRenderer {
  render(width: number, height: number, box: RibbonBox, time: number, maskCard?: boolean, bounds?: RibbonViewport, dark?: boolean): void
  dispose(): void
}

export async function createRibbonRenderer(canvas: HTMLCanvasElement, failed: () => void): Promise<RibbonRenderer | null> {
  try {
    const glass = await createGlass(canvas, failed)
    if (!glass) return null
    return {
      dispose: glass.dispose,
      render(width, height, box, time, maskCard = true, bounds, dark = false) {
        const crop = bounds ?? { x: 0, y: 0, width, height }
        glass.draw({ frame: bounds?.frame ?? crop, crop, box: maskCard ? box : null, time, dark })
      },
    }
  } catch (error) {
    console.warn('[ratel-lumina] V57 WebGPU unavailable', error)
    return null
  }
}
