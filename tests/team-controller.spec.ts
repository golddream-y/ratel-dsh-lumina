// @vitest-environment jsdom
import { act, createElement, type ComponentProps } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createConfigStore, DEFAULT_CONFIG, type TeamAutoOpen } from '../src/client/core/config.ts'
import { KIND, TeamController, type TeamServices, type TeamTab } from '../src/client/team/controller.ts'
import { requestStatus, roster, visibleTasks, type Child, type SessionList } from '../src/client/team/model.ts'
import { installTeam } from '../src/client/team/install.ts'
import { teamSlots, TeamGlyph } from '../src/client/team/Workspace.tsx'
import { mainRequestCard } from '../src/client/adapter/targets.ts'

function source<T>(initial: T) {
  let value = initial
  const listeners = new Set<() => void>()
  return {
    getSnapshot: () => value,
    subscribe(fn: () => void) { listeners.add(fn); return () => listeners.delete(fn) },
    set(next: T) { value = next; for (const fn of listeners) fn() },
    listeners,
  }
}
const child = { id: 'api', mode: 'continuable', name: '开发' } as const
const nested = { id: 'test/?', mode: 'one-shot', label: '开发' } as const
function data(): SessionList {
  return {
    phase: 'ready',
    byId: {
      r: { running: true }, api: { parentId: 'r', running: true },
      [nested.id]: { parentId: 'api', running: false, projectionValues: { subagentTiming: { lastTurnCompleted: true } } },
    },
    projectionsBySession: {
      r: { state: 'ready', values: { subagentCatalog: [child, { id: 'ext', mode: 'external' }] } },
      api: { state: 'ready', values: { subagentCatalog: [nested, { id: 'r', mode: 'unknown' }] } },
      [nested.id]: { state: 'ready', values: { subagentCatalog: [] } },
    },
  }
}

function setup(mode: TeamAutoOpen = 'smart') {
  const mounted = source<string | undefined>('r')
  const store = createConfigStore()
  store.commit({ ...DEFAULT_CONFIG, teamAutoOpen: mode })
  const side = {
    mounted, isExpanded: vi.fn(() => false), active: vi.fn(() => ({ kind: 'guide' })),
    openTab: vi.fn(), close: vi.fn(), isFullscreen: () => false, toggleExpanded: vi.fn(),
    openTabs: source([{ sessionId: 'r', kind: 'guide', tabId: 'start' }]),
  }
  const host = {
    sidebarRight: side,
    sidebarRightTabs: { register: vi.fn<TeamServices['sidebarRightTabs']['register']>(() => vi.fn()), get: () => ({ canOpen: () => true }) },
    sessions: { list: source(data()) },
    locale: source({ active: 'zh' }), connection: { state: source('connected') },
  } satisfies TeamServices
  const abort = new AbortController()
  const tab = { visible: true, id: 'tab', actions: { openResource: vi.fn() }, signal: abort.signal } satisfies TeamTab
  const controller = new TeamController(host, store)
  const visit = () => { mounted.set('other'); mounted.set('r') }
  const observe = (value?: boolean) => controller.observe('r', value, document)
  return { mounted, side, store, host, controller, tab, abort, visit, observe }
}

beforeEach(() => {
  localStorage.clear()
  vi.spyOn(document, 'hasFocus').mockReturnValue(true)
})
afterEach(() => { vi.restoreAllMocks(); document.body.replaceChildren() })

