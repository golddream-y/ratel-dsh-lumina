import { BrandSettings } from '../../../src/client/panel/BrandSettings.tsx'
import { PerformanceSettings } from '../../../src/client/panel/PerformanceSettings.tsx'
import { Segmented } from '../../../src/client/panel/Segmented.tsx'
import { panelCss } from '../../../src/client/panel/styles.ts'
import { TRANSFER_MODES } from '../../../src/client/core/config.ts'
import { zh } from '../../../src/client/locales.ts'
import { Glyph } from './controls.jsx'

const css = panelCss()
const t = key => zh[key]
const title = key => key[0].toUpperCase() + key.slice(1)
const groups = [
  ['会话状态', 'sessions', ['sessionAwareness', 'sessionActivity', 'sessionSelection', 'groupMotion']],
  ['输入与发送', 'send', ['composerGlow', 'composerRibbon', 'caret', 'press']],
  ['对话过程', 'thinking', ['toolMotion', 'typeWave']],
  ['首屏入场', 'entrance', ['hero']],
  ['面板与浮层', 'surfaces', ['panelMotion', 'dialogMotion', 'menuMotion']],
]

function Switch({ label, value, toggle }) {
  return <label className="lumina-row">
    <span className="lumina-row-title">{label}</span>
    <input className="lumina-switch" type="checkbox" role="switch" checked={value}
      onChange={event => toggle(event.target.checked)}/>
  </label>
}

export function Settings({config, update, reset}) {
  const effect = (key, value) => update({ effects: { [key]: value } })
  return <>
    <style>{css}</style>
    <div className="heading">
      <div><h1>动效设置</h1><p>调整后切换场景即可对比。设置只在本页生效，刷新后恢复默认。</p></div>
      <button className="textBtn" onClick={reset}><Glyph name="reset"/>恢复默认</button>
    </div>
    <div className="lumina-panel demo-preferences">
      <div>
        <BrandSettings draft={config} edit={update} t={t} />
        <section className="lumina-section">
          <h3 className="lumina-section-title">动效与性能</h3>
          <div className="lumina-field">
            <span className="lumina-row-title">动效强度</span>
            <Segmented label="动效强度" choices={['subtle', 'normal', 'vivid']} value={config.intensity}
              onChange={intensity => update({ intensity })}>
              {value => t('intensity' + title(value))}
            </Segmented>
          </div>
          <PerformanceSettings bare value={config.performance.profile} t={t}
            onChange={profile => update({performance: {profile}})} />
        </section>
        <section className="lumina-section">
          <h3 className="lumina-section-title"><a href="#team">团队协作 <Glyph name="arrow"/></a></h3>
          <Switch label="团队动效" value={config.teamMotion} toggle={teamMotion => update({teamMotion})}/>
        </section>
      </div>
      <div>
        {groups.map(([label, link, keys]) =>
          <section className="lumina-section" key={link}>
            <h3 className="lumina-section-title"><a href={'#' + link}>{label} <Glyph name="arrow" /></a></h3>
            {keys.map(key =>
              <Switch key={key} label={t('effect' + title(key))} value={config.effects[key]}
                toggle={value => effect(key, value)}/>
            )}
            {link === 'send' && <div className="lumina-field">
              <span className="lumina-row-title">发送转场</span>
              <Segmented label="发送转场" choices={TRANSFER_MODES} value={config.effects.sendTransition}
                onChange={value => effect('sendTransition', value)}>
                {value => t('transferMode' + title(value))}
              </Segmented>
            </div>}
            {link === 'thinking' && <div className="lumina-field">
              <span className="lumina-row-title">思考动效</span>
              <Segmented label="思考动效" choices={['current','pearl','host']} value={config.thinking}
                onChange={thinking => update({thinking})}>
                {value => t('thinking_' + value)}
              </Segmented>
            </div>}
          </section>
        )}
      </div>
    </div>
  </>
}
