import { useId } from 'react'
import { Segmented } from './Segmented.tsx'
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
        <Segmented label={t('teamAutoOpen')} describedBy={hint} choices={TEAM_AUTO_OPEN_MODES}
          value={draft.teamAutoOpen} disabled={disabled} onChange={teamAutoOpen => edit({ teamAutoOpen })}
          title={mode => t(`teamAutoOpenHint_${mode}`)}>
          {mode => t(`teamAutoOpen_${mode}`)}
        </Segmented>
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
