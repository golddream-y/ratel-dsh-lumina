/** @vitest-environment jsdom */
import { act, type ComponentProps } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MemberGraph } from '../src/client/team/MemberGraph.tsx'
import type { TeamMember } from '../src/client/team/model.ts'

const initial: TeamMember[] = [
  { id: 'root', name: '主 Agent', status: 'approval' },
  { id: 'a', parentId: 'root', name: '接口', status: 'running' },
  { id: 'b', parentId: 'root', name: '测试', status: 'done' },
]
const reviewer: TeamMember = { id: 'c', parentId: 'root', name: '审查', status: 'idle' }

describe('Member relationship graph', () => {
  let host: HTMLDivElement
  let root: Root
  const select = vi.fn()
  const cancel = vi.fn()
  const animate = vi.fn((_frames: PropertyIndexedKeyframes, _options: KeyframeAnimationOptions) => ({ cancel }))
  const oldAnimate = Object.getOwnPropertyDescriptor(Element.prototype, 'animate')
  const render = (members: TeamMember[], props: Partial<ComponentProps<typeof MemberGraph>> = {}) => {
    act(() => root.render(<MemberGraph members={members} locale="zh" onSelect={select}
      motion entering={false} {...props}/>))
  }
  const find = (selector: string) => host.querySelector<HTMLElement>(selector)!

  beforeEach(() => {
    host = document.createElement('div')
    document.body.append(host)
    root = createRoot(host)
    vi.spyOn(document, 'hasFocus').mockReturnValue(true)
    Object.defineProperty(Element.prototype, 'animate', { value: animate, configurable: true })
  })
  afterEach(() => {
    act(() => root.unmount())
    host.remove()
    if (oldAnimate) Object.defineProperty(Element.prototype, 'animate', oldAnimate)
    else Reflect.deleteProperty(Element.prototype, 'animate')
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
    vi.clearAllMocks()
  })

  it('uses actual parent ids for nested branches and never guesses the parent of an unloaded record', () => {
    render(initial.slice(0,1))
    expect(host.querySelectorAll('button')).toHaveLength(1)
    expect(find('[data-lm-wires]')).toBeNull()
    render([...initial, { id: 'nested', parentId: 'b', name: '接口', status: 'running' },
      { id: 'orphan', parentId: 'missing', name: '接口', status: 'unknown' }], { motion: false })
    expect(host.querySelectorAll('[data-lm-wires]')).toHaveLength(2)
    expect(host.querySelectorAll('[data-lm-halo]')).toHaveLength(1)
    expect(find('[data-lm-root] [data-lm-halo=linked]')).not.toBeNull()
    expect(find('[data-lm-port=nested]')).toBeNull()
    const nested = find('[data-lm-node=nested]')
    expect(nested.closest('[data-lm-family]')?.querySelector('[data-lm-parent]')?.getAttribute('data-lm-node')).toBe('b')
    expect(find('[data-lm-node=orphan]').closest('[data-lm-family]')?.querySelector('svg[data-lm-wires]')).toBeNull()
    expect(host.querySelectorAll('[data-lm-silk]')).toHaveLength(2)
    const ids = [...host.querySelectorAll('[id]')].map(el => el.id)
    expect(new Set(ids).size).toBe(ids.length)
    nested.click()
    expect(select).toHaveBeenCalledWith('nested')
    expect(animate).not.toHaveBeenCalled()
  })

  it('distinguishes joining from starting work and keeps the existing sweep and keyboard focus', () => {
    render(initial)
    const sweep = find('[data-lm-sweep]')
    const active = find('[data-lm-node=a]')
    active.focus()
    expect(animate).not.toHaveBeenCalled()
    render([...initial, reviewer])
    expect(animate.mock.calls.map(([, o]) => [o.duration, o.delay])).toEqual([[320,95],[200,215],[200,215]])
    expect(document.activeElement).toBe(active)
    expect(find('[data-lm-sweep]')).toBe(sweep)
    expect(host.querySelectorAll('[data-lm-silk]')).toHaveLength(1)
    expect(find('[data-lm-node=c]').textContent).toContain('空闲')
    render([...initial, { ...reviewer, status: 'running' }], { selected: 'c' })
    expect(host.querySelectorAll('[data-lm-silk]')).toHaveLength(2)
    expect(find('[data-lm-node=c]').getAttribute('aria-pressed')).toBe('true')
    expect(find('[data-lm-sweep]')).toBe(sweep)
    // The outgoing light precedes the member echo; existing members stay in place.
    expect(animate).toHaveBeenCalledTimes(5)
    expect(animate.mock.contexts.at(-2)).toBe(find('[data-lm-port=c]'))
    expect(animate.mock.calls.at(-2)?.[1]).toMatchObject({ duration: 335, delay: 64 })
    expect(animate.mock.contexts.at(-1)).toBe(find('[data-lm-node=c] [data-lm-wave]'))
    expect(animate.mock.calls.at(-1)?.[1]).toMatchObject({ duration: 500, delay: 424 })
  })

  it('leaves a folded surface at rest and reverses the same light mask on rapid status changes', () => {
    const resting = initial.map(m => ({ ...m, status: 'done' as const }))
    render(resting, { selected: 'a' })
    const mask = find('[data-lm-branch=a] [data-lm-fill]')
    const surface = find('[data-lm-branch=a] [data-lm-rest]')
    expect(mask).not.toBeNull()
    expect(surface).not.toBeNull()
    expect(find('[data-lm-sweep]')).toBeNull()
    expect(find('[data-lm-silk]')).toBeNull()
    render(initial)
    expect(find('[data-lm-branch=a] [data-lm-fill]')).toBe(mask)
    expect(find('[data-lm-branch=a] [data-lm-silk]')).not.toBeNull()
    expect(find('[data-lm-branch=b] [data-lm-sweep]')).toBeNull()
    render(resting)
    expect(find('[data-lm-branch=a] [data-lm-rest]')).toBe(surface)
    expect(find('[data-lm-branch=a] [data-lm-fill]')).toBe(mask)
    expect(find('[data-lm-sweep]')).toBeNull()
    expect(animate.mock.calls.map(([, o]) => o.duration)).toEqual([335, 500, 280])
    expect(find('[data-lm-port]')).toBeNull()
    render(resting, { selected: 'b' })
    expect(animate).toHaveBeenCalledTimes(3)
  })

  it('keeps the same halo through handoffs without changing the lead status or replaying launches', () => {
    const lead = { ...initial[0]!, status: 'running' as const }
    render([lead])
    const layers = () => [...host.querySelectorAll('[data-lm-veil]')]
    const [silk, sheen] = layers()
    expect(silk).toBeDefined()
    expect(sheen).toBeDefined()
    expect(find('[data-lm-halo=active]')).not.toBeNull()
    render([lead, initial[1]!])
    expect(animate.mock.contexts).toContain(find('[data-lm-port=a]'))
    render(initial)
    expect(find('[data-lm-halo=linked]')).not.toBeNull()
    expect(find('[data-lm-root]').textContent).toContain('待审批')
    expect(layers()[0]).toBe(silk)
    expect(layers()[1]).toBe(sheen)
    animate.mockClear()
    render([...initial], { selected: 'root' })
    expect(animate).not.toHaveBeenCalled()
    render([initial[0]!, initial[2]!])
    expect(find('[data-lm-halo=rest]')).not.toBeNull()
    expect(find('[data-lm-port]')).toBeNull()
  })

  it('does not replay branch transitions when the view regains focus or motion is re-enabled', () => {
    render(initial)
    window.dispatchEvent(new Event('blur'))
    render([initial[0]!, { ...initial[1]!, status: 'idle' }, initial[2]!])
    window.dispatchEvent(new Event('focus'))
    render(initial, { motion: false })
    render(initial)
    expect(animate).not.toHaveBeenCalled()
    expect(find('[data-lm-playing]')).not.toBeNull()
  })

  it('caps the stagger, cancels on blur and does not replay updates received offscreen', () => {
    const members = [...initial, ...Array.from({ length: 4 }, (_, i) => ({ ...reviewer, id: 'r'+i }))]
    render(members, { entering: true })
    const starts = animate.mock.calls.map(([, o]) => o).filter(o => o.duration === 320)
    expect(starts.map(o => o.delay)).toEqual([240,290,340,390,390,390])
    window.dispatchEvent(new Event('blur'))
    expect(cancel).toHaveBeenCalledTimes(animate.mock.calls.length)
    expect(find('[data-lm-playing]')).toBeNull()
    animate.mockClear()
    render([...members,reviewer])
    window.dispatchEvent(new Event('focus'))
    render([...members,reviewer])
    expect(find('[data-lm-playing]')).not.toBeNull()
    expect(animate).not.toHaveBeenCalled()
  })

  it('leaves state and static silk accessible under reduced motion', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() }))
    render(initial, { entering: true, locale: 'en' })
    expect(find('[data-lm-node=a]').textContent).toContain('Running')
    expect(find('[data-lm-playing]')).toBeNull()
    expect(find('[data-lm-silk]')).not.toBeNull()
    expect(animate).not.toHaveBeenCalled()
  })
})
