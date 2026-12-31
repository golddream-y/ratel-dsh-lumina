import { useLayoutEffect, useRef, useState } from 'react'
import { BrandName, SidebarMark } from '../../../src/client/brand/artwork.tsx'
import { runEffects } from '../../../src/client/core/registry.ts'
import { sessionCss } from '../../../src/client/effects/session.ts'
import { installSessionGalaxy } from '../../../src/client/effects/session-galaxy.ts'
import { installSessionSelection } from '../../../src/client/effects/session-selection.ts'
import { installSessionAwareness } from '../../../src/client/effects/session-status.ts'
import { installSidebarGroups } from '../../../src/client/effects/sidebar-groups.ts'
import { en, zh } from '../../../src/client/locales.ts'
import { useLocale } from './locale.jsx'
import { Glyph } from './controls.jsx'
import '../session-rows.css'
import './sessions.css'

const workspaces = {
  'report-center': [
    ['export', ['实现报表导出', 'Export reports'], 'running', ['刚刚', 'Just now'],
      ['给报表页加一个导出功能，保留当前筛选条件。', 'Add an export option to the reports page. Keep the current filters.']],
    ['permission', ['核对测试环境权限', 'Check access'], 'approval', ['刚刚', 'Just now'],
      ['确认测试环境允许读取哪些文件。', 'Check which files we can read in the test environment.']],
    ['api', ['确认接口字段', 'API fields'], 'question', ['1 分钟', '1m'],
      ['统一下载接口的日期格式。', 'Use a consistent date format in the download API.']],
    ['tests', ['运行导出回归测试', 'Test CSV export'], 'failed', ['2 分钟', '2m'],
      ['跑一遍导出回归测试。', 'Run the regression tests for CSV export.']],
    ['docs', ['更新使用说明', 'Update the guide'], 'unread', ['3 分钟', '3m'],
      ['更新报表导出文档。', 'Update the docs for exporting reports.']],
  ],
  'ratel-dsh-lumina': [
    ['review', ['评审侧栏交互方案', 'Sidebar design'], 'review', ['5 分钟', '5m'],
      ['整理一份侧栏状态的交互方案。', 'Propose how to show session states in the sidebar.']],
    ['glass', ['调整光绸质感', 'Silk highlights'], 'running', ['6 分钟', '6m'],
      ['检查光绸在不同缩放比例下的表现。', 'Check how the silk ribbon looks at different zoom levels.']],
    ['budget', ['检查动效性能', 'Motion budget'], 'idle', ['昨天', 'Yesterday'],
      ['整理一份动效回归清单。', 'Make a regression checklist for animations.']],
  ],
}

const phases = {
  running: [['运行中', 'Running'], 'ongoing',
    ['正在检查相关文件，核对实现与测试用例。', 'Checking the implementation against the tests.'], ['模拟完成', 'Finish run']],
  approval: [['待审批', 'Approval'], 'warning',
    ['需要读取工作区中的测试文件。允许本次访问吗？', 'May I read the test files in this workspace?'], ['本次允许', 'Allow once']],
  question: [['待回答', 'Question'], 'warning',
    ['日期显示需要统一。使用本地时区，还是保留 UTC？', 'Should dates use local time or UTC?'], ['使用本地时区', 'Use local time']],
  review: [['计划待审', 'Plan review'], 'warning',
    ['先检查现有实现，再补充交互示例和回归测试。按这个计划继续吗？', 'I’ll review the code, then add examples and regression tests. Shall I proceed?'], ['接受计划', 'Accept plan']],
  failed: [['执行异常', 'Failed'], 'error',
    ['无法连接到测试服务，本轮执行已停止。', 'The run stopped because the test service was unreachable.'], ['重新运行', 'Run again']],
  unread: [['未读', 'Unread'], 'done',
    ['最新结果已就绪，变更和验证步骤已整理在会话里。', 'The results are ready. This session includes the changes and steps to verify them.'], ['标为已读', 'Mark as read']],
  idle: [['空闲', 'Idle'], 'idle',
    ['本轮已结束，随时可以继续。', 'This run is over. You can continue anytime.'], ['开始运行', 'Start run']],
}
const initial = Object.fromEntries(Object.values(workspaces).flat().map(([id, , state]) => [id, state]))
const locales = { en: { bind: () => key => en[key] }, zh: { bind: () => key => zh[key] } }

