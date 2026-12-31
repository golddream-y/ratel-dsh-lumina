import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { BrandMark } from '../../../src/client/brand/artwork.tsx'
import { runEffects } from '../../../src/client/core/registry.ts'
import { installHero } from '../../../src/client/effects/hero.ts'
import { installPanels } from '../../../src/client/effects/panels.ts'
import { installSurfaceMotion } from '../../../src/client/effects/surface-motion.ts'
import { en, zh as chinese } from '../../../src/client/locales.ts'
import { Choice, Glyph } from './controls.jsx'
import { useLocale } from './locale.jsx'
import './interface.css'

const intensities = ['subtle', 'normal', 'vivid']

export function Entrance({ config, motion, update }) {
  const { zh, t } = useLocale()
  const labels = zh ? chinese : en
  const sendLabel = t('体验发送转场', 'Try the send transition')
  const [take, replay] = useState(0)
  const [Mark, setMark] = useState(null)
  const [project, switchProject] = useState(false)
  const [plan, switchMode] = useState(false)
  const enabled = motion && config.effects.hero
  useLayoutEffect(() => {
    // The empty session key lets the demo replay a new conversation on demand.
    if (!enabled) { setMark(null); return }
    return installHero({
      slots: { register(_, component) { setMark(() => component); return () => {} } },
      uiSession: { current: { getSnapshot: () => ({ key: '' }), subscribe: () => () => {} } },
    })
  }, [enabled, config.intensity, take, zh])

  return <>
    <div className="heading">
      <div>
        <h1>{t('首屏入场', 'New chat entrance')}</h1>
        <p>{t('打开新会话，鲸鱼和标题逐笔显现，粒子聚成输入框。', 'Watch the whale and title appear stroke by stroke as particles form the message box.')}</p>
      </div>
      <button className="primary" disabled={!enabled} onClick={() => replay(take + 1)}>
        <Glyph name="reset" />{t('重新播放', 'Replay')}
      </button>
    </div>
    <section className="surface entry-preview">
      <div className="entry-stage" data-phase="hero">
        <div className="entry-title">
          <span><span data-slot="conversation.hero.brand.mark">
            {enabled && Mark ? <Mark size={36} /> : <BrandMark size={36} periodic={false} />}
          </span></span>
          <span><span>{t('探索未至之境', 'Explore the unknown')}</span><span className="entry-badge">{t('预览版', 'Preview')}</span></span>
        </div>
        <div className="entry-controls">
          <button title={t('切换示例工作区', 'Switch workspace')} onClick={() => switchProject(!project)}>
            <Glyph name="folder" />{project ? 'report-center' : 'lumina'}<Glyph name="chevron" />
          </button>
          <span data-slot="conversation.hero.workspace" />
          <span data-slot="conversation.hero.agentPreset">
            <button title={t('切换示例模式', 'Switch mode')} onClick={() => switchMode(!plan)}>
              <Glyph name={plan ? 'sample' : 'code'} />{plan ? t('计划模式', 'Plan') : t('标准模式', 'Standard')}<Glyph name="chevron" />
            </button>
          </span>
        </div>
        <div className="entry-card" data-composer-card="">
          <span>{t('描述你想要构建的内容，/ 调用指令，@ 文件或对话', 'Describe what you want to build. Use / for commands or @ for files and chats.')}</span>
          <div>
            <Glyph name="plus" />{t('工作区内修改', 'Edit workspace')}
            <span>DeepSeek V4.1 Flash</span>
            <a href="#send" aria-label={sendLabel} title={sendLabel}><Glyph name="up" /></a>
          </div>
        </div>
      </div>
      <div className="entry-options">
        {labels.intensity}
        <Choice label={labels.intensity} names={[labels.intensitySubtle, labels.intensityNormal, labels.intensityVivid]} value={intensities.indexOf(config.intensity)}
          update={i => update({ intensity: intensities[i] })} />
      </div>
    </section>
    <p className="foot">{enabled
      ? t('切换强度即可重播。入场时点击输入框，可直接结束动画。', 'Change the intensity to replay. Click the message box to skip the animation.')
      : t('当前为静态预览，开启首屏入场并恢复播放后可重播。', 'Static preview. Enable the entrance effect and resume motion to replay.')}</p>
  </>
}

// Exit animations clone their surface under body, outside the demo theme.
function preserveTheme(element) {
  if (!element) return
  const style = getComputedStyle(element)
  element.style.font = style.font
  for (const name of ['--paper', '--ink', '--muted', '--line', '--blue', '--soft']) {
    element.style.setProperty(name, style.getPropertyValue(name))
  }
}

