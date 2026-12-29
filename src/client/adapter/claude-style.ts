import type { ConfigStore, LuminaConfig } from '../core/config.ts'
import { compactText } from './targets.ts'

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
        composerRibbon: false,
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

/** The bottom composer shares the hero with the theme's activity dashboard. */
export function claudeHeroGap(card: HTMLElement) {
  const seat = card.closest('[data-composer-seat]')
  if (!seat) return
  const dashboard = seat.querySelector('[data-dsh-claude-home-panel]')
  const heading = seat.querySelector('[data-dsh-claude-part~="hero-headline"]')
  const workspace = seat.querySelector('[data-dsh-claude-part~="hero-workspace-row"]')
  return {
    anchors: [dashboard, heading, workspace].filter((node): node is Element => !!node),
    top: Math.max(dashboard?.getBoundingClientRect().bottom ?? 0, heading?.getBoundingClientRect().bottom ?? 0),
    bottom: workspace?.getBoundingClientRect().top,
  }
}

/** Called only after a confirmed flow has a real destination. The theme may
 * append its inert flying copy after the first echo, or keep it past landing. */
export function observeClaudeFlight(draft: string, claim: (copy: HTMLElement) => void) {
  const expected = compactText(draft)
  let copy: HTMLElement | undefined
  let done: (() => void) | undefined
  let timer: ReturnType<typeof setTimeout> | undefined
  const check = () => {
    if (copy) {
      if (!copy.isConnected) done?.()
      return
    }
    const ghosts = document.body.querySelectorAll<HTMLElement>(
      ':scope > [data-dsh-claude-send-ghost][inert][aria-hidden="true"]')
    const candidate = ghosts[0]
    if (ghosts.length !== 1 || !candidate || !expected) return
    const editor = candidate.querySelector('[data-composer-input]')
    if (!editor || compactText(editor.textContent ?? '') !== expected) return
    copy = candidate
    claim(candidate)
  }
  const observer = new MutationObserver(check)
  observer.observe(document.body, { childList: true })
  check()
  return {
    finish(release: () => void) {
      if (!copy?.isConnected) return release()
      done = release
      timer = setTimeout(release, 450)
    },
    dispose() {
      observer.disconnect()
      clearTimeout(timer)
      done = undefined
    },
  }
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
