/**
 * @vitest-environment jsdom
 *
 * The loading-chain proof.
 *
 * The client fetches `lib/client.js` and evaluates it as a script. The file
 * must call `window.__ModuleLoader__.load({ id, factory })` with the right id,
 * and the factory must return `module.exports` — returning the `module`
 * object instead leaves the plugin unmaterialized and silently inactive.
 *
 * Neither failure raises an error in the client, so it has to be asserted
 * here. This spec loads the built artifact exactly the way the client does.
 */

import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import * as React from 'react'
import * as jsxRuntime from 'react/jsx-runtime'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

const ARTIFACT = resolve(process.cwd(), 'lib/client.js')

/** The module table entries the built bundle is allowed to require. */
const EXPECTED_REQUIRES = ['react', 'react/jsx-runtime']

interface CapturedRegistration {
  id: string
  factory: (require: (spec: string) => unknown) => unknown
}

/**
 * Evaluate the built artifact the way the client does.
 *
 * @returns the captured registration.
 */
function loadArtifact(): CapturedRegistration {
  const source = readFileSync(ARTIFACT, 'utf8')
  const captured: CapturedRegistration[] = []
  const loader = {
    load(registration: CapturedRegistration) {
      captured.push(registration)
    },
  }
  const globals = globalThis as unknown as { __ModuleLoader__?: unknown }
  globals.__ModuleLoader__ = loader
  // The artifact is a script, not a module: it is evaluated for its side
  // effect of registering itself with the loader.
  new Function(source)()
  delete globals.__ModuleLoader__
  if (captured.length !== 1) {
    throw new Error(`expected exactly one module registration, got ${captured.length}`)
  }
  return captured[0]!
}

/**
 * Build the `require` the loader hands to the factory.
 *
 * @returns the require function and the list of specifiers it was asked for.
 */
function createRequire(): { require: (spec: string) => unknown; requested: string[] } {
  const requested: string[] = []
  const require = (spec: string): unknown => {
    requested.push(spec)
    // Use the real module table for memoized components and error boundaries.
    if (spec === 'react') return React
    if (spec === 'react/jsx-runtime') return jsxRuntime
    throw new Error(`unexpected require: ${spec}`)
  }
  return { require, requested }
}

