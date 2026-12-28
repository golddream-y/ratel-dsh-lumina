/** @vitest-environment jsdom */
import { act, type ComponentProps } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Board, type BoardView } from '../src/client/team/Board.tsx'
import type { TeamMember, TeamTask } from '../src/client/team/model.ts'

const members: TeamMember[] = [
  { id: 'r', name: '主 Agent', status: 'approval' },
  { id: 'a', parentId: 'r', name: '开发', status: 'running' },
  { id: 'b', parentId: 'r', name: '开发', status: 'idle' },
]
const tasks: TeamTask[] = [
  { id: 'one', subject: '接口', ownerId: 'a', description: '接口说明', status: 'in_progress', blockedBy: [] },
  { id: 'two', subject: '下载', status: 'pending', ready: false, blockedBy: ['one'] },
  { id: 'three', subject: '验证', status: 'pending', ready: false, blockedBy: ['one', 'two'] },
  { id: 'other', subject: '独立任务', status: 'completed', ownerId: 'r', blockedBy: [] },
]

describe('team workspace', () => {
  let root: Root
  let host: HTMLDivElement
  let view: BoardView
  const open = vi.fn(), back = vi.fn()
  const render = (props: Partial<ComponentProps<typeof Board>> = {}) => {
    act(() => root.render(<Board view={view} members={members} tasks={tasks} motion={false}
      stale={false} partial={false} entering={false} locale="zh" openMember={open} goToRoot={back} {...props} />))
  }
  const get = (selector: string) => host.querySelector<HTMLElement>(selector)!
  const all = (selector: string) => [...host.querySelectorAll<HTMLElement>(selector)]
  const identity = (element: HTMLElement) => ({
    tone: element.dataset.lmTone,
    mark: element.querySelector('.lumina-whale-body') ? 'whale'
      : element.querySelector('[data-lm-mark] > svg > path')?.getAttribute('d'),
  })
  const click = (selector: string, i = 0) => act(() => all(selector)[i]!.click())
  beforeEach(() => {
    view = {}
    host = document.createElement('div')
    document.body.appendChild(host)
    root = createRoot(host)
  })
  afterEach(() => {
    act(() => root.unmount())
    host.remove()
    vi.clearAllMocks()
  })

  it('identifies Lumina outside the session heading and live status in both layouts', () => {
    const rootTitle = '调用 Agent 团队试用'
    render({ shared: false, rootTitle, motion: true })
    const signature = get('[data-lt-signature]')
    expect(signature.textContent).toBe('Lumina')
    expect(signature.title).toBe('由流光（Ratel Lumina）提供')
    expect(signature.querySelector('[data-lumina-mark="lumina"] svg')).not.toBeNull()
    expect(signature.querySelector('.lumina-ring-periodic')).toBeNull()
    expect(signature.closest('h1, button, [role="status"]')).toBeNull()
    expect(get('h1').title).toBe(rootTitle)
    render({ locale: 'en', shared: true, rootTitle })
    click('.lt-toggle button', 1)
    expect(all('[data-lt-signature]')).toHaveLength(1)
    expect(get('[data-lt-signature]').getAttribute('aria-label')).toBe('Provided by Ratel Lumina')
    expect(get('h1').title).toBe(rootTitle)
  })

  it('replaces both panes only for an empty dependency view, then shows even an independent task', () => {
    render({ tasks: [] })
    expect(get('.lt-empty-tasks')).toBeNull()
    click('[data-lm-node=a]')
    expect(get('.lt-note').textContent).toBe('暂无负责的任务')
    click('.lt-toggle button', 1)
    expect(view.person).toBeUndefined()
    expect(get('.lt-empty-tasks h2').textContent).toBe('暂无共享任务')
    expect(get('.lt-empty-tasks img').getAttribute('alt')).toBe('')
    expect(get('.lt-split, .lt-tasks, .lt-diagram')).toBeNull()
    expect(get('.lt-alert').textContent).toContain('待审批')
    const active = all('.lt-toggle button')[1]!
    active.focus()
    render({ tasks: [tasks[3]!] })
    expect(document.activeElement).toBe(active)
    expect(get('.lt-empty-tasks')).toBeNull()
    expect(get('.lt-job strong').textContent).toBe('独立任务')
    expect(get('.lt-row strong').textContent).toBe('独立任务')
    click('.lt-job')
    expect(get('.lt-row').getAttribute('aria-expanded')).toBe('true')
    render({ tasks: [], locale: 'en' })
    expect(get('.lt-empty-tasks h2').textContent).toBe('No shared tasks yet')
    expect(view.task).toBeUndefined()
    render({ tasks: [], stale: true })
    expect(get('.lt-empty-tasks, .lt-split')).toBeNull()
    expect(host.textContent).toContain('同步中断')
    render({ tasks: [], shared: false })
    expect(get('.lt-profile')).not.toBeNull()
    expect(get('.lt-empty-tasks')).toBeNull()
  })

  it('shows local members and native navigation without exposing retained tasks', () => {
    const local = members.map(m => m.id === 'a' ? { ...m, description: '检查权限范围' } : m)
    render({ shared: false, members: local })
    expect(get('.lt-toggle, .lt-tasks, .lt-diagram')).toBeNull()
    expect(all('.lt-summary strong').map(s => s.textContent)).toEqual(['主 Agent', '开发', '开发'])
    expect(all('.lt-summary small').map(s => s.textContent)).toEqual(['待审批', '运行中', '空闲'])
    expect(get('.lt-profile').textContent).toContain('检查权限范围')
    expect(all('.lt-profile .lt-link')).toHaveLength(3)
    expect(host.textContent).not.toContain('接口')
    click('.lt-alert')
    expect(back).toHaveBeenCalledOnce()
    click('[data-lm-node=a]')
    expect(all('.lt-summary')).toHaveLength(1)
    expect(get('.lt-profile').textContent).toContain('运行中')
    expect(get('.lt-profile').textContent).toContain('检查权限范围')
    expect(host.textContent).not.toContain('暂无负责的任务')
    click('.lt-profile .lt-link')
    expect(open).toHaveBeenCalledWith('a')
    click('[data-lm-node=r]')
    click('.lt-profile .lt-link')
    expect(back).toHaveBeenCalledTimes(2)
    expect(open).toHaveBeenCalledOnce()
  })

  it('keeps graph and list identities in sync through filtering, activity changes and new arrivals', () => {
    render({ shared: false })
    const lead = identity(get('[data-lm-node=r]'))
    const a = identity(get('[data-lm-node=a]'))
    const b = identity(get('[data-lm-node=b]'))
    expect(lead).toEqual({ tone: 'lead', mark: 'whale' })
    expect(a.tone).not.toBe(b.tone)
    expect(a.mark).not.toBe(b.mark)
    expect(all('.lt-summary [data-lm-badge]').map(identity)).toEqual([lead, a, b])

    click('[data-lm-node=b]')
    expect(identity(get('.lt-summary [data-lm-badge]'))).toEqual(b)
    const joined = Array.from({ length: 6 }, (_, i) => ({ ...members[2]!, id: 'new-' + i }))
    render({ shared: false, members: [members[0]!, ...joined, { ...members[2]!, status: 'running' }, members[1]!] })
    expect(identity(get('[data-lm-node=a]'))).toEqual(a)
    expect(identity(get('[data-lm-node=b]'))).toEqual(b)
    expect(identity(get('.lt-summary [data-lm-badge]'))).toEqual(b)
    click('.lt-all')
    const children = all('[data-lm-node]').slice(1).map(identity)
    expect(children.every(child => child.tone && child.mark && child.mark !== 'whale')).toBe(true)
    expect(new Set(children.map(child => child.tone)).size).toBe(8)
    expect(all('.lt-summary [data-lm-badge]').map(identity)).toEqual([lead, ...children])
  })

  it('reuses only confirmed owner identities in shared tasks and the filtered assignment', () => {
    render({ tasks: tasks.map(t => t.id === 'three' ? { ...t, ownerId: 'missing', ownerName: '开发' } : t) })
    const a = identity(get('[data-lm-node=a]'))
    expect(all('.lt-owner').map(owner => {
      const badge = owner.querySelector<HTMLElement>('[data-lm-badge]')
      return badge && identity(badge)
    })).toEqual([a, null, null, identity(get('[data-lm-node=r]'))])
    click('[data-lm-node=a]')
    expect(identity(get('.lt-assignment [data-lm-badge]'))).toEqual(a)
  })

  it('can focus a single member by ID from either view and return to the whole team', () => {
    render({ shared: false })
    click('.lt-profile .lt-link', 2)
    expect(open).toHaveBeenCalledExactlyOnceWith('b')
    expect(view.person).toBeUndefined()
    click('.lt-summary', 1)
    expect(view.person).toBe('a')
    expect(get('[data-lm-node=a]').getAttribute('aria-pressed')).toBe('true')
    expect(all('.lt-summary')).toHaveLength(1)
    click('[data-lm-node=a]')
    expect(all('.lt-summary')).toHaveLength(3)
    expect(view.person).toBeUndefined()
    click('[data-lm-node=b]')
    expect(get('.lt-summary').textContent).toContain('空闲')
    click('.lt-all')
    expect(all('.lt-summary')).toHaveLength(3)
    expect(document.activeElement).toBe(get('.lt-profile h2'))
    expect(get('[data-lm-node][aria-pressed=true]')).toBeNull()
  })

  it('keeps members visible while hiding unavailable links in the full list', () => {
    render({ shared: false, locale: 'en', members: members.map(m => ({ ...m, external: m.id === 'a' })) })
    expect(all('.lt-summary')).toHaveLength(3)
    expect(all('.lt-profile .lt-link')).toHaveLength(2)
    click('.lt-profile .lt-link', 1)
    expect(open).toHaveBeenCalledExactlyOnceWith('b')
    render({ shared: false, stale: true, locale: 'en' })
    expect(all('.lt-summary small').map(s => s.textContent)).toEqual(['Unknown', 'Unknown', 'Unknown'])
    expect(get('.lt-profile .lt-link')).toBeNull()
  })

  it('switches from dependencies to a member-only view, retaining the member on re-enable', () => {
    render()
    click('.lt-toggle button', 1)
    click('.lt-job', 2)
    expect(view).toMatchObject({ dependencies: true, task: 'three' })
    render({ shared: false, locale: 'en' })
    expect(all('[data-lm-node]')).toHaveLength(3)
    expect(view.dependencies).toBe(false)
    expect(view.task).toBeUndefined()
    click('[data-lm-node=b]')
    expect(get('.lt-profile').textContent).toContain('Open chat')
    expect(get('.lt-profile').textContent).not.toContain('No tasks')
    render({ shared: false, stale: true, locale: 'en' })
    expect(get('.lt-profile .lt-link')).toBeNull()
    render({ shared: false, members: members.map(m => ({ ...m, external: m.id === 'b' })) })
    expect(get('.lt-profile .lt-link')).toBeNull()
    render()
    expect(view.person).toBe('b')
    expect(get('.lt-toggle button').getAttribute('aria-pressed')).toBe('true')
    expect(get('.lt-tasks').textContent).toContain('开发的任务')
  })

  it('traces a dependency to its owner and preserves selection across a tab remount', () => {
    render()
    click('.lt-alert')
    expect(back).toHaveBeenCalledOnce()
    click('.lt-toggle button', 1)
    expect(all('.lt-diagram path[marker-end]')).toHaveLength(3)
    click('.lt-job', 2)
    expect(all('.lt-related button')).toHaveLength(2)
    click('.lt-related button')
    expect(document.activeElement).toBe(get('.lt-row'))
    expect(get('.lt-extra').textContent).toContain('接口说明')
    expect(all('.lt-related button')).toHaveLength(2)
    click('.lt-extra .lt-link')
    expect(open).toHaveBeenCalledWith('a')
    get('[data-lumina-team]').scrollTop = 42
    act(() => root.render(null))
    render()
    expect(get('[data-lumina-team]').scrollTop).toBe(42)
    expect(get('.lt-job[aria-pressed=true]').textContent).toContain('接口')
    expect(get('.lt-row[aria-expanded=true]')).toBe(get('.lt-row'))
    click('.lt-row', 3)
    click('.lt-extra .lt-link')
    expect(back).toHaveBeenCalledTimes(2)
    expect(open).toHaveBeenCalledOnce()
  })

  it('uses actual identities for duplicate names and clears the filter on cross-owner navigation', () => {
    render()
    click('[data-lm-node=b]')
    expect(all('.lt-row')).toHaveLength(0)
    click('.lt-assignment button')
    expect(open).toHaveBeenCalledWith('b')
    click('[data-lm-node=a]')
    expect(all('.lt-row')).toHaveLength(1)
    click('.lt-row')
    click('.lt-related button')
    expect(all('.lt-row')).toHaveLength(4)
    expect(view.task).toBe('two')
    expect(view.person).toBeUndefined()
    render({ tasks: tasks.filter(t => t.id !== 'two') })
    expect(view.task).toBeUndefined()
    expect(get('.lt-row[aria-expanded=true]')).toBeNull()
  })

  it('refreshes downstream readiness and keeps running tasks running when a predecessor reopens', () => {
    render()
    click('.lt-row', 2)
    expect(get('.lt-row').textContent).toContain('2 项任务在等')
    expect(get('.lt-extra').textContent).toContain('接口')
    render({ tasks: tasks.map((t, i) => i === 0 ? { ...t, status: 'completed' } : i === 1 ? { ...t, ready: true } : t) })
    expect(all('.lt-row')[1]?.textContent).toContain('可认领')
    expect(get('.lt-extra').textContent).not.toContain('接口')
    expect(all('.lt-related button')).toHaveLength(1)
    render({ tasks: tasks.map((t, i) => i === 1 ? { ...t, status: 'in_progress' } : t) })
    expect(all('.lt-row')[1]?.textContent).toContain('进行中 · 前置任务未完成')
    expect(get('.lt-row').textContent).toContain('1 项任务在等')
  })

  it('keeps the selected owner and task through partial catalogs and reconnection', () => {
    render()
    click('[data-lm-node=a]')
    click('.lt-row')
    render({ members: members.slice(0, 1), partial: true })
    expect(all('.lt-row')).toHaveLength(1)
    expect(get('.lt-extra').textContent).toContain('接口说明')
    expect(get('.lt-assignment button')).toBeNull()
    render({ members: members.slice(0, 1), tasks: [], stale: true })
    expect(view).toMatchObject({ person: 'a', task: 'one' })
    render()
    expect(get('.lt-heading').textContent).toContain('开发的任务')
    expect(get('.lt-extra').textContent).toContain('接口说明')
    render({ members: members.slice(0, 1) })
    expect(view.person).toBeUndefined()
    expect(all('.lt-row')).toHaveLength(4)
  })

  it('routes a long dependency above intervening columns, falling back for ambiguous routes', () => {
    const branch = { ...tasks[1]!, id: 'branch' }
    const chain = [...tasks, branch, { ...tasks[2]!, id: 'more', blockedBy: ['branch'] }]
    render({ tasks: chain })
    click('.lt-toggle button', 1)
    const paths = all('.lt-diagram path[marker-end]')
    expect(paths).toHaveLength(5)
    expect(paths.some(p => p.getAttribute('d')?.includes('V26'))).toBe(true)
    render({ tasks: [...chain, { ...tasks[2]!, id: 'extra' }] })
    expect(get('.lt-diagram')).toBeNull()
    expect(all('.lt-row')).toHaveLength(7)
  })

  it('keeps stale, incomplete and external data read-only and never jumps by name', () => {
    render({ partial: true, tasks: [{ ...tasks[1]!, ownerId: 'missing', ownerName: '开发', ready: true }] })
    click('.lt-row')
    expect(get('.lt-row').textContent).toContain('依赖信息不全')
    expect(get('.lt-extra .lt-link')).toBeNull()
    render({ stale: true })
    expect(get('.lt-meta button')).toBeNull()
    click('[data-lm-node=a]')
    expect(get('.lt-assignment button')).toBeNull()
    render({ locale: 'en', members: members.map(m => ({ ...m, external: m.id === 'a' })) })
    expect(get('.lt-assignment button')).toBeNull()
    expect(get('.lt-heading').textContent).toContain('Tasks for')
    expect(open).not.toHaveBeenCalled()
  })

  it('keeps long chains navigable by keyboard and shows direct neighbors in a compact view', () => {
    const chain: TeamTask[] = Array.from({ length: 80 }, (_, i) => ({
      id: String(i), subject: 'Task ' + i, status: 'pending', ready: !i, blockedBy: i ? [String(i - 1)] : [],
    }))
    render({ tasks: chain, locale: 'en' })
    click('.lt-toggle button', 1)
    expect(get('.lt-diagram')).toBeNull()
    expect(all('.lt-row')).toHaveLength(80)
    const rows = all('.lt-row')
    rows[0]!.focus()
    const key = (key: string) => document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }))
    key('End')
    expect(document.activeElement).toBe(rows[79])
    key('ArrowUp')
    expect(document.activeElement).toBe(rows[78])
    click('.lt-row', 78)
    expect(get('.lt-closeup').textContent).toContain('Task 77')
    expect(get('.lt-closeup').textContent).toContain('Task 79')
    click('.lt-closeup .lt-related button')
    expect(document.activeElement).toBe(rows[77])
    expect(view.task).toBe('77')
    key('Home')
    expect(document.activeElement).toBe(rows[0])
  })

  it('does not animate or change focus when the system requests reduced motion', () => {
    const animate = vi.fn()
    const restore = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'animate')
    Object.defineProperty(HTMLElement.prototype, 'animate', { configurable: true, value: animate })
    vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener() {}, removeEventListener() {} }))
    vi.spyOn(document, 'hasFocus').mockReturnValue(true)
    try {
      render({ entering: true, motion: true })
      const row = get('.lt-row')
      row.focus()
      render({ entering: true, motion: true, tasks: [...tasks, { ...tasks[0]!, id: 'another' }] })
      expect(animate).not.toHaveBeenCalled()
      expect(document.activeElement).toBe(row)
      expect(all('.lt-row')).toHaveLength(5)
      render({ shared: false, motion: true })
      click('[data-lm-node=b]')
      click('.lt-all')
      expect(animate).not.toHaveBeenCalled()
    } finally {
      if (restore) Object.defineProperty(HTMLElement.prototype, 'animate', restore)
      else Reflect.deleteProperty(HTMLElement.prototype, 'animate')
      vi.restoreAllMocks()
      vi.unstubAllGlobals()
    }
  })
})
