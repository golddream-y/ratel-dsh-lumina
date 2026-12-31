import { useEffect, useRef, useState } from 'react'
import { LuminaRing } from '../../../src/client/brand/LuminaRing.tsx'
import { Glyph } from './controls.jsx'

const groups = [
  ['团队协作', [
    ['team', '成员关系', 'M5 14a3 3 0 1 0 0-6 3 3 0 1 0 0 6Zm14-6a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Zm0 13a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5ZM8 11h2c4 0 3-5.5 6.5-5.5M8 11h2c4 0 3 7.5 6.5 7.5'],
    ['members', '成员分工', 'M14 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM3 20c0-8 14-8 14 0m0-16a4 4 0 0 1 0 8m2 3q3 1 3 5'],
    ['tasks', '任务依赖', 'M3 3h7v7H3zM14 14h7v7h-7zM6.5 10v5a2.5 2.5 0 0 0 2.5 2.5h5M14 6h6m-6 4h4'],
  ]],
  ['会话体验', [
    ['sessions', '会话状态', 'M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2ZM8 4v16m4-10h5m-5 4h3'],
    ['send', '新会话与发送', 'm3 10 18-7-7 18-3-8-8-3ZM11 13 21 3'],
    ['thinking', '思考动效', 'M12 12C8 7 7 6 5 6 0 6 0 18 5 18c4 0 10-12 14-12 5 0 5 12 0 12-2 0-3-1-7-6Z'],
    ['tools', '工具执行', 'M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2ZM6 9l3 3-3 3m7 0h5'],
    ['reply', '逐字回复', 'M3 7h18M3 12h13M3 17h8m8-4v8'],
  ]],
  ['界面与外观', [
    ['entrance', '首屏入场', 'm10 4 2.4 6.6L19 13l-6.6 2.4L10 22l-2.4-6.6L1 13l6.6-2.4L10 4ZM19 2v6m-3-3h6'],
    ['surfaces', '面板与浮层', 'M6 17H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11a2 2 0 0 1 2 2v2M10 10h10a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H10a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2Z'],
    ['settings', '动效设置', 'M3 8h3m6 0h9M3 16h9m6 0h3M6 8a3 3 0 1 0 6 0 3 3 0 1 0-6 0Zm6 8a3 3 0 1 0 6 0 3 3 0 1 0-6 0Z'],
  ]],
]
export const scenes = groups.flatMap(([group, items]) => items.map(([id,label]) => ({ id, label, group })))

export function Navigation({scene, dark, night, pause, paused, reduce}) {
  const [open, toggle] = useState(false)
  const trigger = useRef(null)
  useEffect(() => {
    if (!open) return
    function escape(e) {
      if (e.key === 'Escape') { toggle(false); trigger.current.focus() }
    }
    document.addEventListener('keydown', escape)
    return () => document.removeEventListener('keydown', escape)
  }, [open])
  const pauseLabel = reduce ? '系统已开启减少动态' : paused ? '恢复动效' : '暂停动效'
  return (
    <div className="rail" data-open={open} onBlur={e => {
      if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) toggle(false)
    }}>
      <div className="wordmark"><LuminaRing size={32} periodic={false}/>Ratel Lumina</div>
      <button className="browse" ref={trigger} aria-expanded={open} aria-controls="scenes"
        onClick={() => toggle(!open)}>{scene.label}<Glyph name="chevron"/></button>
      {open && <div className="scrim" onClick={() => toggle(false)} />}
      <nav id="scenes" aria-label="原型场景">
        {groups.map(([name, items]) => (
          <div key={name} role="group" aria-label={name}>
            <div className="section-name">{name}</div>
            {items.map(([id, label, d]) => (
              <a key={id} href={'#' + id} aria-current={scene.id === id ? 'page' : undefined}
                onClick={() => toggle(false)}>
                <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none"
                  stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round">
                  <path d={d} />
                </svg>{label}
              </a>
            ))}
          </div>
        ))}
      </nav>
      <div className="options">
        <button onClick={() => pause(!paused)} disabled={reduce} title={pauseLabel} aria-label={pauseLabel}>
          <Glyph name={paused ? 'play' : 'pause'}/><span>{reduce ? '减少动态' : pauseLabel}</span>
        </button>
        <button onClick={() => night(!dark)} title="切换明暗" aria-label="切换明暗" aria-pressed={dark}>
          <Glyph name={dark ? 'sun' : 'moon'}/>
        </button>
        <a href="https://github.com/golddream-y/ratel-dsh-lumina" target="_blank" rel="noopener noreferrer"
          aria-label="在 GitHub 查看 Ratel Lumina 仓库" title="在 GitHub 查看 Ratel Lumina 仓库">
          <svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="currentColor">
            <path d="M12 1C5.92 1 1 5.92 1 12a11 11 0 0 0 7.52 10.44c.55.1.75-.24.75-.53v-2.05c-3.06.66-3.7-1.3-3.7-1.3-.5-1.27-1.22-1.61-1.22-1.61-1-.68.08-.67.08-.67 1.1.08 1.68 1.13 1.68 1.13.98 1.68 2.57 1.2 3.2.92.1-.71.38-1.2.7-1.47-2.45-.28-5.02-1.22-5.02-5.44 0-1.2.43-2.19 1.13-2.96-.11-.28-.49-1.4.11-2.92 0 0 .93-.3 3.03 1.13a10.5 10.5 0 0 1 5.5 0c2.1-1.43 3.02-1.13 3.02-1.13.6 1.52.23 2.64.11 2.92.71.77 1.13 1.76 1.13 2.96 0 4.23-2.58 5.16-5.03 5.43.4.35.75 1.02.75 2.06v3c0 .29.2.64.76.53A11 11 0 0 0 23 12C23 5.92 18.08 1 12 1Z"/>
          </svg>
        </a>
      </div>
    </div>
  )
}
