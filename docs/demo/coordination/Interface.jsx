import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { BrandMark } from '../../../src/client/brand/artwork.tsx'
import { runEffects } from '../../../src/client/core/registry.ts'
import { installHero } from '../../../src/client/effects/hero.ts'
import { installPanels } from '../../../src/client/effects/panels.ts'
import { installSurfaceMotion } from '../../../src/client/effects/surface-motion.ts'
import { Choice, Glyph } from './controls.jsx'
import './interface.css'

const intensities = ['subtle', 'normal', 'vivid']

export function Entrance({ config, motion, update }) {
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
  }, [enabled, config.intensity, take])

  return <>
    <div className="heading">
      <div><h1>首屏入场</h1><p>打开新会话，鲸鱼和标题逐笔显现，粒子聚成输入框。</p></div>
      <button className="primary" disabled={!enabled} onClick={() => replay(take + 1)}>
        <Glyph name="reset" />重新播放
      </button>
    </div>
    <section className="surface entry-preview">
      <div className="entry-stage" data-phase="hero">
        <div className="entry-title">
          <span><span data-slot="conversation.hero.brand.mark">
            {enabled && Mark ? <Mark size={36} /> : <BrandMark size={36} periodic={false} />}
          </span></span>
          <span><span>探索未至之境</span><span className="entry-badge">预览版</span></span>
        </div>
        <div className="entry-controls">
          <button title="切换示例工作区" onClick={() => switchProject(!project)}>
            <Glyph name="folder" />{project ? 'report-center' : 'lumina'}<Glyph name="chevron" />
          </button>
          <span data-slot="conversation.hero.workspace" />
          <span data-slot="conversation.hero.agentPreset">
            <button title="切换示例模式" onClick={() => switchMode(!plan)}>
              <Glyph name={plan ? 'sample' : 'code'} />{plan ? '计划模式' : '标准模式'}<Glyph name="chevron" />
            </button>
          </span>
        </div>
        <div className="entry-card" data-composer-card="">
          <span>描述你想要构建的内容，/ 调用指令，@ 文件或对话</span>
          <div>
            <Glyph name="plus" />工作区内修改
            <span>DeepSeek V4.1 Flash</span>
            <a href="#send" aria-label="体验发送转场" title="体验发送转场"><Glyph name="up" /></a>
          </div>
        </div>
      </div>
      <div className="entry-options">
        动效强度
        <Choice label="动效强度" names={['柔和', '标准', '鲜明']} value={intensities.indexOf(config.intensity)}
          update={i => update({ intensity: intensities[i] })} />
      </div>
    </section>
    <p className="foot">{enabled ? '切换强度即可重播。入场时点击输入框，可直接结束动画。' : '当前为静态预览，开启首屏入场并恢复播放后可重播。'}</p>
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
  const ref = useRef(null)
  const [text, edit] = useState(title)
  const close = () => { ref.current.close(); dismiss() }
  useLayoutEffect(() => {
    const dialog = ref.current
    preserveTheme(dialog)
    dialog.showModal()
    dialog.querySelector('input').select()
  }, [])
  return <dialog ref={ref} className="pane-dialog" role="dialog" aria-modal="true" aria-label="重命名会话"
    onCancel={event => { event.preventDefault(); close() }}
    onClick={event => { if (event.target === ref.current) close() }}>
    <form onSubmit={event => { event.preventDefault(); if (text.trim()) { save(text.trim()); close() } }}>
      <label>重命名会话<input value={text} maxLength={32} onChange={event => edit(event.target.value)} /></label>
      <div>
        <button onClick={close} type="button">取消</button>
        <button className="primary" disabled={!text.trim()}>保存</button>
      </div>
    </form>
  </dialog>
}

export function Surfaces({ config, motion }) {
  const [left, showLeft] = useState(true)
  const [right, showRight] = useState(false)
  const [menu, showMenu] = useState(false)
  const [dialog, showDialog] = useState(false)
  const [title, rename] = useState('实现报表导出')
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
      <div><h1>面板与浮层</h1><p>展开两侧面板，试试菜单和重命名弹框的进出效果。</p></div>
    </div>
    <section className="surface pane-preview">
      <div className="pane-tools">
        <button aria-pressed={left} onClick={() => showLeft(!left)}>左侧栏</button>
        <button aria-pressed={right} onClick={() => showRight(!right)}>右侧栏</button>
        <button ref={renameButton} aria-haspopup="dialog" onClick={() => showDialog(true)}>弹框</button>
        <div ref={menuRoot}>
          <button aria-expanded={menu} onClick={() => showMenu(!menu)}>菜单<Glyph name="chevron" /></button>
          {menu && <div className="pane-menu" ref={preserveTheme} data-menu-material="translucent" data-side="bottom">
            <button onClick={() => { showMenu(false); showDialog(true) }}><Glyph name="sample" />重命名会话</button>
            <button onClick={() => { showMenu(false); showRight(!right) }}><Glyph name="code" />{right ? '收起' : '查看'}文件变更</button>
            <button onClick={() => { showMenu(false); showLeft(false); showRight(false) }}><Glyph name="minus" />收起两侧面板</button>
          </div>}
        </div>
      </div>
      <div className="pane-grid" data-sidebar-collapsed={left ? undefined : ''}
        data-rightbar-collapsed={right ? undefined : ''}
        style={{ gridTemplateColumns: [left ? 'min(24%, 210px)' : '0px', 'minmax(0,1fr)', right ? 'min(26%, 224px)' : '0px'].join(' ') }}>
        <div className="pane-left" aria-hidden={!left}>
          <div>
            <strong><Glyph name="folder" />report-center</strong>
            <span>{title}</span><span>核对测试环境权限</span><span>确认接口字段</span>
          </div>
        </div>
        <div className="pane-center">
          <strong>{title}</strong>
          <p>给报表加一个 CSV 导出按钮。</p>
          <div><BrandMark size={23} periodic={false} />已保留当前筛选条件，导出的文件会按日期命名。</div>
          <button className="textBtn" onClick={() => showRight(!right)}>
            {right ? '收起变更' : '查看 2 个文件变更'}<Glyph name="arrow" />
          </button>
        </div>
        <div className="pane-right" data-rightbar-col="" aria-hidden={!right}>
          <div>
            <strong>文件变更</strong>
            <span>export.ts <b>+28</b></span><span>export.test.ts <b>+14</b></span>
          </div>
        </div>
      </div>
      {dialog && <Rename title={title} save={rename} dismiss={() => { showDialog(false); renameButton.current.focus() }} />}
    </section>
  </>
}
