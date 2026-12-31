import { clamp, smooth, TRANSFER_TIME } from '../liquid-geometry.ts'
import { flowLight } from './flow-light.ts'
import type { TransferRenderer, TransferStage } from './types.ts'

export const FLOW_TIME = 600
export const FLOW_START = 40

// Shift peak velocity earlier without adding velocity at either endpoint.
function sweep(progress: number, bias: number) {
  const u = clamp(progress)
  return smooth(u) + bias * (u * (1 - u)) ** 2
}

export function flowWindow(time: number) {
  return { head: sweep((time - FLOW_START) / 340, 1.7), tail: sweep((time - 228) / 290, 2.5) }
}

/** Local text positions stay fixed through composer handoff and scroll corrections. */
export function placeFlowSource({ sourceLayer, edge, hub, origin }: TransferStage, gather = 0) {
  const dx = Math.max(-32, Math.min(32, edge.x - hub.x))
  const dy = Math.max(-32, Math.min(0, edge.y - hub.y))
  const x = hub.x - origin.x + dx * gather, y = hub.y - origin.y + dy * gather
  sourceLayer.style.transform = `translate(${x}px, ${y}px) scale(${1 - .24 * gather})`
  sourceLayer.style.opacity = String(1 - gather)
}

export function createFlowRenderer(): TransferRenderer {
  let light: ReturnType<typeof flowLight> | undefined
  let gathered = false
  return {
    enter(stage) {
      light = flowLight(stage.ink)
      stage.targetLayer.style.opacity = '0'
      // Keep the promoted layer as small as the draft, even when its target
      // is at the opposite end of a tall conversation.
      const { left, top, right, bottom } = stage.source.box
      const cx = stage.hub.x - left, cy = stage.hub.y - top
      Object.assign(stage.sourceLayer.style, {
        inset: 'auto', left: `${-cx}px`, top: `${-cy}px`, width: `${right - left}px`, height: `${bottom - top}px`,
        transformOrigin: `${cx}px ${cy}px`, willChange: 'transform, opacity',
      })
      stage.sourceNodes.forEach((node, i) => {
        const glyph = stage.source.glyphs[i]!
        node.style.transform = `translate(${glyph.x - left}px, ${glyph.y - top}px)`
      })
      gathered = false
      placeFlowSource(stage)
    },
    render(t, stage) {
      const time = t * FLOW_TIME / TRANSFER_TIME
      const gather = smooth(time / 110), reveal = smooth((time - 365) / 213)
      const phase = time < FLOW_START ? 'gather' : time < 330 ? 'flow' : time < 380 ? 'consume' : 'unfold'
      const { head, tail } = flowWindow(time)
      const { dataset } = stage.root
      if (dataset.phase !== phase) dataset.phase = phase
      if (dataset.flowHead !== String(head)) dataset.flowHead = String(head)
      if (dataset.flowTail !== String(tail)) dataset.flowTail = String(tail)
      const { origin, edge, arrival } = stage
      if (!gathered || gather < 1) {
        placeFlowSource(stage, gather)
        gathered = gather === 1
        if (gathered) stage.sourceLayer.style.removeProperty('will-change')
      }
      if (arrival) {
        light?.draw({ x: edge.x - origin.x, y: edge.y - origin.y },
          { x: arrival.x - origin.x, y: arrival.y - origin.y }, head, tail, time)
        stage.revealTarget?.(reveal)
      }
      return time >= FLOW_TIME
    },
    dispose() {
      light?.dispose()
      light = undefined
    },
  }
}
