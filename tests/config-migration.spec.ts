import { describe, expect, it, vi } from 'vitest'
import {
  BRAND_MARKS, LEGACY_STORAGE_KEY, STORAGE_KEY, parseConfig, readConfig, writeConfig,
} from '../src/client/core/config.ts'

describe('sidebar brand mark migration', () => {
  it('defaults to the coral whale and keeps explicit marks even with an invalid accent', () => {
    expect(parseConfig(null)).toMatchObject({ brand: 'deepseek', brandMark: 'coral-whale' })
    expect(parseConfig(JSON.stringify({ version: 1, brand: 'unknown', brandMark: 'lumina' })))
      .toMatchObject({ brand: 'deepseek', brandMark: 'lumina' })
  })

  it.each([
    ['ratel', 'blue-whale'],
    ['deepseek', 'coral-whale'],
    ['unknown', 'coral-whale'],
  ])('uses the validated %s accent for missing or invalid marks', (brand, expected) => {
    for (const brandMark of [undefined, null, false, 'invalid']) {
      expect(parseConfig(JSON.stringify({ version: 1, brand, brandMark })).brandMark).toBe(expected)
    }
  })

  it('keeps the migrated mark when the accent changes and saves both while disabled', ({ onTestFinished }) => {
    const data = new Map([[LEGACY_STORAGE_KEY, JSON.stringify({ version: 1, brand: 'ratel', effects: { brand: false } })]])
    vi.stubGlobal('localStorage', { getItem: data.get.bind(data), setItem: data.set.bind(data) })
    onTestFinished(() => { vi.unstubAllGlobals() })
    const migrated = readConfig()
    expect(migrated).toMatchObject({ brandMark: 'blue-whale', effects: { brand: false } })
    expect(writeConfig({ ...migrated, brand: 'deepseek' })).toBe(true)
    expect(JSON.parse(data.get(STORAGE_KEY)!)).toMatchObject({ brand: 'deepseek', brandMark: 'blue-whale' })
    for (const brandMark of BRAND_MARKS) {
      for (const brand of ['deepseek', 'ratel'] as const) {
        const config = { ...migrated, brand, brandMark }
        expect(writeConfig(config)).toBe(true)
        expect(readConfig()).toEqual(config)
      }
    }
  })
})

describe('team workspace preferences', () => {
  it('adds team defaults to existing settings and rejects invalid fields independently', () => {
    const legacy = { version: 1, master: false, effects: { panelMotion: false, sendTransition: 'liquid' } }
    for (const extra of [{}, { teamWorkspace: 0, teamMotion: 'false', teamAutoOpen: 'sometimes' }]) {
      expect(parseConfig(JSON.stringify({ ...legacy, ...extra }))).toMatchObject({
        ...legacy, teamWorkspace: true, teamAutoOpen: 'smart', teamMotion: true,
      })
    }
  })
  it.each(['manual', 'smart', 'always'])('retains %s and motion choices while disabled', teamAutoOpen => {
    const stored = { version: 1, teamWorkspace: false, teamAutoOpen, teamMotion: false }
    expect(parseConfig(JSON.stringify(stored))).toMatchObject(stored)
  })
})

describe('independent navigation effect migration', () => {
  it('defaults status indicators independently of the old session motion switch', () => {
    expect(parseConfig(null).effects).toMatchObject({ sessionAwareness: true, sessionActivity: true })
    for (const sessionAwareness of [undefined, 'false', null, 0]) {
      const effects = { sessionActivity: false, sessionAwareness }
      expect(parseConfig(JSON.stringify({ version: 1, effects })).effects)
        .toMatchObject({ sessionActivity: false, sessionAwareness: true })
    }
  })
  it('keeps explicit status and motion preferences independent', () => {
    for (const sessionActivity of [true, false]) {
      const effects = { sessionActivity, sessionAwareness: false }
      expect(parseConfig(JSON.stringify({ version: 1, effects })).effects).toMatchObject(effects)
    }
  })
  it('preserves the old disabled navigation intent', () => {
    const config = parseConfig(JSON.stringify({version:1,effects:{sessionActivity:false,sendTransition:'ghost'}}))
    expect(config.effects.panelMotion).toBe(false)
    expect(config.effects.groupMotion).toBe(false)
    expect(config.effects.sendTransition).toBe('ghost')
  })
  it('retains explicit independent preferences over the legacy switch', () => {
    const config = parseConfig(JSON.stringify({version:1,effects:{sessionActivity:false,panelMotion:true,groupMotion:false}}))
    expect(config.effects.panelMotion).toBe(true)
    expect(config.effects.groupMotion).toBe(false)
    expect(config.effects.sessionActivity).toBe(false)
  })
})

describe('independent ribbon migration', () => {
  it('inherits a disabled composer effect from an older saved config', () => {
    const config = parseConfig(JSON.stringify({version:1,effects:{composerGlow:false}}))
    expect(config.effects.composerRibbon).toBe(false)
  })
  it('preserves an explicit ribbon preference independently', () => {
    const config = parseConfig(JSON.stringify({version:1,effects:{composerGlow:false,composerRibbon:true,hero:false}}))
    expect(config.effects.composerRibbon).toBe(true)
    expect(config.effects.composerGlow).toBe(false)
    expect(config.effects.hero).toBe(false)
  })
})

describe('rendering profile migration', () => {
  it('defaults only the missing performance field without resetting preferences', () => {
    const config = parseConfig(JSON.stringify({version:1,master:false,brand:'ratel',effects:{hero:false,sendTransition:'ghost'}}))
    expect(config.performance.profile).toBe('balanced')
    expect(config.master).toBe(false)
    expect(config.brand).toBe('ratel')
    expect(config.effects.hero).toBe(false)
    expect(config.effects.sendTransition).toBe('ghost')
  })
  it('accepts all rendering profiles and isolates invalid values', () => {
    for (const profile of ['performance', 'balanced', 'quality', 'ultra']) {
      expect(parseConfig(JSON.stringify({version:1,performance:{profile}})).performance.profile).toBe(profile)
    }
    for (const performance of [null, 120, {profile:'fast'}, {frameRate:120}]) {
      expect(parseConfig(JSON.stringify({version:1,performance,intensity:'vivid'}))).toMatchObject({performance:{profile:'balanced'},intensity:'vivid'})
    }
  })
})

describe('surface and selection preferences', () => {
  it('inherits disabled intentions, while explicit switches stay independent', () => {
    const legacy = parseConfig(JSON.stringify({version:1,effects:{panelMotion:false,press:false,sessionActivity:false}}))
    expect(legacy.effects).toMatchObject({dialogMotion:false,menuMotion:false,sessionSelection:false})
    const explicit = parseConfig(JSON.stringify({version:1,effects:{panelMotion:false,press:false,sessionActivity:false,dialogMotion:true,menuMotion:true,sessionSelection:true}}))
    expect(explicit.effects).toMatchObject({dialogMotion:true,menuMotion:true,sessionSelection:true})
  })
})