// Only simulate the host's status snapshot. Let the client own its canvases,
// motion budget, visibility, folded workspace summaries and handoff animations.
function createSource() {
  const listeners = new Set()
  let snapshot
  return {
    getSnapshot: () => snapshot,
    subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn) },
    publish(states) {
      const sessions = new Map(), groups = new Map(), failedGroups = new Set()
      for (const [name, items] of Object.entries(workspaces)) {
        for (const [id] of items) {
          const kind = states[id]
          const request = phases[kind][1] === 'warning'
          if (request) groups.set(name, kind)
          if (kind === 'failed') {
            failedGroups.add(name)
            if (!groups.has(name)) groups.set(name, kind)
          }
          if (kind !== 'idle') sessions.set(id, { kind, requestKey: request ? id + kind : undefined })
        }
      }
      snapshot = { ready: true, sessions, groups, failedGroups }
      listeners.forEach(fn => fn())
    },
  }
}

function navigateTree(event) {
  const row = event.target.closest('[role=treeitem]')
  if (!row) return
  const visible = [...event.currentTarget.querySelectorAll('[role=treeitem]')].filter(item => !item.closest('[hidden]'))
  const index = visible.indexOf(row)
  switch (event.key) {
    case 'ArrowLeft':
      if (row.ariaExpanded === 'true') row.click()
      else if (row.ariaLevel === '2') row.parentElement.previousElementSibling.focus()
      break
    case 'ArrowRight':
      if (row.ariaExpanded === 'false') row.click()
      else if (row.ariaExpanded === 'true') visible[index + 1]?.focus()
      break
    case 'ArrowUp': visible[index - 1]?.focus(); break
    case 'ArrowDown': visible[index + 1]?.focus(); break
    case 'Home': visible[0].focus(); break
    case 'End': visible.at(-1).focus(); break
    default: return
  }
  event.preventDefault()
}

// DSH supplies two short row animations. The production group effect retimes
// them, including the stagger. Measure only after the list layout changes.
function useWorkspaceRows(closed, active) {
  const tree = useRef(null)
  const positions = useRef(null)
  useLayoutEffect(() => {
    if (!active || !tree.current.animate) { positions.current = null; return }
    const rows = [...tree.current.querySelectorAll('[role=treeitem]')].filter(row => !row.closest('[hidden]'))
    const before = positions.current
    const after = new Map(rows.map(row => [row, row.offsetTop]))
    positions.current = after
    if (!before) return
    const moves = []
    for (const [row, y] of after) {
      if (!before.has(row)) {
        moves.push(row.animate([{ opacity: 0 }, { opacity: 1 }], 100))
      } else if (before.get(row) !== y) {
        moves.push(row.animate([
          { transform: 'translateY(' + (before.get(row) - y) + 'px)', opacity: 1 },
          { transform: 'translateY(0)', opacity: 1 },
        ], 200))
      }
    }
    return () => moves.forEach(animation => animation.cancel())
  }, [closed, active])
  return tree
}

function Workspace({ name, items, states, current, choose, expanded, fold }) {
  const { t } = useLocale()
  return (
    <>
      <button className="session-folder" data-row-key={'workspace:' + name}
        role="treeitem" aria-level="1" aria-expanded={expanded} onClick={fold}>
        <span className="session-slot"><Glyph name="folder" /></span>
        <span className="session-chevron" aria-hidden="true">›</span>
        <span className="session-name"><span>{name}</span></span>
        <span />
      </button>
      <div role="group" aria-label={name} hidden={!expanded}>
        {items.map(([id, titles, , time]) => {
          const [labels, dot] = phases[states[id]]
          const title = t(...titles), label = t(...labels)
          const pending = dot === 'warning'
          return (
            <button className="session-item" key={id} role="treeitem" aria-level="2"
              data-row-key={'session:' + id} aria-selected={id === current}
              aria-label={title + t('，', ', ') + label} title={title + ' · ' + label} onClick={() => choose(id)}>
              <span className="session-slot">
                <span className="session-mark" data-state={dot} aria-hidden="true" />
              </span>
              <span className="session-name">{title}</span>
              <span className="session-time"><span aria-hidden={pending || undefined}>{pending ? label : t(...time)}</span></span>
            </button>
          )
        })}
      </div>
    </>
  )
}

