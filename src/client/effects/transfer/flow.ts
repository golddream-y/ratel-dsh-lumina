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

export function createFlowRenderer(): TransferRenderer {
  let light: ReturnType<typeof flowLight> | undefined
  let positions: TransferStage['source']['glyphs'] | undefined
  let offsetX = NaN, offsetY = NaN
  return {
    enter(stage) {
      light = flowLight(stage.ink)
      stage.targetLayer.style.opacity = '0'
    },
    render(t, stage) {
      const time = t * FLOW_TIME / TRANSFER_TIME
      const gather = smooth(time / 110), reveal = smooth((time - 365) / 213)
      stage.root.dataset.phase = time < FLOW_START ? 'gather' : time < 330 ? 'flow' : time < 380 ? 'consume' : 'unfold'
      const { head, tail } = flowWindow(time)
      stage.root.dataset.flowHead = String(head)
      stage.root.dataset.flowTail = String(tail)
      const { hub, origin, edge, arrival, source, sourceLayer } = stage
      // Only layout handoff or a landing change can relocate the captured glyphs.
      if (positions !== source.glyphs || offsetX !== origin.x || offsetY !== origin.y) {
        positions = source.glyphs
        offsetX = origin.x
        offsetY = origin.y
        sourceLayer.style.transformOrigin = `${hub.x - offsetX}px ${hub.y - offsetY}px`
        stage.sourceNodes.forEach((node, i) => {
          const glyph = source.glyphs[i]!
          node.style.transform = `translate(${glyph.x - offsetX}px, ${glyph.y - offsetY}px)`
        })
      }
      const dx = Math.max(-32, Math.min(32, edge.x - hub.x))
      const dy = Math.max(-32, Math.min(0, edge.y - hub.y))
      sourceLayer.style.transform = `translate(${dx * gather}px, ${dy * gather}px) scale(${1 - .24 * gather})`
      sourceLayer.style.opacity = String(1 - gather)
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
      positions = undefined
    },
  }
}
