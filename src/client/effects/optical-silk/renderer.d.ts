import type { RibbonBox } from '../composer-ribbon-bounds.ts'

export interface GlassScene {
  frame: RibbonBox
  crop: RibbonBox
  box: RibbonBox | null
  dark: boolean
  time: number
}
export function createGlass(canvas: HTMLCanvasElement, failed: () => void): Promise<{
  draw(scene: GlassScene): void
  dispose(): void
} | null>