export function Sessions({ motion, config, update, dark }) {
  const { lang, t } = useLocale()
  const [states, setStates] = useState(initial)
  const [current, choose] = useState('export')
  const [closed, setClosed] = useState({})
  const [source] = useState(createSource)
  const completed = useRef(null)
  const { sessionActivity, sessionAwareness, brand } = config.effects
  const active = motion && sessionActivity
  const tree = useWorkspaceRows(closed, motion && config.effects.groupMotion)
  const [workspace, rows] = Object.entries(workspaces).find(([, items]) => items.some(([id]) => id === current))
  const [, title, , , prompt] = rows.find(([id]) => id === current)
  const phase = states[current]
  const [label, , reply, action] = phases[phase]

  useLayoutEffect(() => source.publish(states), [source, states])
  useLayoutEffect(() => runEffects(
    { master: config.master, enabled: id => config.effects[id] && (motion || id === 'sessionAwareness') },
    {
      sessionAwareness: () => installSessionAwareness(source, active, locales[lang]),
      sessionActivity: () => installSessionGalaxy(key => () => completed.current === key),
      sessionSelection: () => installSessionSelection(config.intensity),
      groupMotion: installSidebarGroups,
    },
  ), [source, config, active, motion, dark, lang])

  function change(next, success = false) {
    // Manual changes to idle, errors and cancellations aren't successful turns.
    completed.current = success ? 'session:' + current : null
    setStates({ ...states, [current]: next })
    if (closed[workspace]) setClosed({ ...closed, [workspace]: false })
  }
  function advance() {
    change(phase === 'running' || phase === 'unread' ? 'idle' : 'running', phase === 'running')
  }
  function reset() {
    completed.current = null
    setStates(initial)
    setClosed({})
    choose('export')
  }
  return (
    <>
      <style>{sessionCss()}</style>
      <div className="heading">
        <div>
          <h1>{t('会话状态', 'Session states')}</h1>
          <p>{t('选一条会话切换状态，或折叠工作区查看待处理提醒。', 'Select a session to change its state, or collapse a workspace to see alerts.')}</p>
        </div>
        <button className="textBtn" onClick={reset}><Glyph name="reset" />{t('重置演示', 'Reset')}</button>
      </div>
      <section className="surface sessions-demo">
        <div className="sessions-sidebar">
          <div className="sessions-brand" aria-label="DeepSeek Harness">
            {brand && config.master
              ? <><SidebarMark preset={config.brandMark} size={24} periodic={motion} /><BrandName /></>
              : 'DeepSeek Harness'}
          </div>
          <div className="sessions-caption">{t('工作区', 'Workspaces')}</div>
          <div ref={tree} className="session-tree" role="tree" aria-label={t('工作区会话', 'Workspace sessions')} onKeyDown={navigateTree}>
            {Object.entries(workspaces).map(([name, items]) => (
              <Workspace key={name} name={name} items={items} states={states} current={current}
                choose={choose} expanded={!closed[name]} fold={() => setClosed({ ...closed, [name]: !closed[name] })} />
            ))}
          </div>
        </div>
        <div className="sessions-inspector">
          <div className="sessions-title"><strong>{t(...title)}</strong>
            <span className="sessions-state" data-phase={phase} role="status">{t(...label)}</span>
          </div>
          <div className="sessions-chat">
            <div className="sessions-prompt">{t(...prompt)}</div>
            <div className="sessions-response">
              <Glyph name="code" />
              <div>
                <div className="sessions-meta">{workspace}</div>
                <p>{t(...reply)}</p>
                <div className="sessions-commands">
                  {phase === 'approval' && <button className="textBtn" onClick={() => change('idle')}>{t('拒绝', 'Deny')}</button>}
                  {phase === 'question' && <button className="textBtn" onClick={() => change('running')}>{t('保留 UTC', 'Keep UTC')}</button>}
                  <button className="primary" onClick={advance}>{t(...action)}<Glyph name="arrow" /></button>
                </div>
              </div>
            </div>
          </div>
          <div className="sessions-controls">
            <label>{t('演示状态', 'State')}
              <select value={phase} onChange={e => change(e.target.value)}>
                {Object.entries(phases).map(([key, [name]]) => <option key={key} value={key}>{t(...name)}</option>)}
              </select>
            </label>
            <label><input type="checkbox" checked={sessionAwareness} disabled={!config.master}
              onChange={e => update({ effects: { sessionAwareness: e.target.checked } })} />{t('状态提示', 'Indicators')}</label>
            <label><input type="checkbox" checked={sessionActivity} disabled={!config.master}
              onChange={e => update({ effects: { sessionActivity: e.target.checked } })} />{t('会话动效', 'Motion')}</label>
          </div>
        </div>
      </section>
      <p className="foot">{t('示例会话 · 所有操作仅在本页生效，不会授予权限或执行命令。', 'These sample sessions can’t grant permissions or run commands.')}</p>
    </>
  )
}
