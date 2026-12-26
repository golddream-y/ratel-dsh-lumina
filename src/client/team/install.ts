import { installStyle } from '../core/styles.ts'
import { occupySlot, type SlotRegistryLike } from '../core/slots.ts'
import type { ConfigStore } from '../core/config.ts'
import { TeamController, KIND, TAB_ID, type TeamServices } from './controller.ts'
import { TeamGlyph, teamSlots } from './Workspace.tsx'
import { boardStyle } from './board-style.ts'
import { memberStyle } from './member-style.ts'

interface TeamScope extends TeamServices {
  slots: SlotRegistryLike
  effect(callback: () => () => void, reason?: string): void
}

export interface TeamContext {
  inject?(services: string[], activate: (scope: TeamScope) => void): unknown
}

const chromeStyle = `
[data-lumina-team-entry] {
  display: inline-flex; align-items: center; gap: 4px; border: 0; border-radius: 7px;
  background: transparent; color: var(--dsw-alias-label-secondary); font: inherit;
  font-size: 12px; padding: 5px 7px; cursor: pointer; white-space: nowrap;
  -webkit-app-region: no-drag; app-region: no-drag;
}
[data-lumina-team-entry]:hover, [data-lumina-team-entry]:focus-visible {
  color: var(--dsw-alias-state-business-primary);
  background: color-mix(in srgb,currentColor 8%,transparent);
}
[data-lumina-team-notice] { padding: 16px; color: var(--dsw-alias-label-secondary); font-size: 13px; }
[data-lumina-team-empty] {
  display: flex; flex-direction: column; align-items: center; box-sizing: border-box;
  text-align: center; gap: 10px; width: 100%; height: 100%; overflow: auto;
  padding: 24px; color: var(--dsw-alias-label-secondary); font-size: 13px; line-height: 1.65;
}
[data-lumina-team-empty] svg { margin-top: auto; flex: none; pointer-events: none; }
[data-lumina-team-empty] h2 { margin: 0; color: var(--dsw-alias-label-primary); font-size: 17px; }
[data-lumina-team-empty] p { margin: 0 0 auto; max-width: 24em; text-wrap: pretty; }
`

function register(scope: TeamScope, store: ConfigStore) {
  const release: Array<() => void> = []
  const dispose = () => {
    while (release.length) {
      try { release.pop()?.() }
      catch { console.warn('[ratel-lumina] unable to release a team registration') }
    }
  }
  try {
    const controller = new TeamController({
      sidebarRight: scope.sidebarRight, sidebarRightTabs: scope.sidebarRightTabs, sessions: scope.sessions,
      connection: scope.connection, uiWorkspace: scope.uiWorkspace, locale: scope.locale,
    }, store)
    release.push(() => controller.dispose())
    const { TeamEntry, TeamBody } = teamSlots(controller)
    const unregister = scope.sidebarRightTabs.register({
      id: TAB_ID, kind: KIND,
      title: () => controller.chinese() ? '团队' : 'Team',
      guide: [{
        id: 'team', order: 35, icon: TeamGlyph,
        title: () => controller.chinese() ? 'Agent 团队' : 'Agent team',
        description: () => controller.chinese() ? '查看成员分工与任务依赖' : 'View team members and task dependencies',
      }],
    })
    // Close only our own tab occurrences before dropping their registered type.
    release.unshift(unregister)
    release.push(installStyle('team-workspace', chromeStyle + boardStyle + memberStyle))
    release.push(occupySlot(scope.slots, 'sidebar.right.pane.tab', { key: TAB_ID }, TeamBody))
    release.push(occupySlot(scope.slots, 'conversation.session.header.utilities', { id: TAB_ID, order: 15 }, TeamEntry))
  } catch (error) {
    dispose()
    console.warn('[ratel-lumina] team workspace unavailable', error)
  }
  return dispose
}

/** Optional host services must never gate the settings page or the existing effects. */
export function installTeam(ctx: TeamContext, store: ConfigStore) {
  let stop: (() => void) | undefined
  let disposed = false
  try {
    ctx.inject?.(['sidebarRight', 'sidebarRightTabs', 'connection', 'uiWorkspace'], scope => {
      if (disposed) return
      scope.effect(() => {
        let uninstall: (() => void) | undefined
        const sync = () => {
          const { master, teamWorkspace } = store.getSnapshot()
          if (master && teamWorkspace) uninstall ??= register(scope, store)
          else {
            uninstall?.()
            uninstall = undefined
          }
        }
        sync()
        const unsubscribe = store.subscribe(sync)
        const cleanup = () => {
          unsubscribe()
          uninstall?.()
          uninstall = undefined
          if (stop === cleanup) stop = undefined
        }
        stop = cleanup
        return cleanup
      }, 'ratel-lumina: team workspace')
    })
  } catch {
    console.warn('[ratel-lumina] team services unavailable')
  }
  return () => { disposed = true; stop?.() }
}
