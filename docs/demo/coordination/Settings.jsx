import { BrandSettings } from '../../../src/client/panel/BrandSettings.tsx'
import { PerformanceSettings } from '../../../src/client/panel/PerformanceSettings.tsx'
import { Segmented } from '../../../src/client/panel/Segmented.tsx'
import { panelCss } from '../../../src/client/panel/styles.ts'
import { TRANSFER_MODES } from '../../../src/client/core/config.ts'
import { en, zh as chinese } from '../../../src/client/locales.ts'
import { useLocale } from './locale.jsx'
import { Glyph } from './controls.jsx'

const css = panelCss()
const title = key => key[0].toUpperCase() + key.slice(1)

function Switch({ label, value, toggle }) {
  return <label className="lumina-row">
    <span className="lumina-row-title">{label}</span>
    <input className="lumina-switch" type="checkbox" role="switch" checked={value}
      onChange={event => toggle(event.target.checked)}/>
  </label>
}

export function Settings({config, update, reset}) {
  const { zh, t } = useLocale()
  const labels = zh ? chinese : en
  const translate = key => labels[key]
  const groups = [
    [t('会话状态', 'Session states'), 'sessions', ['sessionAwareness', 'sessionActivity', 'sessionSelection', 'groupMotion']],
    [labels.groupInputSend, 'send', ['composerGlow', 'composerRibbon', 'caret', 'press']],
    [t('对话过程', 'Conversation'), 'thinking', ['toolMotion', 'typeWave']],
    [t('首屏入场', 'New chat entrance'), 'entrance', ['hero']],
    [labels.groupOverlays, 'surfaces', ['panelMotion', 'dialogMotion', 'menuMotion']],
  ]
  const effect = (key, value) => update({ effects: { [key]: value } })
  return <>
    <style>{css}</style>
    <div className="heading">
      <div>
        <h1>{t('动效设置', 'Motion settings')}</h1>
        <p>{t('调整后切换场景即可对比。设置只在本页生效，刷新后恢复默认。', 'Switch scenes to see your changes. Refresh the page to restore defaults.')}</p>
      </div>
      <button className="textBtn" onClick={reset}><Glyph name="reset"/>{t('恢复默认', 'Reset')}</button>
    </div>
    <div className="lumina-panel demo-preferences">
      <div>
        <BrandSettings draft={config} edit={update} t={translate} />
        <section className="lumina-section">
          <h3 className="lumina-section-title">{labels.general}</h3>
          <div className="lumina-field">
            <span className="lumina-row-title">{labels.intensity}</span>
            <Segmented label={labels.intensity} choices={['subtle', 'normal', 'vivid']} value={config.intensity}
              onChange={intensity => update({ intensity })}>
              {value => labels['intensity' + title(value)]}
            </Segmented>
          </div>
          <PerformanceSettings bare value={config.performance.profile} t={translate}
            onChange={profile => update({performance: {profile}})} />
        </section>
        <section className="lumina-section">
          <h3 className="lumina-section-title"><a href="#team">{t('团队协作', 'Team collaboration')} <Glyph name="arrow"/></a></h3>
          <Switch label={labels.teamMotion} value={config.teamMotion} toggle={teamMotion => update({teamMotion})}/>
        </section>
      </div>
      <div>
        {groups.map(([label, link, keys]) =>
          <section className="lumina-section" key={link}>
            <h3 className="lumina-section-title"><a href={'#' + link}>{label} <Glyph name="arrow" /></a></h3>
            {keys.map(key =>
              <Switch key={key} label={labels['effect' + title(key)]} value={config.effects[key]}
                toggle={value => effect(key, value)}/>
            )}
            {link === 'send' && <div className="lumina-field">
              <span className="lumina-row-title">{labels.effectSendTransfer}</span>
              <Segmented label={labels.effectSendTransfer} choices={TRANSFER_MODES} value={config.effects.sendTransition}
                onChange={value => effect('sendTransition', value)}>
                {value => labels['transferMode' + title(value)]}
              </Segmented>
            </div>}
            {link === 'thinking' && <div className="lumina-field">
              <span className="lumina-row-title">{labels.thinking}</span>
              <Segmented label={labels.thinking} choices={['current','pearl','host']} value={config.thinking}
                onChange={thinking => update({thinking})}>
                {value => labels['thinking_' + value]}
              </Segmented>
            </div>}
          </section>
        )}
      </div>
    </div>
  </>
}
