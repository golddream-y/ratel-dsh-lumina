/** @vitest-environment jsdom */
import { afterEach, expect, it, vi } from 'vitest'
import { createAppearanceStore, observeClaudeFlight } from '../src/client/adapter/claude-style.ts'
import { DEFAULT_CONFIG, type LuminaConfig } from '../src/client/core/config.ts'
import { installComposer } from '../src/client/effects/composer.ts'

const body = document.body
const disposers: Array<() => void> = []
afterEach(() => {
  for (const release of disposers.splice(0)) release()
  for (const attr of Array.from(body.attributes)) body.removeAttribute(attr.name)
})

function setup() {
  let snapshot = DEFAULT_CONFIG
  const subscribers = new Set<() => void>()
  const commit = vi.fn((config: LuminaConfig) => {
    snapshot = config
    subscribers.forEach((listener) => listener())
    return snapshot
  })
  const runtime = createAppearanceStore({
    getSnapshot: () => snapshot,
    commit,
    subscribe(fn) {
      subscribers.add(fn)
      return () => subscribers.delete(fn)
    },
  })
  disposers.push(runtime.dispose)
  const changed = vi.fn()
  runtime.subscribe(changed)
  return { runtime, changed, commit, subscribers }
}

it('uses the themed hero even without a native mark, excluding outgoing composer copies', async () => {
  const { composerRibbonScene, composerRibbonReady } = await import('../src/client/adapter/targets.ts')
  const host = document.createElement('div')
  host.innerHTML = `
    <div data-dsh-claude-send-ghost>
      <div data-dsh-claude-part="composer-hero"><div data-composer-card></div></div>
    </div>
    <div data-dsh-claude-part="composer-stack composer-hero"><div id="real" data-composer-card></div></div>`
  body.append(host)
  disposers.push(() => host.remove())
  expect(composerRibbonScene()).toBeNull()
  const scene = composerRibbonScene(true)!
  expect(scene.card.id).toBe('real')
  expect(composerRibbonReady(scene)).toBe(true)
  scene.mark.setAttribute('data-dsh-claude-part', 'composer-stack')
  expect(composerRibbonScene(true)).toBeNull()
})

it('hands off only the matching inert flight and releases it when the theme finishes', async () => {
  const claim = vi.fn(), done = vi.fn()
  const copy = document.createElement('div')
  copy.setAttribute('data-dsh-claude-send-ghost', '')
  copy.setAttribute('aria-hidden', 'true')
  copy.setAttribute('inert', '')
  copy.innerHTML = '<div data-composer-input>other</div>'
  body.append(copy)
  const flight = observeClaudeFlight('same', claim)
  disposers.push(flight.dispose, () => copy.remove())
  expect(claim).not.toHaveBeenCalled()
  copy.remove()
  copy.firstChild!.textContent = 'same'
  body.append(copy)
  await Promise.resolve()
  expect(claim).toHaveBeenCalledExactlyOnceWith(copy)
  flight.finish(done)
  expect(done).not.toHaveBeenCalled()
  copy.remove()
  await Promise.resolve()
  expect(done).toHaveBeenCalledOnce()
})

it('leaves ambiguous or interactive copies alone', () => {
  const claim = vi.fn(), done = vi.fn()
  const copies = [0, 1].map(() => {
    const copy = document.createElement('div')
    copy.innerHTML = '<div data-composer-input>same</div>'
    copy.setAttribute('data-dsh-claude-send-ghost', '')
    copy.setAttribute('aria-hidden', 'true')
    copy.setAttribute('inert', '')
    body.append(copy)
    return copy
  })
  disposers.push(() => copies.forEach(copy => copy.remove()))
  observeClaudeFlight('same', claim).dispose()
  copies[0]!.remove()
  copies[1]!.removeAttribute('inert')
  const flight = observeClaudeFlight('same', claim)
  flight.finish(done)
  flight.dispose()
  expect(claim).not.toHaveBeenCalled()
  expect(done).toHaveBeenCalledOnce()
})

it('keeps the native snapshot intact even when the plugin leaves preference attributes behind', async () => {
  const { runtime, changed, commit } = setup()
  body.dataset.dshClaudeMotion = 'reduced'
  body.dataset.dshClaudeOngoingIndicator = 'shimmer'
  await Promise.resolve()
  expect(runtime.getSnapshot()).toBe(DEFAULT_CONFIG)
  expect(runtime.themed).toBe(false)
  expect(runtime.titleShimmer).toBe(false)
  expect(changed).not.toHaveBeenCalled()
  expect(commit).not.toHaveBeenCalled()
})

