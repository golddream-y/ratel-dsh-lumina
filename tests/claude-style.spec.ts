/** @vitest-environment jsdom */
import { afterEach, expect, it, vi } from 'vitest'
import { createAppearanceStore } from '../src/client/adapter/claude-style.ts'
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
    composerRibbon: false,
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
  const saved = { ...DEFAULT_CONFIG, effects: { ...DEFAULT_CONFIG.effects, hero: false, press: false } }
  commit(saved)
  expect(runtime.getSnapshot().effects.brand).toBe(false)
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
    effects: { sessionActivity: false, sessionAwareness: true, composerGlow: false, sendTransition: 'off' },
  })
  body.dataset.dshClaudeMotion = 'full'
  await Promise.resolve()
  expect(runtime.getSnapshot().teamMotion).toBe(true)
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