function Rename({ title, dismiss, save }) {
  const { zh, t } = useLocale()
  const labels = zh ? chinese : en
  const heading = t('重命名会话', 'Rename session')
  const ref = useRef(null)
  const [draft, edit] = useState(null)
  const text = draft ?? title
  const close = () => { ref.current.close(); dismiss() }
  useLayoutEffect(() => {
    const dialog = ref.current
    preserveTheme(dialog)
    dialog.showModal()
    dialog.querySelector('input').select()
  }, [])
  return <dialog ref={ref} className="pane-dialog" role="dialog" aria-modal="true" aria-label={heading}
    onCancel={event => { event.preventDefault(); close() }}
    onClick={event => { if (event.target === ref.current) close() }}>
    <form onSubmit={event => {
      event.preventDefault()
      if (!text.trim()) return
      if (text.trim() !== title) save(text.trim())
      close()
    }}>
      <label>{heading}<input value={text} maxLength={32} onChange={event => edit(event.target.value)} /></label>
      <div>
        <button onClick={close} type="button">{labels.cancel}</button>
        <button className="primary" disabled={!text.trim()}>{labels.save}</button>
      </div>
    </form>
  </dialog>
}

export function Surfaces({ config, motion }) {
  const { t } = useLocale()
  const [left, showLeft] = useState(true)
  const [right, showRight] = useState(false)
  const [menu, showMenu] = useState(false)
  const [dialog, showDialog] = useState(false)
  const [customTitle, rename] = useState(null)
  const title = customTitle ?? t('实现报表导出', 'Export reports')
  const menuRoot = useRef(null)
  const renameButton = useRef(null)
  useLayoutEffect(() => runEffects({ master: motion, enabled: id => config.effects[id] }, {
    panelMotion: installPanels,
    menuMotion: () => installSurfaceMotion('menu', config.intensity),
    dialogMotion: () => installSurfaceMotion('dialog', config.intensity),
  }), [config, motion])
  useEffect(() => {
    if (!menu) return
    const outside = event => { if (!menuRoot.current?.contains(event.target)) showMenu(false) }
    const escape = event => {
      if (event.key === 'Escape') { showMenu(false); menuRoot.current.querySelector('button').focus() }
    }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('focusin', outside)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('focusin', outside)
      document.removeEventListener('keydown', escape)
    }
  }, [menu])

  return <>
    <div className="heading">
      <div>
        <h1>{t('面板与浮层', 'Panels & overlays')}</h1>
        <p>{t('展开两侧面板，试试菜单和重命名弹框的进出效果。', 'Toggle the side panels, then open and close the menu and rename dialog.')}</p>
      </div>
    </div>
    <section className="surface pane-preview">
      <div className="pane-tools">
        <button aria-pressed={left} onClick={() => showLeft(!left)}>{t('左侧栏', 'Left panel')}</button>
        <button aria-pressed={right} onClick={() => showRight(!right)}>{t('右侧栏', 'Right panel')}</button>
        <button ref={renameButton} aria-haspopup="dialog" onClick={() => showDialog(true)}>{t('弹框', 'Dialog')}</button>
        <div ref={menuRoot}>
          <button aria-expanded={menu} onClick={() => showMenu(!menu)}>{t('菜单', 'Menu')}<Glyph name="chevron" /></button>
          {menu && <div className="pane-menu" ref={preserveTheme} data-menu-material="translucent" data-side="bottom">
            <button onClick={() => { showMenu(false); showDialog(true) }}><Glyph name="sample" />{t('重命名会话', 'Rename session')}</button>
            <button onClick={() => { showMenu(false); showRight(!right) }}><Glyph name="code" />{right ? t('收起文件变更', 'Hide changes') : t('查看文件变更', 'View changes')}</button>
            <button onClick={() => { showMenu(false); showLeft(false); showRight(false) }}><Glyph name="minus" />{t('收起两侧面板', 'Hide both panels')}</button>
          </div>}
        </div>
      </div>
      <div className="pane-grid" data-sidebar-collapsed={left ? undefined : ''}
        data-rightbar-collapsed={right ? undefined : ''}
        style={{ gridTemplateColumns: [left ? 'min(24%, 210px)' : '0px', 'minmax(0,1fr)', right ? 'min(26%, 224px)' : '0px'].join(' ') }}>
        <div className="pane-left" aria-hidden={!left}>
          <div>
            <strong><Glyph name="folder" />report-center</strong>
            <span>{title}</span><span>{t('核对测试环境权限', 'Check access')}</span><span>{t('确认接口字段', 'API fields')}</span>
          </div>
        </div>
        <div className="pane-center">
          <strong>{title}</strong>
          <p>{t('给报表加一个 CSV 导出按钮。', 'Add a CSV export button to the report.')}</p>
          <div><BrandMark size={23} periodic={false} />{t('已保留当前筛选条件，导出的文件会按日期命名。', 'I kept the current filters and added the date to each filename.')}</div>
          <button className="textBtn" onClick={() => showRight(!right)}>
            {right ? t('收起变更', 'Hide changes') : t('查看 2 个文件变更', 'View 2 changed files')}<Glyph name="arrow" />
          </button>
        </div>
        <div className="pane-right" data-rightbar-col="" aria-hidden={!right}>
          <div>
            <strong>{t('文件变更', 'Changes')}</strong>
            <span>export.ts <b>+28</b></span><span>export.test.ts <b>+14</b></span>
          </div>
        </div>
      </div>
      {dialog && <Rename title={title} save={rename} dismiss={() => { showDialog(false); renameButton.current.focus() }} />}
    </section>
  </>
}
