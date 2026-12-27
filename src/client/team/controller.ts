import type { ComponentType } from 'react'
import type { ConfigStore } from '../core/config.ts'
import { idleMainEditor } from '../adapter/targets.ts'
import type { BoardView } from './Board.tsx'
import type { Address, SessionList } from './model.ts'
import { resourceAddress } from './model.ts'

export const TAB_ID = '@ratel-works/dsh-lumina/team'
export const KIND = 'lumina-team'

export interface Source<T> {
  getSnapshot(): T
  subscribe(listener: () => void): () => void
}
export interface TeamTab {
  id: string
  visible: boolean
  signal: AbortSignal
  actions: { openResource(address: string, options: { preferNewPane: boolean }): void }
}

type Occurrence = { sessionId: string; kind: string; tabId: string }
interface GuideEntry {
  id: string
  order: number
  title(): string
  description(): string
  icon: ComponentType<{ size?: number; className?: string }>
}
export interface TeamServices {
  locale: Source<{ active: string }>
  sidebarRight: {
    mounted: Source<string | undefined>
    openTabs?: Source<readonly Occurrence[]>
    active(): { kind: string } | undefined
    isExpanded(): boolean
    isFullscreen(): boolean
    openTab(kind: string): void
    toggleExpanded(): void
    close(id: string): void
    closeIn?(root: string, tab: string): void
  }
  sidebarRightTabs: {
    register(definition: { id: string; kind: string; title: () => string; guide: readonly GuideEntry[] }): () => void
    get(kind: string): { canOpen?: (address: string) => boolean } | undefined
  }
  sessions: {
    list: Source<SessionList>
    refreshProjections?(id: string): Promise<void>
  }
  connection: { state: Source<string | undefined> }
  uiWorkspace?: { openSession(target: string | Address): void }
}

interface RootState {
  seen: boolean
  dismissed: boolean
  entryViewed?: boolean
  empty?: boolean
  enteringUntil?: number
}

// A baseline is local to one visit. Dismissal, the smart trigger and the
// acknowledgement of the current team invitation belong to the root across visits.
export class TeamController {
  private roots = new Map<string, RootState>()
  private entryListeners = new Set<() => void>()
  private views = new WeakMap<AbortSignal, BoardView>()
  private lifetime = new AbortController()
  private composing = false
  private active?: string
  private stop: () => void
  private disposed = false

  constructor(readonly host: TeamServices, readonly store: ConfigStore) {
    const mounted = host.sidebarRight.mounted
    const select = () => {
      const id = mounted.getSnapshot()
      if (this.active === id) return
      this.active = id
      if (id) {
        const root = this.state(id)
        root.empty = undefined
        root.enteringUntil = undefined
      }
    }
    select()
    this.stop = mounted.subscribe(select)
    const options = { capture: true, signal: this.lifetime.signal }
    document.addEventListener('compositionstart', () => { this.composing = true }, options)
    document.addEventListener('compositionend', () => { this.composing = false }, options)
    document.addEventListener('focusout', () => { this.composing = false }, options)
  }

  private state(id: string) {
    let state = this.roots.get(id)
    if (!state) {
      state = { seen: false, dismissed: false }
      this.roots.set(id, state)
    }
    return state
  }

  current(id: string) {
    return !this.disposed && this.host.sidebarRight.mounted.getSnapshot() === id
  }

  chinese() {
    return this.host.locale.getSnapshot().active.startsWith('zh')
  }

  // Header and pane are separate React slots. A click or tab registration
  // alone does not prove that the user has seen the team.
  subscribeEntry = (listener: () => void) => {
    this.entryListeners.add(listener)
    return () => this.entryListeners.delete(listener)
  }

  entryViewed(id: string) {
    return this.roots.get(id)?.entryViewed === true
  }

  setEntryViewed(id: string, viewed: boolean) {
    if (this.disposed || this.entryViewed(id) === viewed) return
    this.state(id).entryViewed = viewed
    this.entryListeners.forEach(listener => listener())
  }

