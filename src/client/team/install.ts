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
/* Keep only our shortcut visible when Claude Style fades neighboring controls. */
[data-lumina-team-entry][data-themed] { --dsh-header-controls-opacity: 1; }
[data-lumina-team-entry]:hover, [data-lumina-team-entry]:focus-visible {
  color: var(--dsw-alias-state-business-primary);
  background: color-mix(in srgb,currentColor 8%,transparent);
}
[data-lumina-team-entry]:focus-visible {
  outline: 2px solid var(--dsw-alias-state-business-primary); outline-offset: 2px;
}
[data-lumina-team-entry][data-shared]:not([data-guide],[data-running]) svg { color: var(--dsw-alias-state-business-primary); }
[data-lumina-team-entry]:is([data-guide],[data-running]) {
  --lt-entry-blue: var(--lumina-brand-ratel, var(--dsw-alias-state-business-primary));
  --lt-entry-edge: color-mix(in oklab, var(--lt-entry-blue) 80%, var(--lumina-brand-deepseek));
  position: relative; isolation: isolate; overflow: hidden;
  color: var(--lumina-hi);
  background:
    radial-gradient(ellipse 70% 115% at 8% -20%, color-mix(in srgb, currentColor 32%, transparent), transparent),
    linear-gradient(118deg, var(--lt-entry-blue), var(--lt-entry-blue) 44%, var(--lt-entry-edge));
  box-shadow: inset 0 1px 0 color-mix(in srgb, currentColor 20%, transparent),
    0 2px 8px color-mix(in srgb, var(--lt-entry-blue) 24%, transparent);
}
[data-lumina-team-entry]:is([data-guide],[data-running]):hover {
  box-shadow: inset 0 0 0 1px color-mix(in srgb, currentColor 32%, transparent),
    0 2px 10px color-mix(in srgb, var(--lt-entry-blue) 40%, transparent);
}
[data-lumina-team-entry]:is([data-guide],[data-running]):active { box-shadow: none; }
[data-lumina-team-entry][data-running]::after {
  content: ""; position: absolute; pointer-events: none;
  inset-inline-start: 20px; top: calc(50% - 9px); width: 5px; height: 5px; border-radius: 50%;
  background: color-mix(in srgb, currentColor 70%, var(--dsw-alias-state-success-primary));
  box-shadow: 0 0 0 1px var(--lt-entry-blue), 0 0 5px currentColor;
}
[data-lumina-team-entry] [data-lt-wave] { display: none; }
@keyframes lumina-team-wave {
  from { transform: translateX(-50%); }
  to { transform: translateX(0); }
}
@keyframes lumina-team-glide {
  0% { opacity: 0; transform: translateX(-50%); }
  20%, 76% { opacity: 1; }
  100% { opacity: 0; transform: translateX(50%); }
}
@keyframes lumina-team-live {
  0%, 50%, 100% { opacity: .76; transform: scale(.8); }
  18% { opacity: 1; transform: scale(1.18); }
}
@keyframes lumina-team-partner {
  0%, 64%, 100% { opacity: .65; transform: translateX(-1px); }
  26% { opacity: 1; transform: translateX(1px); }
}
@media (prefers-reduced-motion: no-preference) {
  [data-lumina-team-entry][data-running][data-motion] {
    --lt-cycle: 2.8s;
    --lt-tide: color-mix(in oklab, var(--lumina-hi) 55%, var(--dsw-static-blue-300, var(--lt-entry-blue)));
    --lt-violet: color-mix(in oklab, var(--lumina-hi) 40%, var(--dsw-static-violet-400, var(--lt-entry-edge)));
  }
  [data-lumina-team-entry][data-running][data-motion]::before {
    content: ""; position: absolute; inset: 0; pointer-events: none; z-index: -1;
    background:
      radial-gradient(ellipse 14% 7% at 50% 75%, currentColor, transparent),
      radial-gradient(ellipse 35% 36% at 50% 81%, var(--lt-tide), transparent),
      linear-gradient(116deg, transparent 38%, color-mix(in srgb, currentColor 18%, transparent) 56%, transparent 72%);
    animation: lumina-team-glide var(--lt-cycle) linear infinite;
  }
  [data-lumina-team-entry] [data-lt-wave] {
    display: block; position: absolute; left: 0; bottom: 0; width: 200%; height: 9px;
    pointer-events: none; z-index: -1; color: var(--lt-tide);
    animation: lumina-team-wave var(--lt-cycle) linear infinite;
  }
  [data-lumina-team-entry][data-running][data-motion]::after {
    animation: lumina-team-live var(--lt-cycle) ease-in-out infinite;
  }
  [data-lumina-team-entry][data-running][data-motion] [data-lt-partner] {
    animation: lumina-team-partner var(--lt-cycle) ease-in-out infinite;
  }
}
html[data-lumina-motion-paused] [data-lumina-team-entry][data-running]::before,
html[data-lumina-motion-paused] [data-lumina-team-entry][data-running]::after,
html[data-lumina-motion-paused] [data-lumina-team-entry][data-running] :is([data-lt-wave],[data-lt-partner]) {
  animation-play-state: paused;
}
[data-lumina-team-entry][data-guide] > span {
  position: absolute; inset: 0; z-index: -1; pointer-events: none;
  transform: translateX(-100%);
  background: linear-gradient(112deg, transparent 26%, color-mix(in srgb, currentColor 21%, transparent) 50%, transparent 74%);
}
@media (prefers-reduced-motion: reduce) {
  [data-lumina-team-entry][data-guide] > span { display: none; }
}
[data-lumina-team-notice] { padding: 16px; color: var(--dsw-alias-label-secondary); font-size: 13px; }
[data-lumina-team-empty] {
  display: flex; flex-direction: column; align-items: center; box-sizing: border-box;
  text-align: center; gap: 10px; width: 100%; height: 100%; overflow: auto;
  padding: 24px; color: var(--dsw-alias-label-secondary); font-size: 13px; line-height: 1.65;
}
[data-lumina-team-empty] > svg { margin-top: auto; flex: none; pointer-events: none; }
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
