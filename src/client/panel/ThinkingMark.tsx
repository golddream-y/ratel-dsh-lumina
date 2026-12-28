import { useLayoutEffect, useRef } from 'react'
import { renderBudget } from '../core/performance.ts'
import { drawThinking, type ThinkingArt } from '../effects/thinking-painter.ts'

/** Static samples keep the settings panel idle. */
export function ThinkingMark({ mode }: { mode: ThinkingArt }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const size = renderBudget().cloudResolution
  useLayoutEffect(() => {
    if (typeof CanvasRenderingContext2D === 'undefined') return
    const ctx = ref.current?.getContext('2d')
    if (ctx) drawThinking(ctx, mode, 0.35)
  }, [mode, size])
  return <canvas aria-hidden="true" ref={ref} width={size} height={size}
    style={{ width: 26, height: 26, pointerEvents: 'none' }} />
}
