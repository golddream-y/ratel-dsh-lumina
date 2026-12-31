import { createGlass } from './optical-silk/renderer.js'
import { createClaudeRibbon } from './composer-ribbon-claude.ts'
import type { RibbonBox, RibbonViewport } from './composer-ribbon-bounds.ts'

export interface RibbonRenderer {
  refreshPalette?(): boolean
  render(width: number, height: number, box: RibbonBox, time: number, maskCard?: boolean, bounds?: RibbonViewport, dark?: boolean, sweep?: number): void
  dispose(): void
}

export async function createRibbonRenderer(canvas: HTMLCanvasElement, failed: () => void, themed = false): Promise<RibbonRenderer | null> {
  try {
    if (themed) return createClaudeRibbon(canvas, failed)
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
    console.warn('[ratel-lumina] ribbon unavailable', error)
    return null
  }
}
