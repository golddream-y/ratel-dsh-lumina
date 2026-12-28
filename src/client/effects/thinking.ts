import { observeWaitingIcons } from '../adapter/thinking.ts'
import type { ThinkingMode } from '../core/config.ts'
import { cancelMotionFrame, requestMotionFrame } from '../core/frame-scheduler.ts'
import { prefersReducedMotion, watchReducedMotion } from '../core/motion.ts'
import { renderBudget } from '../core/performance.ts'
import { installStyle } from '../core/styles.ts'
import { drawThinking, type ThinkingArt } from './thinking-painter.ts'

const css = `
[data-lumina-thinking] { display: none; pointer-events: none !important; }
html[data-lumina="on"] [data-chat-running] span:has(> [data-lumina-thinking="native"]) {
  /* DSH uses strict containment on its 14px icon. Keep the layout box but let light spill beyond it. */
  position: relative; overflow: visible; contain: size layout style;
}
html[data-lumina="on"] [data-chat-running] span:has(> [data-lumina-thinking="native"]) > :is(span,svg) {
  visibility: hidden !important; animation-play-state: paused !important;
}
html[data-lumina="on"] [data-lumina-thinking] {
  display: block; position: absolute; left: 50%; top: 50%;
  width: 26px; height: 26px; transform: translate(-50%,-50%);
}
html[data-lumina="on"] [data-lumina-thinking="native"] { margin-inline-start: -2px; }
[data-lumina-thinking-slot] { display: inline-block; position: relative; width: 20px; height: 20px; }
`

function attach(mode: ThinkingArt, themed: boolean) {
  const size = renderBudget().cloudResolution
  const art = document.createElement('canvas')
  art.width = art.height = size
  const ctx = art.getContext('2d')
  if (!ctx) return () => {}
  drawThinking(ctx, mode, 0)
  const targets = new Map<Element, CanvasRenderingContext2D>()
  const visible = new Set<CanvasRenderingContext2D>()
  let frame = 0, last = 0, time = 0
  function schedule() {
    if (visible.size && !frame) frame = requestMotionFrame(draw, 'background')
    if (!visible.size && frame) {
      cancelMotionFrame(frame)
      frame = last = 0
    }
  }
  function draw(now: number) {
    frame = 0
    if (last) time += Math.min(80, now - last) / 1000
    last = now
    drawThinking(ctx!, mode, time)
    for (const target of visible) {
      target.clearRect(0, 0, size, size)
      target.drawImage(art, 0, 0)
    }
    schedule()
  }
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      const target = targets.get(entry.target)
      if (target) {
        if (entry.isIntersecting) visible.add(target)
        else visible.delete(target)
      }
    }
    schedule()
  })
  const releaseStyle = installStyle('thinking', css)
  const releaseIcons = observeWaitingIcons(themed, slot => {
    const icon = document.createElement('canvas')
    icon.width = icon.height = size
    icon.setAttribute('aria-hidden', 'true')
    icon.dataset.luminaThinking = themed ? 'theme' : 'native'
    const target = icon.getContext('2d')
    if (!target) return () => {}
    target.drawImage(art, 0, 0)
    targets.set(icon, target)
    if (themed) slot.dataset.luminaThinkingSlot = ''
    slot.append(icon)
    observer.observe(icon)
    return () => {
      observer.unobserve(icon)
      targets.delete(icon)
      visible.delete(target)
      icon.remove()
      if (themed) delete slot.dataset.luminaThinkingSlot
      schedule()
    }
  })
  return () => {
    observer.disconnect()
    visible.clear()
    schedule()
    releaseIcons()
    releaseStyle()
  }
}

export function installThinking(mode: ThinkingMode, themed: boolean) {
  if (mode === 'host' || typeof CanvasRenderingContext2D === 'undefined' || typeof IntersectionObserver === 'undefined') return
  let release: (() => void) | undefined
  function update(reduced: boolean) {
    release?.()
    release = reduced || mode === 'host' ? undefined : attach(mode, themed)
  }
  update(prefersReducedMotion())
  const stop = watchReducedMotion(update)
  return () => { stop(); release?.() }
}