describe('team activation', () => {
  function mountTeam(mode: TeamAutoOpen) {
    const { host, side, controller, tab, mounted, store } = setup(mode)
    const { TeamEntry, TeamBody } = teamSlots(controller)
    const container = document.createElement('div')
    document.body.append(container)
    const root = createRoot(container)
    const entry = () => container.querySelector<HTMLButtonElement>('[data-lumina-team-entry]')
    const render = ({ local = false, running = false, live, enabled = true, visible = false, failure, phase = 'ready' }: {
      local?: boolean; enabled?: boolean; visible?: boolean; failure?: string; phase?: string
      running?: boolean; live?: boolean
    } = {}) => {
      const catalog = [{ id: 'ext', mode: 'external' } as const, ...(local ? [child] : [])]
      const projections = { agentTeam: { enabled, tasks: [], failure }, subagentCatalog: catalog }
      const snapshot = host.sessions.list.getSnapshot()
      const list: SessionList = {
        phase,
        byId: { ...snapshot.byId, ext: { parentId: 'r', running: true }, api: { parentId: 'r', running } },
        projectionsBySession: { ...snapshot.projectionsBySession, r: { state: 'ready', values: projections } },
      }
      const statuses = new Map(live === undefined ? [] : [[child.id, { running: live }]] as const)
      const scope: ComponentProps<typeof TeamBody> = {
        sessionId: 'r',
        useSession: select => select({ openState: 'open', subagent: undefined, removed: false }),
        useSessions: select => select(list),
        useSessionStatus: select => select(statuses),
        useProjection: <K extends keyof typeof projections>(key: K): (typeof projections)[K] => projections[key],
        useTabInfo: () => ({ tab: { ...tab, visible } }),
      }
      act(() => root.render(createElement('div', null, createElement(TeamEntry, scope), createElement(TeamBody, scope))))
    }
    const dispose = () => { act(() => root.unmount()); controller.dispose() }
    return { entry, render, dispose, container, host, side, mounted, store }
  }

  it('offers a quiet, manual entry for empty themed roots only', () => {
    const { render, entry, side, store, mounted, dispose } = mountTeam('smart')
    try {
      Object.assign(store, { themed: true })
      render({ enabled: false })
      expect(entry()?.textContent).toBe('团队')
      expect(entry()?.hasAttribute('data-themed')).toBe(true)
      expect(entry()?.matches('[data-guide],[data-running],[data-shared]')).toBe(false)
      expect(side.openTab).not.toHaveBeenCalled()
      act(() => entry()!.click())
      expect(side.openTab).toHaveBeenCalledExactlyOnceWith(KIND)
      act(() => mounted.set('other'))
      expect(entry()).toBeNull()
      Object.assign(store, { themed: false })
      act(() => mounted.set('r'))
      expect(entry()).toBeNull()
    } finally { dispose() }
  })

  it('tracks the first local delegation before the shortcut is mounted, even with collaboration off', () => {
    const { render, entry, container, side, dispose } = mountTeam('smart')
    try {
      render({ enabled: false, visible: true })
      expect(entry()).toBeNull()
      expect(container.querySelector('[data-lumina-team-empty]')).not.toBeNull()
      expect(container.querySelector('[data-lumina-team-empty] [data-lt-signature]')?.textContent).toBe('Lumina')
      expect(side.openTab).not.toHaveBeenCalled()
      render({ local: true, enabled: false, visible: true })
      expect(side.openTab).toHaveBeenCalledExactlyOnceWith(KIND)
      expect(entry()).not.toBeNull()
      expect(entry()?.hasAttribute('data-themed')).toBe(false)
      expect(container.querySelector('[data-lumina-team-empty]')).toBeNull()
      expect(container.querySelectorAll('[data-lt-signature]')).toHaveLength(1)
      expect(container.querySelector('.lt-profile')).not.toBeNull()
      expect(container.querySelector('.lt-tasks')).toBeNull()
      render({ local: true, visible: true })
      expect(container.querySelector('.lt-tasks')).not.toBeNull()
      expect(side.openTab).toHaveBeenCalledOnce()
      render({ local: true })
      expect(entry()?.dataset.guide).not.toBe('true')
    } finally {
      dispose()
    }
  })

  it('guides an enabled team without members until the panel actually becomes visible', () => {
    const { render, entry, side, mounted, host, dispose } = mountTeam('manual')
    try {
      render({ enabled: false })
      render()
      expect(entry()?.dataset.guide).toBe('true')
      expect(entry()?.dataset.running).toBeUndefined()
      expect(entry()?.title).toContain('团队协作已启用')
      expect(entry()?.getAttribute('aria-label')).toContain('团队协作已启用')
      expect(side.openTab).not.toHaveBeenCalled()
      act(() => entry()!.click())
      expect(side.openTab).toHaveBeenCalledExactlyOnceWith(KIND)
      expect(entry()?.dataset.guide).toBe('true')
      render({ visible: true })
      expect(entry()?.dataset.guide).not.toBe('true')
      render()
      expect(entry()?.dataset.guide).not.toBe('true')
      act(() => mounted.set('other'))
      expect(entry()).toBeNull()
      act(() => mounted.set('r'))
      act(() => host.connection.state.set('disconnected'))
      act(() => host.connection.state.set('connected'))
      expect(entry()).not.toBeNull()
      expect(entry()?.dataset.guide).not.toBe('true')
      render({ enabled: false })
      render()
      expect(entry()?.dataset.guide).toBe('true')
      expect(side.openTab).toHaveBeenCalledOnce()
    } finally {
      dispose()
    }
  })

  it.each([false, true])('keeps the running indicator after viewing and collapsing the board (shared: %s)', enabled => {
    const { render, entry, host, side, dispose } = mountTeam('manual')
    try {
      const work = { local: true, enabled, running: true }
      render(work)
      expect(entry()?.dataset.running).toBe('true')
      expect(entry()?.dataset.guide).toBe('true')
      expect(entry()?.title).toContain('1 个子智能体运行中')
      expect(side.openTab).not.toHaveBeenCalled()
      render({ ...work, visible: true })
      expect(entry()?.dataset.guide).toBeUndefined()
      expect(entry()?.dataset.running).toBe('true')
      render(work)
      expect(entry()?.dataset.guide).toBeUndefined()
      expect(entry()?.dataset.running).toBe('true')
      act(() => host.connection.state.set('disconnected'))
      expect(entry()?.dataset.running).toBeUndefined()
      act(() => host.connection.state.set('connected'))
      expect(entry()?.dataset.guide).toBeUndefined()
      expect(entry()?.dataset.running).toBe('true')
      render({ ...work, running: false })
      expect(entry()).not.toBeNull()
      expect(entry()?.dataset.running).toBeUndefined()
      expect(entry()?.dataset.guide).toBeUndefined()
      if (!enabled) {
        render(work)
        expect(entry()?.dataset.guide).toBe('true')
        expect(entry()?.dataset.running).toBe('true')
      }
    } finally {
      dispose()
    }
  })

  it('keeps one running wave across panel and count changes, separate from the invitation', () => {
    const { render, entry, host, store, dispose } = mountTeam('manual')
    const wave = () => entry()?.querySelector('[data-lt-wave]')
    try {
      render()
      expect(entry()?.querySelector('span')).not.toBeNull()
      expect(wave()).toBeNull()
      const work = { local: true, running: true }
      render(work)
      const first = wave()
      expect(first?.getAttribute('aria-hidden')).toBe('true')
      expect(entry()?.querySelector('span')).toBeNull()
      render({ ...work, visible: true })
      expect(wave()).toBe(first)
      const list = host.sessions.list.getSnapshot()
      host.sessions.list.set({ ...list, byId: { ...list.byId, [nested.id]: { parentId: child.id, running: true } } })
      render(work)
      expect(entry()?.title).toContain('2 个子智能体运行中')
      expect(wave()).toBe(first)
      act(() => store.commit({ ...store.getSnapshot(), teamMotion: false }))
      expect(wave()).toBeNull()
      expect(entry()?.dataset.running).toBe('true')
      expect(entry()?.dataset.motion).toBeUndefined()
      act(() => store.commit({ ...store.getSnapshot(), teamMotion: true }))
      expect(wave()).not.toBeNull()
      host.sessions.list.set(list)
      render({ local: true, running: false })
      expect(wave()).toBeNull()
      expect(entry()?.dataset.running).toBeUndefined()
    } finally {
      dispose()
    }
  })

  it('uses live local activity over stale summaries, excluding the lead and external agents', () => {
    const { render, entry, host, dispose } = mountTeam('manual')
    try {
      const local = { local: true, enabled: false }
      render({ enabled: false })
      expect(entry()).toBeNull()
      render(local)
      expect(entry()).not.toBeNull()
      expect(entry()?.dataset.running).toBeUndefined()
      expect(entry()?.dataset.guide).toBeUndefined()
      render({ ...local, running: true, phase: 'loading' })
      expect(entry()?.dataset.running).toBeUndefined()
      render({ ...local, live: true })
      expect(entry()?.dataset.running).toBe('true')
      expect(entry()?.dataset.guide).toBe('true')
      render({ ...local, running: true, live: false })
      expect(entry()?.dataset.running).toBeUndefined()
      expect(entry()?.dataset.guide).toBeUndefined()
      const list = host.sessions.list.getSnapshot()
      host.sessions.list.set({ ...list, byId: { ...list.byId, [nested.id]: { parentId: child.id, running: true } } })
      render(local)
      expect(entry()?.dataset.running).toBe('true')
      expect(entry()?.title).toContain('1 个子智能体运行中')
      render({ ...local, live: true })
      expect(entry()?.getAttribute('aria-label')).toContain('2 个子智能体运行中')
    } finally {
      dispose()
    }
  })

  it('requires confirmed activity or collaboration and retains the static guide with team motion off', () => {
    const { render, entry, host, store, side, dispose } = mountTeam('manual')
    try {
      store.commit({ ...store.getSnapshot(), teamMotion: false })
      render({ local: true, enabled: false })
      expect(entry()).not.toBeNull()
      expect(entry()?.dataset.guide).not.toBe('true')
      render({ phase: 'loading' })
      expect(entry()?.dataset.guide).not.toBe('true')
      render({ failure: 'unavailable' })
      expect(entry()?.dataset.guide).not.toBe('true')
      render()
      expect(entry()?.dataset.guide).toBe('true')
      expect(entry()?.querySelector('span')).toBeNull()
      act(() => host.connection.state.set('disconnected'))
      expect(entry()?.dataset.guide).not.toBe('true')
      act(() => host.connection.state.set('connected'))
      expect(entry()?.dataset.guide).toBe('true')
      render({ local: true, running: true })
      expect(entry()?.dataset.running).toBe('true')
      expect(side.openTab).not.toHaveBeenCalled()
    } finally {
      dispose()
    }
  })

  it('keeps the hint on failure and clears it when the native guide opens the board', () => {
    const { render, entry, side, dispose } = mountTeam('manual')
    try {
      render()
      side.openTab.mockImplementationOnce(() => { throw new Error('busy') })
      act(() => entry()!.click())
      expect(entry()?.dataset.guide).toBe('true')
      expect(entry()?.title).toContain('重试')
      render({ visible: true })
      expect(entry()?.dataset.guide).toBeUndefined()
      expect(entry()?.title).toContain('团队协作已启用')
    } finally {
      dispose()
    }
  })

  it('ignores boot history and consumes a simultaneous first member/task only once', () => {
    const { controller, observe, side, mounted, visit } = setup()
    observe()
    observe(false)
    observe(true)
    expect(controller.entering('r')).toBe(true)
    observe(true)
    observe(false)
    observe(true)
    visit()
    observe(true)
    expect(side.openTab).toHaveBeenCalledExactlyOnceWith(KIND)
    mounted.set('history')
    controller.observe('history', true, document)
    expect(side.openTab).toHaveBeenCalledTimes(1)
    controller.dispose()
    expect(mounted.listeners.size).toBe(0)
  })

  it('does not steal an occupied panel or replay suppressed events', () => {
    for (const reason of ['typing', 'other tab', 'narrow', 'unfocused', 'reconnecting']) {
      const { observe, side, controller } = setup()
      observe(false)
      if (reason === 'typing') document.body.appendChild(document.createElement('textarea')).focus()
      if (reason === 'other tab') side.active.mockReturnValue({ kind: 'terminal' })
      if (reason === 'narrow') vi.spyOn(window, 'innerWidth', 'get').mockReturnValue(600)
      if (reason === 'unfocused') vi.mocked(document.hasFocus).mockReturnValue(false)
      if (reason === 'reconnecting') observe()
      observe(true)
      document.body.replaceChildren()
      vi.restoreAllMocks()
      vi.spyOn(document, 'hasFocus').mockReturnValue(true)
      side.active.mockReturnValue({ kind: 'guide' })
      observe(true)
      expect(side.openTab, reason).not.toHaveBeenCalled()
      controller.dispose()
    }
  })

  it('keeps manual mode manual, including after a configuration change', () => {
    const { observe, side, store, controller } = setup('manual')
    observe(false)
    observe(true)
    store.commit(DEFAULT_CONFIG)
    observe(true)
    expect(side.openTab).not.toHaveBeenCalled()
    controller.open('r')
    expect(side.openTab).toHaveBeenCalledOnce()
    controller.dispose()
  })

  it('allows the empty, auto-focused main composer but never interrupts IME or a draft', () => {
    for (const variant of ['empty', 'composing', 'draft', 'other root']) {
      const { controller, side, observe } = setup()
      document.body.innerHTML = `<div data-conversation-session="${variant === 'other root' ? 'another' : 'r'}">
        <div data-input-scroll><div data-composer-input tabindex="0" contenteditable="true"></div>
        ${variant === 'draft' ? '' : '<div data-composer-placeholder></div>'}</div></div>`
      const editor = document.querySelector<HTMLElement>('[data-composer-input]')!
      editor.focus()
      observe(false)
      if (variant === 'composing') editor.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true }))
      observe(true)
      expect(side.openTab).toHaveBeenCalledTimes(variant === 'empty' ? 1 : 0)
      expect(document.activeElement).toBe(editor)
      controller.dispose()
    }
  })

  it('honors deliberate dismissal across visits, even with always selected', () => {
    const { observe, controller, tab, abort, visit, side } = setup('always')
    observe(true)
    expect(side.openTab).toHaveBeenCalledOnce()
    controller.view('r', tab).task = 't'
    expect(controller.view('r', tab).task).toBe('t')
    controller.hidden('r')
    visit()
    observe(true)
    expect(side.openTab).toHaveBeenCalledOnce()
    controller.open('r')
    visit()
    observe(true)
    expect(side.openTab).toHaveBeenCalledTimes(3)
    abort.abort()
    visit()
    observe(true)
    expect(side.openTab).toHaveBeenCalledTimes(3)
    controller.dispose()
  })

  it('keeps registrations stable for visual preferences and closes only Lumina tabs on disable', () => {
    // jsdom's stylesheet parser does not support Chromium container queries.
    // Keep the real registration and teardown, but skip parsing the styles here.
    const append = document.head.append.bind(document.head)
    vi.spyOn(document.head, 'append').mockImplementation((...nodes) => {
      for (const n of nodes) if (n instanceof HTMLStyleElement) n.type = 'text/plain'
      append(...nodes)
    })
    const { host, side, store, controller } = setup()
    controller.dispose()
    side.openTabs.set([...side.openTabs.getSnapshot(), { sessionId: 'r', kind: KIND, tabId: 'team' }])
    const slots = { register: vi.fn(() => vi.fn()), inject: vi.fn(() => vi.fn()) }
    const dispose = installTeam({ inject: (_, cb) => cb({ ...host, slots, effect: fn => fn() }) }, store)
    expect(slots.register).toHaveBeenCalledTimes(2)
    const registration = host.sidebarRightTabs.register.mock.calls[0]![0]
    const guide = registration.guide[0]!
    expect(registration.kind).toBe(KIND)
    expect(guide).toMatchObject({ id: 'team', order: 35, icon: TeamGlyph })
    expect(guide.title()).toBe('Agent 团队')
    host.locale.set({ active: 'en' })
    expect(guide.title()).toBe('Agent team')
    expect(guide.description()).toContain('members')
    store.commit({ ...store.getSnapshot(), teamMotion: false })
    expect(slots.register).toHaveBeenCalledTimes(2)
    store.commit({ ...store.getSnapshot(), teamWorkspace: false })
    expect(side.close).toHaveBeenCalledExactlyOnceWith('team')
    expect(document.querySelector('[data-effect="team-workspace"]')).toBeNull()
    store.commit(DEFAULT_CONFIG)
    expect(slots.register).toHaveBeenCalledTimes(4)
    dispose()
    expect(side.mounted.listeners.size).toBe(0)
  })
})

