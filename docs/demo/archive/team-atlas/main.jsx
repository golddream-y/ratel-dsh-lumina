import { useState, useEffect, useMemo, useRef } from 'react'
import { createRoot } from 'react-dom/client'
import { MemberBadge, memberBadges } from '../../../../src/client/team/MemberBadge.tsx'
import { memberStatus } from '../../../../src/client/team/MemberGraph.tsx'
import { memberStyle } from '../../../../src/client/team/member-style.ts'
import { TeamSignature } from '../../../../src/client/team/TeamSignature.tsx'
import { Icon, Tool } from '../../../../src/client/team/atlas/icons.tsx'
import { makeMembers } from '../../team-atlas/fixtures.js'
import { Graph } from '../../../../src/client/team/atlas/Graph.tsx'
import { atlasStyle } from '../../../../src/client/team/atlas/style.ts'
import './atlas.css'

const params = new URLSearchParams(location.search)
const scenes = [
  ['mixed', '混合状态', 'Mixed'],
  ['idle', '本轮结束', 'All resting'],
  ['restart', '3 人重启', 'Restart 3'],
  ['all', '全员运行', 'All running'],
]
const sizes = [3, 5, 20, 50, 150]

function usePlaying(enabled) {
  const [available, setAvailable] = useState(false)
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const sync = () => setAvailable(!mq.matches && !document.hidden && document.hasFocus())
    const events = [
      [mq, 'change'],
      [document, 'visibilitychange'],
      [window, 'blur'],
      [window, 'focus'],
    ]
    events.forEach(([target, name]) => target.addEventListener(name, sync))
    sync()
    return () => events.forEach(([target, name]) => target.removeEventListener(name, sync))
  }, [])
  return available && enabled
}

function Chat({ person, parent, badge, locale, close }) {
  const dialog = useRef(null)
  const zh = locale === 'zh'
  useEffect(() => {
    dialog.current.showModal()
  }, [])
  const update = {
    running: zh ? '正在执行这项分工，结果会在这里同步。' : 'Working on this assignment. Results will appear here.',
    done: zh ? '本轮已结束，等待下一条指令。' : 'This turn ended. Waiting for the next instruction.',
    idle: zh ? '目前没有正在运行的操作。' : 'No actions are running.',
    failed: zh ? '执行失败，正在等待检查运行记录。' : 'The run failed. Review the execution log.',
  }
  return (
    <dialog
      ref={dialog}
      onCancel={close}
      aria-label={zh ? '示例会话' : 'Example chat'}
      onClick={(e) => {
        if (e.target === dialog.current) close()
      }}
    >
      <div className="chatbox">
        <div className="line">
          <span>{zh ? '示例会话' : 'Sample chat'}</span>
          <Tool icon="close" label={zh ? '关闭' : 'Close'} onClick={close} />
        </div>
        <h2>
          <MemberBadge badge={badge} status={person.status} />
          {person.name}
        </h2>
        {parent && (
          <p>
            {zh ? '来自 ' : 'From '}
            {parent.name}
          </p>
        )}
        <div className="bubble">{person.description}</div>
        <p>{update[person.status]}</p>
        <button className="action" onClick={close}>
          {zh ? '返回团队' : 'Back to team'}
        </button>
      </div>
    </dialog>
  )
}

