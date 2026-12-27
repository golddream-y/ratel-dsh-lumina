import { installStyle } from '../core/styles.ts'
import type { StatusPhase } from './session-status-painter.ts'

// Keep the original DSH dot and its accessible text in the native leading slot.
// A reverse emergency switch must restore the dot even before teardown runs.
export function installStatusStyles() {
  return installStyle('session-status', `
[data-lumina="on"] [data-lumina-status-slot] {
  position: relative;
  isolation: isolate;
}
[data-lumina="on"] [data-lumina-status-native] { opacity: 0 !important; }
[data-lumina="on"] canvas[data-lumina-status] {
  position: absolute; left: 50%; top: 50%; translate: -50% -50%;
  width: 26px; height: 26px; pointer-events: none;
}
[data-lumina="on"] [data-lumina-status-label] {
  color: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 68%, var(--dsw-alias-label-primary));
  font-weight: 500;
}
[data-lumina="on"] [data-lumina-status-label=question],
[data-lumina="on"] [data-lumina-status-label=review] {
  color: color-mix(in srgb, #9966ff 72%, var(--dsw-alias-label-primary));
}

[data-lumina="on"] [data-lumina-summary-title] {
  container-type: inline-size;
  flex-direction: row; align-items: center; justify-content: space-between;
}
[data-lumina="on"] [data-lumina-summary] {
  flex: none; display: inline-flex; gap: 5px; align-items: center;
  font-size: 11px; font-weight: 500; line-height: 16px; white-space: nowrap;
  margin-inline-start: 6px; pointer-events: none;
  --ls-accent: var(--dsw-alias-state-warn-primary);
  color: color-mix(in srgb, var(--ls-accent) 68%, var(--dsw-alias-label-primary));
}
[data-lumina="on"] [data-lumina-summary=failed] { --ls-accent: var(--dsw-alias-state-error-primary); }
[data-lumina="on"] [data-lumina-summary]::before {
  content: ''; width: 6px; height: 6px; border-radius: 2px;
  background: var(--ls-accent); transform: rotate(45deg);
  box-shadow: 0 0 5px color-mix(in srgb, var(--ls-accent) 55%, transparent);
}
[data-lumina="on"] [data-lumina-summary=failed]::before {
  width: 8px; height: 8px; clip-path: polygon(50% 0, 100% 95%, 0 95%); transform: none;
}
[data-lumina="on"] [data-lumina-summary=both]::after {
  content: ''; width: 6px; height: 6px; border-radius: 50%; background: var(--dsw-alias-state-error-primary);
}
@container (max-width: 130px) {
  [data-lumina="on"] [data-row-key]:not(:hover,:focus-within) [data-lumina-summary] {
    font-size: 0; gap: 2px;
  }
}
html:not([data-lumina="on"]) :is([data-lumina-summary], canvas[data-lumina-status]) { display: none; }
`)
}

export function pulseStatus(canvas: HTMLCanvasElement, phase: StatusPhase) {
  if (!canvas.animate || phase === 'unread') return
  if (phase === 'failed') {
    canvas.animate([
      { transform: 'scale(1.25)', opacity: .5 },
      { transform: 'scale(.84)', opacity: 1, offset: .58 },
      { transform: 'scale(1)', opacity: 1 },
    ], { duration: 430, easing: 'ease-out' })
    return
  }
  const gather = phase === 'approval'
  // One transient glow on the same surface, no second icon or extra timer.
  canvas.animate([
    { transform: gather ? 'scale(1.15)' : 'scale(.86)', opacity: .72, filter: 'drop-shadow(0 0 0 transparent)' },
    { transform: gather ? 'scale(.86)' : 'scale(1.13)', opacity: 1, offset: .48,
      filter: gather ? 'drop-shadow(0 0 4px #ffac33)' : 'drop-shadow(0 0 4px #9b73ff)' },
    { transform: 'scale(1)', opacity: 1, filter: 'drop-shadow(0 0 0 transparent)' },
  ], { duration: gather ? 1100 : 1480, easing: 'ease-in-out' })
}
