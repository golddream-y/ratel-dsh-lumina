/** M4 · restrained press and one acknowledgement per send. */

import { cssSelector } from '../adapter/selector.ts'
import type { StreamingState } from '../adapter/streaming.ts'
import type { Intensity } from '../core/config.ts'
import { prefersReducedMotion } from '../core/motion.ts'
import { installStyle } from '../core/styles.ts'
import { placeViewportOverlay, watchViewportScale } from '../core/viewport.ts'
import { durationMs } from '../style/tokens.ts'
import { observeSendFeedback } from '../adapter/send-feedback.ts'
import type { TransferServices } from '../adapter/send-transfer.ts'

const PULSE_ATTRIBUTE = 'data-lumina-send-pulse'
const RIPPLE_CLASS = 'lumina-send-ripple'

/** The interaction baseline; menus have an independent surface effect. */
export function pressCss(themed = false): string {
  const button = cssSelector('composerButton')
  const light = `[data-lumina="on"] .${RIPPLE_CLASS}`
  const tint = themed
    ? 'var(--dsw-alias-state-business-primary, var(--lumina-brand-deepseek))'
    : 'var(--lumina-brand)'
  const edge = themed
    ? 'color-mix(in srgb, var(--lumina-brand-deepseek) 38%, var(--lumina-hi))'
    : 'var(--lumina-brand-ratel)'
  return `
${button} {
  transition: scale var(--lumina-press) cubic-bezier(.22, 1, .36, 1);
  transform-origin: center;
}
${button}:active { scale: .96; }
${light} {
  position: fixed; box-sizing: border-box; pointer-events: none; contain: layout style;
  z-index: 2147483647; -webkit-app-region: no-drag;
  --ls-tint: ${tint};
  --ls-edge: ${edge};
  --ls-gleam: color-mix(in srgb, var(--ls-tint) 22%, var(--lumina-hi));
}
${light}::before,
${light}::after {
  content: ""; position: absolute; pointer-events: none; opacity: 0;
}
${light}::before {
  inset: -37%;
  background: conic-gradient(from -94deg,
    var(--ls-tint), var(--ls-edge) 38%, transparent 57%,
    var(--lumina-brand-deepseek) 77%, var(--ls-tint));
  mask-image: radial-gradient(closest-side, transparent 45%, currentColor 58%,
    color-mix(in srgb, currentColor 28%, transparent) 72%, transparent 98%);
}
${light}::after {
  inset: -15%;
  background: conic-gradient(from -136deg,
    transparent, var(--ls-tint) 19%, var(--ls-gleam) 34%, var(--lumina-hi) 39%,
    var(--ls-edge) 47%, transparent 67%, transparent 75%,
    color-mix(in srgb, var(--lumina-brand-deepseek) 68%, transparent) 91%, transparent);
  mask-image: radial-gradient(closest-side, transparent 70%, currentColor 79%, transparent 88%);
}
${light}[data-active]::before {
  animation: lumina-send-bloom var(--lumina-flash) cubic-bezier(.22,.64,.3,1) both;
}
${light}[data-active]::after {
  animation: lumina-send-arc var(--lumina-flash) cubic-bezier(.23,.75,.32,1) both;
}
${light}[data-departing]::before {
  animation: lumina-send-lift var(--lumina-press) ease-out both;
}
@keyframes lumina-send-bloom {
  0% { transform: scale(1.11); opacity: 0; }
  21% { transform: scale(.96); opacity: .34; }
  55% { opacity: .19; }
  100% { transform: translateY(-6%) scale(1.16); opacity: 0; }
}
@keyframes lumina-send-arc {
  0% { transform: rotate(-80deg) scale(1.08); opacity: 0; }
  19% { transform: rotate(-43deg) scale(.94); opacity: .68; }
  48% { transform: rotate(17deg) scale(1.04); opacity: .51; }
  100% { transform: translateY(-8%) rotate(73deg) scale(1.15); opacity: 0; }
}
@keyframes lumina-send-lift {
  from { transform: scale(.96); opacity: .3; }
  to { transform: translateY(-6%) scale(1.12); opacity: 0; }
}
@media (prefers-reduced-motion: reduce) {
  ${button} { transition: none; }
  ${button}:active { scale: 1; }
  ${button}[${PULSE_ATTRIBUTE}] { outline: 1px solid var(--lumina-brand-soft); outline-offset: 2px; }
  ${light}, ${light}::before, ${light}::after {
    animation: none !important;
    opacity: 0;
  }
}
`
}

/** Install visual listeners only: no submitting, cancelling or request state is changed. */
export function installPress(
  streaming: StreamingState, intensity: Intensity, services: TransferServices = {}, themed = false,
): () => void {
  const disposeStyle = installStyle('press', pressCss(themed))
  const light = document.createElement('span')
  light.className = RIPPLE_CLASS
  light.setAttribute('aria-hidden', 'true')
  document.body.append(light)
  let timer: ReturnType<typeof setTimeout> | undefined
  let pulsed: Element | null = null
  let running = document.documentElement.hasAttribute('data-lumina-streaming')

  const clear = () => {
    clearTimeout(timer)
    timer = undefined
    pulsed?.removeAttribute(PULSE_ATTRIBUTE)
    pulsed = null
    light.removeAttribute('data-active')
    light.removeAttribute('data-departing')
  }
  const pulse = (button: HTMLButtonElement, rect: DOMRect) => {
    if (document.documentElement.dataset.lumina !== 'on' || document.hidden) return
    clear()
    if (prefersReducedMotion()) {
      pulsed = button
      button.setAttribute(PULSE_ATTRIBUTE, '')
      timer = setTimeout(clear, 180)
      return
    }
    // The host can swap send for stop before admission. Use only the captured seat.
    const size = Math.max(rect.width, rect.height)
    placeViewportOverlay(light, {
      width: size, height: size,
      x: rect.left + (rect.width - size) / 2, y: rect.top + (rect.height - size) / 2,
    })
    light.setAttribute('data-active', '')
    timer = setTimeout(clear, durationMs(intensity, 'flash'))
  }
  const handoffObserver = new MutationObserver(records => {
    if (!light.hasAttribute('data-active')) return
    if (records.some(record => (record.target as Element).getAttribute('data-lumina-layout-handoff') === 'active')) {
      // The composer is moving away. Leave a brief glint instead of a stationary outline.
      clear()
      light.setAttribute('data-departing', '')
      timer = setTimeout(clear, durationMs(intensity, 'press'))
    }
  })
  handoffObserver.observe(document.body, { subtree: true, attributes: true, attributeFilter: ['data-lumina-layout-handoff'] })
  const unwatchViewport = watchViewportScale(clear)
  const unsubscribe = streaming.subscribe(active => { running = active })
  const release = observeSendFeedback(services, () => running, pulse, clear)
  return () => {
    release()
    handoffObserver.disconnect()
    unwatchViewport()
    unsubscribe()
    clear()
    light.remove()
    disposeStyle()
  }
}
