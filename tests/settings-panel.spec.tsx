/**
 * @vitest-environment jsdom
 *
 * The settings page behaviour.
 *
 * The page is a staged form: edits land in a draft, the committed snapshot
 * stays untouched until the user saves, and "restore defaults" only changes
 * the draft. Asserting that separation is what keeps the page from silently
 * rewriting the user's settings on every click.
 */

import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { LuminaPanel } from '../src/client/panel/LuminaPanel.tsx'
import { DEFAULT_CONFIG, type LuminaConfig } from '../src/client/core/config.ts'

/** The container the page renders into. */
let container: HTMLDivElement
/** The React root owning the container. */
let root: Root

/**
 * Render the panel with a controlled store.
 *
 * @param initial - the committed snapshot the page starts from.
 * @returns the save calls the page made.
 */
function render(initial: LuminaConfig): LuminaConfig[] {
  const saves: LuminaConfig[] = []
  const copy = (key: string) => key
  act(() => {
    root.render(
      <LuminaPanel
        useSettings={() => initial}
        save={(config) => {
          saves.push(config)
          return config
        }}
        t={copy}
      />,
    )
  })
  return saves
}

/**
 * Find a checkbox by the label text next to it.
 *
 * @param title - the row title.
 * @returns the checkbox element.
 */
function switchFor(title: string): HTMLInputElement {
  const named = [...container.querySelectorAll<HTMLInputElement>('input[type="checkbox"]')].find(input => input.getAttribute('aria-label') === title)
  if (named) return named
  const row = [...container.querySelectorAll('label')].find((label) =>
    label.textContent?.includes(title),
  )
  const input = row?.querySelector('input[type="checkbox"]')
  if (!input) throw new Error(`no switch for ${title}`)
  return input as HTMLInputElement
}

/**
 * Click a button by its text.
 *
 * @param title - the button text.
 */
function clickButton(title: string): void {
  const button = [...container.querySelectorAll('button')].find((element) =>
    element.textContent?.trim().includes(title),
  )
  if (!button) throw new Error(`no button ${title}`)
  act(() => {
    button.dispatchEvent(new MouseEvent('click', { bubbles: true }))
  })
}

