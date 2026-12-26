export interface RibbonBox { x:number; y:number; width:number; height:number }
export interface RibbonViewport extends RibbonBox { frame: RibbonBox }

/** Match the V57 desk's veil. Clip the drawing surface without moving the camera. */
export function ribbonViewport(width:number, height:number, box:RibbonBox, desk?:RibbonBox): RibbonViewport | null {
  const span = Math.min(desk?.width || width, 1510, (desk?.height || height) * 2.05)
  const frame = {
    x: box.x + (box.width - span) / 2,
    y: box.y + box.height - span / 3.28 / 2,
    width: span, height: span / 3.28,
  }
  const x = Math.max(0, Math.floor(frame.x))
  const y = Math.max(64, Math.floor(frame.y))
  const right = Math.min(width, Math.ceil(frame.x + frame.width))
  const bottom = Math.min(height, Math.ceil(frame.y + frame.height))
  return right > x && bottom > y ? { x, y, width: right-x, height: bottom-y, frame } : null
}