  observe(id: string, content: boolean | undefined, doc: Document) {
    if (!this.current(id)) return false
    const root = this.state(id)
    if (content === undefined) {
      // Require a new baseline after a disconnect. Do not re-enter "always" on recovery.
      if (root.empty !== undefined) root.empty = false
      return false
    }
    const first = content && root.empty === true && !root.seen
    const arrival = content && root.empty === undefined
    root.empty = !content
    if (content) root.seen = true
    if (!first && !arrival) return false

    const side = this.host.sidebarRight
    const mode = this.store.getSnapshot().teamAutoOpen
    const eligible = mode === 'always' || (first && mode === 'smart')
    const editor = doc.activeElement?.closest('input, textarea, select, [contenteditable]:not([contenteditable=false])')
    const blocked = doc.hidden || !doc.hasFocus() || (doc.defaultView?.innerWidth ?? 0) < 768
      || this.composing || (editor && !idleMainEditor(editor, id))
      || doc.querySelector('dialog[open], [aria-modal=true]')
    const occupied = (kind: string | undefined) => kind !== undefined && kind !== 'guide' && kind !== KIND
    if (eligible && !root.dismissed && !blocked && !side.isExpanded() && !occupied(side.active()?.kind)
      && !side.openTabs?.getSnapshot().some(tab => tab.sessionId === id && occupied(tab.kind))) {
      this.open(id, first)
    }
    return first
  }

  open(id: string, entering = false) {
    if (!this.current(id)) return false
    const root = this.state(id)
    root.enteringUntil = entering ? Date.now() + 1200 : undefined
    try {
      this.host.sidebarRight.openTab(KIND)
      root.dismissed = false
      return true
    } catch {
      root.enteringUntil = undefined
      return false
    }
  }

  entering(id: string) {
    return this.current(id) && (this.state(id).enteringUntil ?? 0) > Date.now()
  }

  shown(id: string) {
    const root = this.state(id)
    root.enteringUntil = undefined
    // Opening via DSH's guide bypasses open(). It is also a manual return.
    root.dismissed = false
  }

  view(id: string, tab: TeamTab) {
    let view = this.views.get(tab.signal)
    if (!view) {
      view = {}
      this.views.set(tab.signal, view)
      tab.signal.addEventListener('abort', () => {
        this.views.delete(tab.signal)
        if (!this.disposed) this.state(id).dismissed = true
      }, { once: true, signal: this.lifetime.signal })
    }
    return view
  }

  hidden(id: string) {
    if (this.current(id) && !this.host.sidebarRight.isExpanded()) this.state(id).dismissed = true
  }

  openChild(id: string, tab: TeamTab, address: Address) {
    if (!this.current(id) || tab.signal.aborted || this.host.connection.state.getSnapshot() !== 'connected') return false
    const { sessions, sidebarRightTabs, uiWorkspace } = this.host
    // Re-check the entire ancestry on click. A late catalog change cannot
    // redirect a stale button to another team, even for identically named agents.
    const list = sessions.list.getSnapshot()
    if (list.phase !== 'ready' || !list.byId[id] || list.byId[id].parentId || list.byId[id].origin === 'subagent') return false
    const projections = list.projectionsBySession
    const current = projections[id]?.values.agentTeam
    // A local delegation is addressable even with the shared task board off.
    if (current?.enabled && current.failure !== undefined) return false
    let child = address.childSessionId
    let parent = address.parentSessionId
    const checked = new Set<string>()
    while (child !== id) {
      if (checked.has(child)) return false
      checked.add(child)
      const item = projections[parent]?.values.subagentCatalog?.find(entry => entry.id === child)
      const expectedParent = list.byId[child]?.parentId
      if (!item || item.mode === 'external' || (child === address.childSessionId && address.mode !== item.mode)
        || (expectedParent !== undefined && expectedParent !== parent)
        || list.byId[child]?.formatStatus === 'migration-required'
        || ['migration-required', 'error'].includes(projections[child]?.state ?? '')) return false
      child = parent
      parent = list.byId[child]?.parentId ?? id
    }
    const resource = resourceAddress(address)
    try {
      const handler = sidebarRightTabs.get('subagentchat')
      if (handler && handler.canOpen?.(resource) !== false) {
        tab.actions.openResource(resource, { preferNewPane: true })
      } else if (uiWorkspace) uiWorkspace.openSession(address)
      else return false
      return true
    } catch { return false }
  }

  dispose() {
    this.disposed = true
    this.lifetime.abort()
    this.stop()
    const side = this.host.sidebarRight
    const tabs = side.openTabs?.getSnapshot() ?? []
    for (const tab of tabs) {
      if (tab.kind !== KIND) continue
      try {
        if (side.closeIn) side.closeIn(tab.sessionId, tab.tabId)
        else if (side.mounted.getSnapshot() === tab.sessionId) side.close(tab.tabId)
      } catch { /* layout already released */ }
    }
    this.roots.clear()
    this.entryListeners.clear()
  }
}
