import { useId, type CSSProperties } from 'react'
import { BrandName, SidebarMark } from '../brand/artwork.tsx'
import { BRAND_MARKS, type LuminaConfig } from '../core/config.ts'
import { PRESET_VARIABLES } from '../effects/brand.ts'
import { Segmented } from './Segmented.tsx'

interface BrandSettingsProps {
  draft: LuminaConfig
  edit: (patch: Partial<LuminaConfig>) => void
  t: (key: string) => string
}

export function BrandSettings({ draft, edit, t }: BrandSettingsProps) {
  const colorsHint = useId()
  const markHint = useId()
  const visible = draft.master && draft.effects.brand
  return (
    <section className="lumina-section lumina-brand-settings">
      <h3 className="lumina-section-title">{t('brandAppearance')}</h3>
      <div className="lumina-brand-sample" style={PRESET_VARIABLES[draft.brand] as CSSProperties}>
        {visible ? (
          <span className="lumina-brand-lockup" aria-hidden="true">
            <SidebarMark preset={draft.brandMark} size={28} />
            <BrandName />
          </span>
        ) : <span className="lumina-row-hint">{t('brandOriginal')}</span>}
        <label className="lumina-row" title={t('effectBrandHint')}>
          <span className="lumina-row-title">{t('effectBrand')}</span>
          <input type="checkbox" role="switch" className="lumina-switch"
            checked={draft.effects.brand} disabled={!draft.master}
            onChange={event => edit({ effects: { ...draft.effects, brand: event.target.checked } })} />
        </label>
      </div>
      <div className="lumina-field">
        <div className="lumina-field-head">
          <span className="lumina-row-title">{t('brand')}</span>
          <span id={colorsHint} className="lumina-row-hint">{t('brandHint')}</span>
        </div>
        <Segmented label={t('brand')} describedBy={colorsHint} choices={['ratel', 'deepseek'] as const}
          value={draft.brand} disabled={!draft.master} onChange={brand => edit({ brand })}>
          {preset => <>
            <span className="lumina-swatch" style={PRESET_VARIABLES[preset] as CSSProperties} aria-hidden="true" />
            {preset === 'ratel' ? t('brandRatel') : t('brandDeepseek')}
          </>}
        </Segmented>
      </div>
      <div className="lumina-field">
        <div className="lumina-field-head">
          <span className="lumina-row-title">{t('brandMark')}</span>
          <span className="lumina-row-hint" id={markHint}>{t(visible ? 'brandMarkHint' : 'brandMarkOff')}</span>
        </div>
        <Segmented label={t('brandMark')} describedBy={markHint} choices={BRAND_MARKS}
          value={draft.brandMark} disabled={!visible} onChange={brandMark => edit({ brandMark })}>
          {mark => <>
            <SidebarMark preset={mark} size={24} periodic={false} />
            {t(`brandMark_${mark}`)}
          </>}
        </Segmented>
      </div>
    </section>
  )
}
