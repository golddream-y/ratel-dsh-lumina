import { useId } from 'react'
import { TEAM_AUTO_OPEN_MODES, type LuminaConfig } from '../core/config.ts'

interface TeamSettingsProps {
  draft: LuminaConfig
  edit: (patch: Partial<LuminaConfig>) => void
  t: (key: string) => string
}

export function TeamSettings({ draft, edit, t }: TeamSettingsProps) {
  const hint = useId()
  const disabled = !draft.master || !draft.teamWorkspace
  return (
    <section className="lumina-section" data-lumina-team-settings="">
      <h3 className="lumina-section-title">
        <label className="lumina-row">
          {t('teamWorkspace')}
          <input type="checkbox" role="switch" className="lumina-switch"
            checked={draft.teamWorkspace} disabled={!draft.master}
            onChange={e => edit({ teamWorkspace: e.target.checked })} />
        </label>
      </h3>
      <p className="lumina-row-hint">{t('teamWorkspaceHint')}</p>
      <div className="lumina-field">
        <span className="lumina-row-title">{t('teamAutoOpen')}</span>
        <div className="lumina-segmented" role="radiogroup" aria-label={t('teamAutoOpen')} aria-describedby={hint}>
          {TEAM_AUTO_OPEN_MODES.map((mode, index) => (
            <button key={mode} type="button" role="radio" className="lumina-segment"
              aria-checked={draft.teamAutoOpen === mode} data-active={draft.teamAutoOpen === mode || undefined}
              title={t(`teamAutoOpenHint_${mode}`)}
              tabIndex={draft.teamAutoOpen === mode ? 0 : -1} disabled={disabled}
              onClick={() => edit({ teamAutoOpen: mode })}
              onKeyDown={event => {
                const count = TEAM_AUTO_OPEN_MODES.length
                let next: number
                switch (event.key) {
                  case 'ArrowUp': case 'ArrowLeft': next = (index + count - 1) % count; break
                  case 'ArrowDown': case 'ArrowRight': next = (index + 1) % count; break
                  case 'Home': next = 0; break
                  case 'End': next = count - 1; break
                  default: return
                }
                event.preventDefault()
                edit({ teamAutoOpen: TEAM_AUTO_OPEN_MODES[next]! })
                event.currentTarget.parentElement?.querySelectorAll('button')[next]?.focus()
              }}>
              {t(`teamAutoOpen_${mode}`)}
            </button>
          ))}
        </div>
        <span id={hint} className="lumina-row-hint" aria-live="polite">{t(`teamAutoOpenHint_${draft.teamAutoOpen}`)}</span>
      </div>
      <label className="lumina-row">
        <span className="lumina-row-text">
          <span className="lumina-row-title">{t('teamMotion')}</span>
          <span className="lumina-row-hint">{t('teamMotionHint')}</span>
        </span>
        <input type="checkbox" role="switch" className="lumina-switch"
          checked={draft.teamMotion} disabled={disabled}
          onChange={e => edit({ teamMotion: e.target.checked })} />
      </label>
    </section>
  )
}