describe('host team projection', () => {
  it('opens local child chats without shared tasks and rejects a stale cross-session link', () => {
    const { host, controller, tab, mounted } = setup()
    const list = data()
    host.sessions.list.set({ ...list, projectionsBySession: {
      ...list.projectionsBySession,
      r: { state: 'ready', values: { agentTeam: { enabled: false, tasks: [] }, subagentCatalog: [child] } },
    } })
    const address = roster('r', [child], list, new Map(), undefined, true).addresses.get(child.id)!
    expect(controller.openChild('r', tab, address)).toBe(true)
    mounted.set('other')
    expect(controller.openChild('r', tab, address)).toBe(false)
    expect(tab.actions.openResource).toHaveBeenCalledOnce()
    controller.dispose()
  })

  it('locates only the matching live request of the main conversation, without activating it', () => {
    document.body.innerHTML = `<div data-conversation-session="other"><div data-question-key="q"></div></div>
      <div data-conversation-session="r">
        <div data-sidebar-chat><div data-question-key="q"></div></div>
        <div hidden><div data-question-key="q"></div></div>
        <div data-approval-key="q"></div><div data-question-key="q" id="actual"><button>Submit</button></div>
      </div>`
    expect(mainRequestCard(document, 'r', 'question', 'q')).toBe(document.getElementById('actual'))
    expect(mainRequestCard(document, 'r', 'plan-review', 'q')).toBeUndefined()
    expect(mainRequestCard(document, 'r', 'question', 'old')).toBeUndefined()
    expect(document.activeElement).toBe(document.body)
    document.body.replaceChildren()
  })

  it('resolves direct parents and distinct names, stops cycles and rechecks addresses on click', () => {
    const { host, controller, tab } = setup()
    const list = data()
    const graph = roster('r', list.projectionsBySession.r?.values.subagentCatalog, list, new Map(), 'approval', true)
    expect(graph.members.map(m => m.status)).toEqual(['approval', 'running', 'unknown', 'done'])
    expect(graph.addresses.has('ext')).toBe(false)
    const address = graph.addresses.get(nested.id)!
    expect(controller.openChild('r', tab, address)).toBe(true)
    expect(tab.actions.openResource).toHaveBeenCalledWith('dsh-resource://subagentchat/session/test%2F%3F?parent=api&mode=one-shot', { preferNewPane: true })
    host.sessions.list.set({ ...list, projectionsBySession: {} })
    expect(controller.openChild('r', tab, address)).toBe(false)
    expect(tab.actions.openResource).toHaveBeenCalledOnce()
    controller.dispose()
  })

  it('offers retry only for reachable failed catalogs and rejects a reparented member', () => {
    const { host, controller, tab } = setup()
    const list = data()
    const direct = list.projectionsBySession.r!.values.subagentCatalog
    const address = roster('r', direct, list, new Map(), undefined, true).addresses.get('api')!
    const broken = { ...list, projectionsBySession: { ...list.projectionsBySession, api: { state: 'error', values: {} } } }
    const result = roster('r', direct, broken, new Map(), undefined, true)
    expect(result.failed).toEqual(['api'])
    expect(result.addresses.has('api')).toBe(false)
    const moved = { ...list.byId, api: { parentId: 'another' } }
    const conflicted = roster('r', direct, { ...broken, byId: moved }, new Map(), undefined, true)
    expect(conflicted.failed).toEqual([])
    expect(conflicted.members.find(member => member.id === 'api')?.parentId).toBeUndefined()
    host.sessions.list.set({ ...list, byId: moved })
    expect(controller.openChild('r', tab, address)).toBe(false)
    expect(tab.actions.openResource).not.toHaveBeenCalled()
    controller.dispose()
  })

  it('opens a third-level member through catalogs when an intermediate summary is missing', () => {
    const { host, controller, tab } = setup()
    const list = data()
    const leaf: Child = { id: 'leaf', mode: 'one-shot' }
    const byId = { ...list.byId }
    delete byId[nested.id]
    const live: SessionList = { ...list, byId, projectionsBySession: {
      ...list.projectionsBySession,
      [nested.id]: { state: 'ready', values: { subagentCatalog: [leaf] } },
    } }
    const address = roster('r', live.projectionsBySession.r?.values.subagentCatalog, live, new Map(), undefined, true)
      .addresses.get(leaf.id)!
    host.sessions.list.set(live)
    expect(controller.openChild('r', tab, address)).toBe(true)
    expect(tab.actions.openResource).toHaveBeenCalledWith(
      'dsh-resource://subagentchat/session/leaf?parent=test%2F%3F&mode=one-shot', { preferNewPane: true },
    )
    controller.dispose()
  })

  it('filters deleted tasks, expired approvals and historical questions', () => {
    const task = { id: 'one', subject: '分析', status: 'pending', blockedBy: [] } as const
    expect(visibleTasks({ enabled: true, tasks: [task, { status: 'deleted' }] })).toEqual([task])
    const request = { kind: 'plan-review', getSnapshot: () => ({ closed: false, channel: 'waterfall', state: 'open' }) }
    expect(requestStatus({ kind: 'approval', answerable: false })).toBeUndefined()
    expect(requestStatus({ ...request, review: [] })).toBeUndefined()
    expect(requestStatus(request)).toBe('review')
    expect(requestStatus({ kind: 'question', getSnapshot: () => ({ closed: false, channel: 'rpc', state: 'continued' }) })).toBe('continued')
  })
})