describe('client bundle', () => {
  const disposers: Array<() => void> = []
  afterEach(() => { for (const dispose of disposers.splice(0).reverse()) dispose() })
  beforeEach(() => {
    document.head.innerHTML = ''
    document.documentElement.removeAttribute('data-lumina')
    document.documentElement.removeAttribute('data-lumina-brand')
    document.documentElement.removeAttribute('data-lumina-intensity')
    document.documentElement.removeAttribute('data-lumina-streaming')
    // jsdom ships no matchMedia; the plugin must tolerate its absence, and
    // the stub keeps the reduced-motion branch reachable.
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      writable: true,
      value: (query: string) => ({
        matches: false,
        media: query,
        onchange: null,
        addEventListener: () => {},
        removeEventListener: () => {},
        addListener: () => {},
        removeListener: () => {},
        dispatchEvent: () => false,
      }),
    })
  })

  it('registers itself with the module loader under the package id', () => {
    const registration = loadArtifact()
    expect(registration.id).toBe('@ratel-works/dsh-lumina')
  })

  it('returns module.exports from the factory', () => {
    const registration = loadArtifact()
    const { require } = createRequire()
    const exported = registration.factory(require) as {
      apply?: unknown
      inject?: unknown
    }
    expect(exported).toBeTypeOf('object')
    expect(exported.apply).toBeTypeOf('function')
    expect(exported.inject).toContain('slots')
  })

  it('asks only for module-table specifiers', () => {
    const registration = loadArtifact()
    const { require, requested } = createRequire()
    registration.factory(require)
    for (const specifier of requested) {
      expect(EXPECTED_REQUIRES).toContain(specifier)
    }
  })

  it('occupies the brand slots and installs its stylesheet on apply', () => {
    const registration = loadArtifact()
    const { require } = createRequire()
    const exported = registration.factory(require) as { apply: (ctx: unknown) => void }

    const injected: string[] = []
    const registered: Array<Record<string, unknown>> = []
    let effectDisposer: (() => void) | undefined
    const ctx = {
      slots: {
        inject: (key: string, callback: () => unknown) => {
          injected.push(key)
          callback()
          return () => {}
        },
        register: (options: Record<string, unknown>) => {
          registered.push(options)
          return () => {}
        },
      },
      locale: {
        register: () => () => {},
        bind: () => (key: string) => key,
      },
      effect: (callback: () => unknown) => {
        const result = callback()
        if (typeof result === 'function') { effectDisposer = result as () => void; disposers.push(effectDisposer) }
      },
    }

    exported.apply(ctx)

    // `ctx.effect` runs its callback immediately and collects the returned
    // disposer. Passing the teardown as the callback would unsubscribe the
    // plugin during apply; assert the body returned a disposer instead.
    expect(effectDisposer).toBeTypeOf('function')

    // Registration prefers a direct `register` call; `inject` is only the
    // fallback for a slot declared after apply.
    const brandEntries = registered.filter((entry) => String(entry.name).startsWith('sidebar.brand.'))
    expect(brandEntries.map((entry) => entry.name)).toContain('sidebar.brand.mark')
    expect(brandEntries.map((entry) => entry.name)).toContain('sidebar.brand.name')
    expect(brandEntries.length).toBe(2)
    for (const entry of brandEntries) {
      expect(entry.priority).toBe(-20)
    }

    const styles = document.querySelectorAll('style[data-plugin="ratel-lumina"]')
    expect(styles.length).toBeGreaterThan(0)
    expect(document.documentElement.getAttribute('data-lumina')).toBe('on')
  })

  it('hands off owned slots and effects only while Claude Style controls the page', async () => {
    const { require } = createRequire()
    const client = loadArtifact().factory(require) as { apply: (ctx: unknown) => void }
    const slots = new Set<string>()
    const active = (effect: string) => !!document.querySelector(`style[data-effect="${effect}"]`)
    const marker = 'data-dsh-claude-style'
    let cleanup = () => {}
    client.apply({
      slots: {
        register({ name }: { name: string }) {
          slots.add(name)
          return () => slots.delete(name)
        },
      },
      effect(callback: () => () => void) { cleanup = callback() },
    })
    try {
      expect(slots.has('sidebar.brand.mark')).toBe(true)
      document.body.setAttribute(marker, 'test')
      await Promise.resolve()
      expect(slots.has('sidebar.brand.mark')).toBe(false)
      expect(slots.has('settings.section')).toBe(true)
      expect(active('hero')).toBe(false)
      expect(active('caret')).toBe(false)
      expect(active('sendTransfer')).toBe(true)
      document.body.removeAttribute(marker)
      await Promise.resolve()
      expect(slots.has('sidebar.brand.mark')).toBe(true)
      expect(active('hero')).toBe(true)
      expect(active('caret')).toBe(true)
      expect(document.querySelectorAll('style[data-effect="composer-glow"]')).toHaveLength(1)
    } finally {
      cleanup()
      document.body.removeAttribute(marker)
    }
    document.body.setAttribute(marker, 'test')
    await Promise.resolve()
    document.body.removeAttribute(marker)
    expect(slots.size).toBe(0)
    expect(active('base')).toBe(false)
  })

  it('registers the settings page with a localized label', () => {
    const registration = loadArtifact()
    const { require } = createRequire()
    const exported = registration.factory(require) as { apply: (ctx: unknown) => void }

    const registered: Array<Record<string, unknown>> = []
    exported.apply({
      slots: {
        inject: (_key: string, callback: () => unknown) => {
          callback()
          return () => {}
        },
        register: (options: Record<string, unknown>) => {
          registered.push(options)
          return () => {}
        },
      },
      locale: {
        register: () => () => {},
        bind: () => (key: string) => `translated:${key}`,
      },
      effect: (callback: () => unknown) => { const cleanup = callback(); if (typeof cleanup === 'function') disposers.push(cleanup as () => void) },
    })

    const section = registered.find((entry) => entry.name === 'settings.section')
    expect(section).toBeDefined()
    expect(section?.id).toBe('ratel-lumina')
    expect(section?.locale).toBe('settings.lumina')
    const label = section?.label as () => string
    expect(label()).toBe('translated:nav')
  })
})