it('hands off at runtime and restores the latest explicit choices without saving theme overrides', async () => {
  const { runtime, changed, commit } = setup()
  body.dataset.dshClaudeStyle = 'test'
  body.dataset.dshClaudeOngoingSide = 'left'
  await Promise.resolve()
  const active = runtime.getSnapshot()
  expect(active.effects).toMatchObject({
    brand: false,
    hero: false,
    composerRibbon: true,
    caret: false,
    typeWave: false,
    composerGlow: true,
    sessionActivity: true,
    sendTransition: 'flow',
  })
  expect(runtime.getSnapshot()).toBe(active)
  expect(commit).not.toHaveBeenCalled()
  body.dataset.dshClaudeOngoingSide = 'right'
  await Promise.resolve()
  expect(changed).toHaveBeenCalledTimes(2)
  body.dataset.dshClaudeOngoingIndicator = 'shimmer'
  await Promise.resolve()
  expect(runtime.titleShimmer).toBe(true)
  const saved = { ...DEFAULT_CONFIG, effects: { ...DEFAULT_CONFIG.effects, hero: false, press: false, composerRibbon: false } }
  commit(saved)
  expect(runtime.getSnapshot().effects.brand).toBe(false)
  expect(runtime.getSnapshot().effects.composerRibbon).toBe(false)
  delete body.dataset.dshClaudeStyle
  await Promise.resolve()
  expect(runtime.getSnapshot()).toBe(saved)
  expect(commit).toHaveBeenCalledTimes(1)
})

it('honors reduced motion without hiding the team or static status, and releases all subscriptions', async () => {
  body.dataset.dshClaudeStyle = ''
  body.dataset.dshClaudeMotion = 'reduced'
  const { runtime, changed, subscribers } = setup()
  expect(runtime.getSnapshot()).toMatchObject({
    teamMotion: false,
    teamWorkspace: true,
    effects: { sessionActivity: false, sessionAwareness: true, composerGlow: false, composerRibbon: false, sendTransition: 'off' },
  })
  body.dataset.dshClaudeMotion = 'full'
  await Promise.resolve()
  expect(runtime.getSnapshot().teamMotion).toBe(true)
  expect(runtime.getSnapshot().effects.composerRibbon).toBe(true)
  runtime.dispose()
  delete body.dataset.dshClaudeStyle
  await Promise.resolve()
  expect(subscribers.size).toBe(0)
  expect(changed).toHaveBeenCalledTimes(1)
})

it('only decorates the focused composer in the alternate theme', () => {
  const release = installComposer(true)
  const css = document.querySelector('style[data-effect="composer-glow"]')!.textContent!
  expect(css).toContain(':focus-within::before')
  expect(css).not.toMatch(/border-color|::after|!important/)
  release()
  disposers.push(installComposer())
  expect(document.querySelector('style[data-effect="composer-glow"]')?.textContent).toContain('lumina-edge-wash')
})

it('finds the actual primary action ahead of trailing theme controls and ignores the flying copy', async () => {
  const { liveComposers, sendControl } = await import('../src/client/adapter/targets.ts')
  document.documentElement.dataset.lumina = 'on'
  const card = document.createElement('div')
  card.dataset.composerCard = ''
  const other = document.createElement('button')
  const send = document.createElement('button')
  send.dataset.dshClaudePart = 'composer-primary'
  const ghost = document.createElement('div')
  ghost.dataset.dshClaudeSendGhost = ''
  const copy = card.cloneNode() as HTMLElement
  ghost.append(copy)
  card.append(other,send)
  body.append(card,ghost)
  try {
    for (const node of [other, send, card, copy]) {
      node.getBoundingClientRect = () => new DOMRect(node === other ? 4 : 0, 0, 24, 24)
    }
    expect(sendControl(card)).toBe(send)
    send.disabled = true
    expect(sendControl(card)).toBeNull()
    expect(liveComposers()).toEqual([card])
  } finally {
    card.remove()
    ghost.remove()
    delete document.documentElement.dataset.lumina
  }
})