describe('settings panel', () => {
  beforeEach(() => {
    container = document.createElement('div')
    document.body.append(container)
    root = createRoot(container)
  })

  afterEach(() => {
    act(() => root.unmount())
    container.remove()
  })

  it('renders the master switch, every effect row and the five send modes', () => {
    render(DEFAULT_CONFIG)
    // The send transition is a mode selector, not a switch, so it has no checkbox.
    expect(container.querySelectorAll('input[type="checkbox"]').length).toBe(17)
    expect(container.textContent).toContain('effectBrand')
    expect(container.textContent).toContain('effectHero')
    expect(container.textContent).toContain('effectSendTransfer')
    expect(container.textContent).toContain('effectSessionActivity')
    for (const mode of ['transferModeOff', 'transferModeLiquid', 'transferModeFlow', 'transferModeDissolve', 'transferModeGhost']) {
      expect(container.textContent).toContain(mode)
    }
  })

  it('stages the team opening preference and moves focus with arrow keys', () => {
    const saves = render(DEFAULT_CONFIG)
    const group = container.querySelector('[role="radiogroup"][aria-label="teamAutoOpen"]')!
    const options = [...group.querySelectorAll<HTMLButtonElement>('[role="radio"]')]
    expect(options.map(option => option.textContent)).toEqual(['teamAutoOpen_manual', 'teamAutoOpen_smart', 'teamAutoOpen_always'])
    expect(options[1]?.getAttribute('aria-checked')).toBe('true')
    act(() => {
      options[1]!.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
    })
    expect(document.activeElement).toBe(options[2])
    expect(options[2]?.getAttribute('aria-checked')).toBe('true')
    expect(document.getElementById(group.getAttribute('aria-describedby')!)?.textContent).toBe('teamAutoOpenHint_always')
    expect(saves).toHaveLength(0)
    clickButton('cancel')
    expect(options[1]?.getAttribute('aria-checked')).toBe('true')
    clickButton('teamAutoOpen_manual')
    clickButton('save')
    expect(saves[0]).toMatchObject({ teamAutoOpen: 'manual', teamWorkspace: true, teamMotion: true })
  })

  it('disables the team controls without clearing their preferences or changing other effects', () => {
    const saves = render({ ...DEFAULT_CONFIG, teamAutoOpen: 'always' })
    const team = switchFor('teamWorkspace')
    const motion = switchFor('teamMotion')
    const options = container.querySelectorAll<HTMLButtonElement>('[data-lumina-team-settings] button')
    act(() => motion.click())
    expect(team.checked).toBe(true)
    expect(switchFor('effectPanelMotion').checked).toBe(true)
    act(() => team.click())
    expect(motion.disabled).toBe(true)
    expect([...options].every(option => option.disabled)).toBe(true)
    expect(options[2]?.getAttribute('aria-checked')).toBe('true')
    expect(saves).toHaveLength(0)
    clickButton('save')
    expect(saves[0]).toMatchObject({ teamWorkspace: false, teamMotion: false, teamAutoOpen: 'always', effects: DEFAULT_CONFIG.effects })
  })

  it('keeps an edit in the draft until the user saves', () => {
    const saves = render(DEFAULT_CONFIG)
    const master = switchFor('master')
    expect(master.checked).toBe(true)

    act(() => {
      master.click()
    })
    expect(master.checked).toBe(false)
    expect(saves.length).toBe(0)

    clickButton('save')
    expect(saves.length).toBe(1)
    expect(saves[0]?.master).toBe(false)
  })

  it('saves the ribbon independently from the entrance and composer rim', () => {
    const saves = render(DEFAULT_CONFIG)
    act(() => switchFor('effectComposerRibbon').click())
    clickButton('save')
    expect(saves[0]?.effects.composerRibbon).toBe(false)
    expect(saves[0]?.effects.hero).toBe(true)
    expect(saves[0]?.effects.composerGlow).toBe(true)
  })

  it('keeps the tool-motion switch independent and stages it until save', () => {
    const saves = render(DEFAULT_CONFIG)
    const toggle = switchFor('effectToolMotion')
    expect(toggle.checked).toBe(true)
    act(() => toggle.click())
    expect(saves).toHaveLength(0)
    clickButton('save')
    expect(saves[0]?.effects.toolMotion).toBe(false)
    expect(saves[0]?.effects.sendTransition).toBe('flow')
  })

  it('discards the draft on cancel', () => {
    const saves = render(DEFAULT_CONFIG)
    const master = switchFor('master')
    act(() => {
      master.click()
    })
    clickButton('cancel')
    expect(saves.length).toBe(0)
    expect(switchFor('master').checked).toBe(true)
  })

  it('restores the defaults into the draft without saving', () => {
    const saves = render({ ...DEFAULT_CONFIG, brand: 'deepseek', intensity: 'vivid' })
    clickButton('restoreDefaults')
    expect(saves.length).toBe(0)
    expect(switchFor('master').checked).toBe(DEFAULT_CONFIG.master)
  })

  it('switches the brand preset through the segmented control', () => {
    const saves = render(DEFAULT_CONFIG)
    const segments = [...container.querySelectorAll('.lumina-segment')]
    const ratel = segments.find((element) => element.textContent?.includes('brandRatel'))
    act(() => {
      ratel?.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    })
    clickButton('save')
    expect(saves[0]?.brand).toBe('ratel')
  })

  it('disables the effect switches while the master switch is off', () => {
    render(DEFAULT_CONFIG)
    const master = switchFor('master')
    act(() => {
      master.click()
    })
    expect(switchFor('effectBrand').disabled).toBe(true)
    expect(switchFor('teamWorkspace').disabled).toBe(true)
    expect(switchFor('teamMotion').disabled).toBe(true)
    expect(container.querySelectorAll('[data-lumina-team-settings] button:disabled')).toHaveLength(3)
  })
  it('stages the performance preset, saves it, and cancels later draft edits', () => {
    const saves = render(DEFAULT_CONFIG)
    clickButton('performance_ultra')
    expect(saves).toHaveLength(0)
    clickButton('save')
    expect(saves[0]?.performance.profile).toBe('ultra')
    clickButton('performance_performance')
    clickButton('cancel')
    expect(saves).toHaveLength(1)
    expect(container.querySelector('[role="radio"][aria-checked="true"].lumina-performance-choice')?.textContent).toBe('performance_balanced')
  })
  it('opens accessible budget details from the same parameters and dismisses them with Escape', () => {
    render(DEFAULT_CONFIG)
    const info = [...container.querySelectorAll<HTMLButtonElement>('.lumina-performance-choice')].find(button => button.textContent === 'performance_balanced')!
    act(() => info.focus())
    expect(container.querySelector('[role="tooltip"]')?.textContent).toContain('40 / 60 fps')
    expect(container.querySelector('[role="tooltip"]')?.textContent).toContain('1.6 MP')
    expect(info.getAttribute('aria-describedby')).toBe(container.querySelector('[role="tooltip"]')?.id)
    act(() => document.dispatchEvent(new KeyboardEvent('keydown', {key:'Escape',bubbles:true})))
    expect(container.querySelector('[role="tooltip"]')).toBeNull()
  })

})