function App() {
  const [locale, setLocale] = useState(params.get('lang') === 'en' ? 'en' : 'zh')
  const [count, setCount] = useState(sizes.includes(+params.get('count')) ? +params.get('count') : 50)
  const [scene, setScene] = useState(scenes.find((s) => s[0] === params.get('scene'))?.[0] || 'mixed')
  const [nested, setNested] = useState(params.get('scene') === 'nested' || params.get('nested') === '1')
  const [motion, setMotion] = useState(true)
  const [theme, setTheme] = useState(params.get('theme') === 'dark' ? 'dark' : 'light')
  const [narrow, setNarrow] = useState(params.has('narrow'))
  const [wide, setWide] = useState(false)
  const [paneWidth, setPaneWidth] = useState(432)
  const [selected, setSelected] = useState(null)
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('all')
  const [chat, setChat] = useState(null)
  const [shared, setShared] = useState(false)
  const [pick, setPick] = useState(false)
  const [fold, setFold] = useState(false)
  const zh = locale === 'zh'
  const t = (a, b) => (zh ? a : b)
  const controls = useRef(null),
    list = useRef(null),
    lastTop = useRef(0),
    input = useRef(null)
  const playing = usePlaying(motion)
  const members = useMemo(() => makeMembers(count, scene, locale, nested), [count, scene, locale, nested])
  const badges = useMemo(() => memberBadges(members), [members])
  const directory = new Map(members.map((p) => [p.id, p]))
  const current = directory.get(selected)
  const lineage = []
  for (let p = directory.get(current?.parentId); p && !lineage.includes(p); p = directory.get(p.parentId)) {
    lineage.unshift(p)
  }
  const person = directory.get(chat)
  const counts = members.reduce(
    (sum, m) => {
      sum[m.status] = (sum[m.status] || 0) + 1
      return sum
    },
    { all: members.length },
  )
  const options = ['all', 'running', 'failed', 'done', 'idle'].filter((s) => counts[s] || filter === s)
  const query = search.toLowerCase().trim()
  const filtered = members.filter(
    (m) =>
      (filter === 'all' || filter === m.status) &&
      (m.name + ' ' + m.description + ' ' + (directory.get(m.parentId)?.name || '')).toLowerCase().includes(query),
  )
  const matches = query || filter !== 'all' ? new Set(filtered.map((m) => m.id)) : null
  const tasks = useMemo(
    () => [
      ...members.slice(1, Math.min(7, members.length - 1)).map((owner, i) => ({
        id: 'report-' + i,
        owner,
        subject: owner.description,
        done: i === 2,
      })),
      { id: 'unassigned', subject: t('核对大文件导出结果', 'Check large file exports') },
    ],
    [members],
  )
  function select(id, ensure = false) {
    const next = ensure || selected !== id ? id : null
    if (next && !selected && list.current) lastTop.current = list.current.scrollTop
    setSelected(next)
    setPick(false)
    setSearch('')
    setFilter('all')
    if (next && wide && !ensure) setWide(false)
    if (next) setFold(false)
    if (list.current) list.current.scrollTop = 0
  }
  useEffect(() => {
    if (!selected && list.current) list.current.scrollTop = lastTop.current
  }, [selected])
  function changeCount(n) {
    if (current && members.indexOf(current) > n) select(null)
    if (Math.abs(n - count) > 1 && (!current || members.indexOf(current) > n)) controls.current.reset()
    setCount(n)
  }
  function clear() {
    setFilter('all')
    setSearch('')
    setPick(false)
    setSelected(null)
    lastTop.current = 0
    if (list.current) list.current.scrollTop = 0
  }
  useEffect(() => {
    document.documentElement.lang = zh ? 'zh-CN' : 'en'
    document.title = t('Agent 协作图谱', 'Agent graph') + ' · Ratel Lumina'
  }, [locale])
  useEffect(() => {
    function onKey(e) {
      if (e.key === 'Escape' && !chat && !e.defaultPrevented && !e.target.closest('.stage')) {
        if (wide) setWide(false)
        else if (search || pick) {
          setSearch('')
          setPick(false)
          setFilter('all')
        } else if (selected) select(null)
      }
      if (e.key === '/' && !chat && e.target.tagName !== 'INPUT' && !e.metaKey && !e.ctrlKey) {
        e.preventDefault()
        setWide(false)
        setFold(false)
        setPick(true)
        requestAnimationFrame(() => input.current?.focus())
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })
  const filterName = (s) =>
    s === 'all'
      ? t('全部', 'All')
      : s === 'failed'
        ? t('失败', 'Failed')
        : s === 'done'
          ? t('本轮结束', 'Ended')
          : memberStatus(s, locale)
  const searching = pick || matches
  const showTasks = shared && !searching
  const rows = current && !searching ? [current] : filtered
  const taskRows = current ? tasks.filter((a) => a.owner === current) : tasks
  function gotoChat(id) {
    setChat(id)
  }
  function memberRow(p) {
    const up = directory.get(p.parentId)
    return (
      <li key={p.id} data-row={p.id} data-lm-status={p.status}>
        <button className="row" aria-pressed={p === current} onClick={() => select(p.id, !!searching)}>
          <MemberBadge badge={badges.get(p.id)} status={p.status} />
          <span className="copy">
            <span className="name">
              <b>{p.name}</b>
              <small>{memberStatus(p.status, locale)}</small>
            </span>
            <span className="desc">{p.description}</span>
            {up && up !== members[0] && (
              <span className="parent">
                {t('来自 ', 'From ')}
                {up.name}
              </span>
            )}
          </span>
        </button>
        <Tool
          icon="jump"
          size={16}
          label={t('打开会话 · ', 'Open chat · ') + p.name}
          onClick={() => gotoChat(p.id)}
        />
      </li>
    )
  }
  return (
    <div className="preview" data-theme={theme} data-playing={playing} data-lumina-team="">
      <style>{memberStyle + atlasStyle}</style>
      <header className="bar">
        <div className="brand">
          <TeamSignature zh={zh} />
          <span className="slash">/</span>
          <h1>{t('协作图谱', 'Agent graph')}</h1>
          <small>{t('原型', 'Prototype')}</small>
        </div>
        <div className="samples">
          <span className="countLabel">{t('子 Agent', 'Agents')}</span>
          <div className="sizes" role="group" aria-label={t('子 Agent 数量', 'Number of agents')}>
            {sizes.map((n) => (
              <button key={n} aria-pressed={count === n} onClick={() => changeCount(n)}>
                {n}
              </button>
            ))}
            <Tool
              icon="plus"
              size={15}
              disabled={count >= 150}
              label={t('加入一名子 Agent', 'Add one agent')}
              onClick={() => changeCount(count + 1)}
            />
          </div>
          <label className="scenes">
            <Icon name="activity" size={16} />
            <select
              value={scene}
              aria-label={t('演示场景', 'Scenario')}
              onChange={(e) => setScene(e.target.value)}
            >
              {scenes.map(([id, cn, en]) => (
                <option key={id} value={id}>
                  {zh ? cn : en}
                </option>
              ))}
            </select>
            <Icon name="chevron" size={14} />
          </label>
        </div>
        <div className="tools">
          <button
            className="tool hierarchy"
            aria-label={t('多级委派', 'Nested delegation')}
            aria-pressed={nested}
            title={
              nested ? t('切回直属委派', 'Show direct delegation') : t('演示多级委派', 'Show nested delegation')
            }
            onClick={() => setNested(!nested)}
          >
            <Icon name="hierarchy" size={17} />
            <span>{t('多级委派', 'Nested')}</span>
          </button>
          <Tool
            icon={motion ? 'pause' : 'play'}
            label={motion ? t('暂停动效', 'Pause motion') : t('恢复动效', 'Resume motion')}
            onClick={() => setMotion(!motion)}
          />
          <Tool
            icon="sidebar"
            label={narrow ? t('返回宽屏', 'Wide layout') : t('右栏预览', 'Sidebar preview')}
            aria-pressed={narrow}
            onClick={() => {
              setWide(false)
              setNarrow(!narrow)
            }}
          />
          <Tool
            icon={theme === 'dark' ? 'sun' : 'moon'}
            label={t('切换明暗主题', 'Switch theme')}
            onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
          />
          <button
            className="tool language"
            onClick={() => setLocale(zh ? 'en' : 'zh')}
            aria-label={t('English', '简体中文')}
          >
            {t('EN', '中')}
          </button>
        </div>
      </header>
      <div className="surface" data-narrow={narrow && !wide} style={{ '--pane': paneWidth + 'px' }}>
        {narrow && !wide && (
          <div className="gauge">
            <Icon name="sidebar" size={26} />
            <b>{t('右栏预览', 'Sidebar preview')}</b>
            <span>{paneWidth} px</span>
            <p>{t('拖动分隔线调整栏宽', 'Drag the divider to resize')}</p>
            <div>
              {[320, 432, 640].map((px) => (
                <button key={px} aria-pressed={paneWidth === px} onClick={() => setPaneWidth(px)}>
                  {px}
                </button>
              ))}
            </div>
          </div>
        )}
        <main className="workspace" data-wide={wide} data-folded={fold && !wide}>
          {narrow && !wide && (
            <div
              className="grip"
              role="separator"
              aria-orientation="vertical"
              tabIndex={0}
              aria-label={t('调整栏宽', 'Resize sidebar')}
              aria-valuenow={paneWidth}
              aria-valuemin={280}
              aria-valuemax={820}
              onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)}
              onPointerMove={(e) => {
                if (e.currentTarget.hasPointerCapture(e.pointerId))
                  setPaneWidth(Math.max(280, Math.min(820, window.innerWidth - e.clientX)))
              }}
              onKeyDown={(e) => {
                if (e.key === 'ArrowLeft' || e.key === 'ArrowRight')
                  setPaneWidth(Math.max(280, Math.min(820, paneWidth + (e.key === 'ArrowLeft' ? 24 : -24))))
              }}
            />
          )}
          <section className="mapPane">
            <div className="heading">
              <div>
                <h2>{t('团队概览', 'Team overview')}</h2>
                <div className="stats">
                  <span>
                    {members.length}
                    {t(' 名成员', ' members')}
                  </span>
                  <i />
                  <span data-lm-status="running">
                    {counts.running || 0} {t('人运行中', 'running')}
                  </span>
                  {!!counts.failed && (
                    <button
                      data-lm-status="failed"
                      onClick={() => {
                        clear()
                        setFilter('failed')
                        setWide(false)
                        setFold(false)
                      }}
                    >
                      {counts.failed} {t('人失败', 'failed')}
                    </button>
                  )}
                </div>
              </div>
              <button
                className="find"
                title={t('查找成员', 'Find member')}
                onClick={() => {
                  setWide(false)
                  setFold(false)
                  setPick(true)
                  requestAnimationFrame(() => input.current?.focus())
                }}
              >
                <Icon name="search" size={16} />
                {t('查找成员', 'Find member')}
                <kbd>/</kbd>
              </button>
            </div>
            <Graph
              {...{ members, badges, selected, select, locale, playing, matches, wide, controls }}
              toggleWide={() => setWide(!wide)}
            />
          </section>
          <aside className="directory" hidden={wide}>
            <div className="subheading">
              <button
                className="switch"
                aria-pressed={!shared}
                onClick={() => {
                  clear()
                  setShared(false)
                  setFold(false)
                }}
              >
                {t('成员分工', 'Assignments')}
              </button>
              <button
                className="switch"
                aria-pressed={shared}
                onClick={() => {
                  clear()
                  setShared(true)
                  setFold(false)
                }}
              >
                {t('共享任务', 'Shared tasks')}
              </button>
              <div className="right">
                {(current || searching) && (
                  <button className="clear" onClick={() => select(null)}>
                    {t('查看全部', 'View all')}
                  </button>
                )}
                <Tool
                  icon={fold ? 'restore' : 'chevron'}
                  label={fold ? t('展开', 'Expand') : t('收起', 'Collapse')}
                  onClick={() => setFold(!fold)}
                />
              </div>
            </div>
            <div className="contents" hidden={fold}>
              {(!current || searching) && (
                <>
                  <label className="query">
                    <Icon name="search" size={16} />
                    <input
                      aria-label={t('查找成员', 'Find member')}
                      ref={input}
                      value={search}
                      onFocus={() => {
                        if (shared) setPick(true)
                      }}
                      placeholder={t('搜索成员或分工', 'Search people or assignments')}
                      onChange={(e) => {
                        setSearch(e.target.value)
                        setPick(true)
                        list.current.scrollTop = 0
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && !e.nativeEvent.isComposing && filtered.length) {
                          select(filtered[0].id, true)
                          setSearch('')
                          setFilter('all')
                          setPick(false)
                        }
                      }}
                    />
                    {searching && (
                      <Tool icon="close" label={t('清空搜索', 'Clear search')} size={15} onClick={clear} />
                    )}
                  </label>
                  {!showTasks && (
                    <div className="filters">
                      {options.map((s) => (
                        <button
                          key={s}
                          aria-pressed={filter === s}
                          onClick={() => {
                            setFilter(s)
                            list.current.scrollTop = 0
                          }}
                        >
                          {filterName(s)} <span>{counts[s] || 0}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </>
              )}
              <div className="roster" ref={list}>
                {!showTasks && !rows.length && <p className="empty">{t('没有匹配的成员', 'No matches')}</p>}
                <ul>{(!showTasks || current) && rows.map(memberRow)}</ul>
                {current && !searching && (
                  <div className="details">
                    {!!lineage.length && (
                      <nav className="lineage" aria-label={t('委派路径', 'Delegation path')}>
                        {lineage.map((p) => (
                          <button key={p.id} onClick={() => select(p.id)}>
                            {p.name}
                          </button>
                        ))}
                        <span aria-current="true">{current.name}</span>
                      </nav>
                    )}
                    <div>
                      <button className="action" onClick={() => controls.current.inspect(current.id)}>
                        <Icon name="focus" size={16} />
                        {t('聚焦分支', 'Focus branch')}
                      </button>
                      <button className="action" onClick={() => gotoChat(current.id)}>
                        <Icon name="jump" size={16} />
                        {t('打开会话', 'Open chat')}
                      </button>
                    </div>
                  </div>
                )}
                {showTasks && (
                  <ul className="tasks">
                    {!taskRows.length && <p className="empty">{t('暂无负责的任务', 'No tasks assigned')}</p>}
                    {taskRows.map((a) => (
                      <li key={a.id}>
                        <Icon name="task" />
                        <div>
                          <b>{a.subject}</b>
                          <p>
                            {a.done
                              ? t('已完成', 'Complete')
                              : a.owner
                                ? t('进行中', 'In progress')
                                : t('可认领', 'Ready')}
                          </p>
                        </div>
                        {a.owner ? (
                          <button onClick={() => select(a.owner.id)}>
                            <MemberBadge badge={badges.get(a.owner.id)} status={a.owner.status} />
                            {a.owner.name}
                          </button>
                        ) : (
                          <span>{t('未分配', 'Unassigned')}</span>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </aside>
        </main>
      </div>
      {person && (
        <Chat
          {...{ person, locale }}
          parent={directory.get(person.parentId)}
          badge={badges.get(person.id)}
          close={() => setChat(null)}
        />
      )}
    </div>
  )
}
createRoot(document.getElementById('app')).render(<App />)
