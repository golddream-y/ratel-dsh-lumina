import type { ConfigStore, LuminaConfig } from '../core/config.ts'

// The theme's API can stay mounted while DSH owns the page. Its documented
// body marker, not the presence of the API or a particular palette, is decisive.
const owner = 'data-dsh-claude-style'
const motion = 'data-dsh-claude-motion'
const indicator = 'data-dsh-claude-ongoing-indicator'
const side = 'data-dsh-claude-ongoing-side'

function mode(body: HTMLElement) {
  if (!body.hasAttribute(owner)) return 'native'
  if (body.getAttribute(motion) === 'reduced') return 'reduced'
  if (body.getAttribute(indicator) === 'shimmer') return 'shimmer'
  return body.getAttribute(side) === 'left' ? 'left' : 'right'
}

function resolve(config: LuminaConfig, style: ReturnType<typeof mode>): LuminaConfig {
  if (style === 'native' || !config.master) return config
  const effects = {
    ...config.effects,
    brand: false,
    hero: false,
    composerRibbon: false,
    caret: false,
    typeWave: false,
  }
  if (style === 'reduced') {
    return {
      ...config,
      thinking: 'host',
      teamMotion: false,
      effects: {
        ...effects,
        composerGlow: false,
        press: false,
        sendTransition: 'off',
        sessionActivity: false,
        panelMotion: false,
        groupMotion: false,
        dialogMotion: false,
        menuMotion: false,
        sessionSelection: false,
        toolMotion: false,
      },
    }
  }
  return { ...config, effects }
}

/** A stable snapshot for effect and React consumers. Never persist a theme override. */
export function createAppearanceStore(source: ConfigStore, body = document.body) {
  let style: ReturnType<typeof mode> = mode(body)
  let snapshot = resolve(source.getSnapshot(), style)
  const listeners = new Set<() => void>()
  const refresh = () => {
    const next = resolve(source.getSnapshot(), style)
    if (next === snapshot) return
    snapshot = next
    for (const listener of listeners) listener()
  }
  const stop = source.subscribe(refresh)
  const observer = new MutationObserver(() => {
    const next = mode(body)
    if (style === next) return
    style = next
    refresh()
  })
  observer.observe(body, { attributes: true, attributeFilter: [owner, motion, indicator, side] })
  return {
    get themed() {
      return style !== 'native'
    },
    get titleShimmer() {
      return style === 'shimmer'
    },
    getSnapshot: () => snapshot,
    subscribe(listener: () => void) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    commit: source.commit,
    dispose() {
      observer.disconnect()
      stop()
      listeners.clear()
    },
  }
}
