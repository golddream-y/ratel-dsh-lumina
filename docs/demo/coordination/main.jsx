import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { LuminaRing } from '../../../src/client/brand/LuminaRing.tsx'
import { Graph } from '../../../src/client/team/atlas/Graph.tsx'
import { memberStyle } from '../../../src/client/team/member-style.ts'
import { atlasStyle } from '../../../src/client/team/atlas/style.ts'
import { MemberBadge, memberBadges } from '../../../src/client/team/MemberBadge.tsx'
import { drawThinking } from '../../../src/client/effects/thinking-painter.ts'
import { makeMembers } from '../team-atlas/fixtures.js'
import './style.css'

function Glyph({ name }) {
  const paths = {
    play: 'M7 4 20 12 7 20Z',
    pause: 'M8 5v14M16 5v14',
    reset: 'M4 5v6h6M4 11a8 8 0 1 1 2 7',
    moon: 'M20 14A9 9 0 0 1 10 3a9 9 0 1 0 10 11Z',
    sun: 'M17 12a5 5 0 1 0-10 0 5 5 0 0 0 10 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1',
    plus: 'M5 12h14M12 5v14',
    minus: 'M5 12h14',
    check: 'M4 12l5 5L20 6',
    arrow: 'M5 12h14m-6-6 6 6-6 6',
    code: 'm7 6-5 6 5 6m10-12 5 6-5 6M14 4l-4 16',
    lock: 'M5 10h14v11H5ZM8 10V7a4 4 0 0 1 8 0v3M12 14v3',
    up: 'M12 20V4m-7 7 7-7 7 7',
  }
  return (
    <svg
      aria-hidden="true"
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={paths[name]} />
    </svg>
  )
}
function Choice({ names, value, update, label }) {
  return (
    <div className="choice" role="group" aria-label={label}>
      {names.map((name, i) => (
        <button key={name} aria-pressed={value === i} onClick={() => update(i)}>
          {name}
        </button>
      ))}
    </div>
  )
}
function Thinking({ motion }) {
  const [variant, choose] = useState(0),
    [skin, theme] = useState(0),
    [done, finish] = useState(false),
    [time, tick] = useState(0)
  useEffect(() => {
    if (!motion || done) return
    const t = setInterval(() => tick((i) => i + 1), 1000)
    return () => clearInterval(t)
  }, [motion, done])
  const inline = useRef(null),
    art = useRef(null),
    elapsed = useRef(0)
  useLayoutEffect(() => {
    if (done) return
    let frame,
      previous = performance.now()
    function render(now) {
      const dt = now - previous
      if (dt === 0 || dt >= 1000 / 30 - 1) {
        previous = now
        elapsed.current += Math.min(dt, 80) / 1000
        const mode = variant ? 'pearl' : 'current'
        drawThinking(art.current.getContext('2d'), mode, elapsed.current)
        drawThinking(inline.current.getContext('2d'), mode, elapsed.current)
      }
      if (motion) frame = requestAnimationFrame(render)
    }
    render(previous)
    return () => cancelAnimationFrame(frame)
  }, [variant, done, motion])
  function restart() {
    elapsed.current = 0
    tick(0)
    finish(false)
  }
  return (
    <>
      <div className="heading">
        <div>
          <h1>思考动效</h1>
          <p>保留原有的状态文案和计时，只替换左侧的等待图标。</p>
        </div>
        <Choice names={['DSH 默认', 'Claude Style']} value={skin} update={theme} label="外观示意" />
      </div>
      <section className="surface split">
        <div className={'chat ' + (skin ? 'claude' : '')}>
          <div className="rowtitle">
            报表中心 <span>/</span> 导出 CSV 报表
          </div>
          <div className="dialogue">
            <div className="message">帮我给报表页加个 CSV 导出，注意只读账号的权限。</div>
            <div className="reply">我先检查导出接口和权限配置，再安排前端与回归测试。</div>
            <div className="toolrow">
              <Glyph name="code" />
              读取文件 <span>reports/export.ts</span>
            </div>
            <div className="waiting" key={String(done) + variant}>
              {done ? (
                <Glyph name="check" />
              ) : (
                <canvas className="light" ref={inline} width={64} height={64} aria-hidden="true" />
              )}
              {done ? '已停止' : skin ? '思考中' : '深度求索中'}
              <span>
                {skin ? '· ' + time + ' 秒' : '，用时 ' + time + ' 秒'}
                {!done && ' …'}
              </span>
            </div>
          </div>
          <div className="composer">
            <span>发送消息或创建任务</span>
            <div>
              <Glyph name="plus" />
              <span>标准模式</span>
              <button
                aria-label={done ? '重新演示' : '停止演示'}
                title={done ? '重新演示' : '停止演示'}
                onClick={done ? restart : () => finish(true)}
              >
                {done ? <Glyph name="reset" /> : <i />}
              </button>
            </div>
          </div>
        </div>
        <div className="material">
          <div className="materialTop">
            图标细节 <span>放大预览</span>
          </div>
          <div className="showcase">
            {done ? (
              <span className="stopped">演示已停止</span>
            ) : (
              <canvas className="detail" ref={art} width={360} height={360} aria-hidden="true" />
            )}
          </div>
          <Choice
            names={['心流', '凝光']}
            value={variant}
            update={(i) => {
              choose(i)
              if (done) restart()
            }}
            label="思考动效方案"
          />
          <p>
            {variant ? '冷暖光晕在球心交融，外沿随呼吸轻轻起伏。' : '一道亮光穿过交叠的光带，左右两侧交替舒展。'}
          </p>
          <button className="textBtn" onClick={restart}>
            <Glyph name="reset" />
            重新演示
          </button>
        </div>
      </section>
      <p className="foot">示例对话 · 可切换外观、暂停动效，或点击输入框中的停止按钮。</p>
    </>
  )
}

const sizes = [3, 4, 5, 20, 50, 150]
const people = [
  ['lead', '主 Agent', '协调成员并汇总验证结果'],
  ['api', '接口开发', '实现 CSV 流式导出'],
  ['ui', '前端开发', '添加导出按钮和进度反馈'],
  ['auth', '权限核对', '确认只读账号的导出权限'],
  ['qa', '回归测试', '用只读账号验证下载行为'],
]
const steps = [
  [
    '委派',
    '已分配工作',
    '主 Agent 分配了接口、前端、权限核对和测试工作。',
    'running running running running idle',
    'lead',
  ],
  [
    '执行',
    '并行处理',
    '接口和页面同时开发。测试要等权限规则确认后才能开始。',
    'running running running running idle',
    'api',
  ],
  [
    '待处理',
    '权限核对需要你的回应',
    '只读账号可以导出报表吗？这项决定会影响回归测试。',
    'running done done question idle',
    'auth',
  ],
  [
    '解除阻塞',
    '回归测试已启动',
    '权限规则已确认。测试成员正在验证只读账号无法下载。',
    'running done done done running',
    'qa',
  ],
  [
    '回传',
    '主 Agent 已收到测试结果',
    '回归测试通过。结果沿原分支返回，主 Agent 开始汇总。',
    'running done done done done',
    'qa',
  ],
]
function scenario(count, step, status, nested) {
  const states = status.split(' ')
  const core = people.map(([id, name, description], i) => ({
    id,
    name,
    description,
    status: states[i],
    parentId: nested && id === 'qa' ? 'api' : i ? 'lead' : undefined,
  }))
  if (count === 3) {
    core.splice(2, 1)
    core[1].name = '报表开发'
    core[1].description = '实现 CSV 导出接口和页面'
    return core
  }
  const extra = makeMembers(count - 4, step < 2 ? 'all' : 'idle', 'zh', nested).slice(1)
  if (nested) {
    // Keep the report owners at level one so their checks never introduce a third level.
    const leads = new Set(['lead'])
    for (const member of extra) {
      if (member.id.endsWith('-report') || !leads.has(member.parentId)) member.parentId = 'lead'
      if (member.parentId === 'lead') leads.add(member.id)
    }
  }
  // A few independent checks keep running while the permissions decision is pending.
  if (step === 2 || step === 3) {
    extra.forEach((m, i) => {
      if (i % 6 === 0 && (step === 2 || i % 12 === 0)) m.status = 'running'
    })
  }
  return core.concat(extra)
}

function Team({ motion, count, setCount, nested, setNested }) {
  const [step, go] = useState(2),
    [selected, select] = useState(null),
    [auto, play] = useState(false),
    [searchOpen, showSearch] = useState(false),
    [search, setSearch] = useState('')
  const searchInput = useRef(null)
  const controls = useRef(null)
  const [label, head, desc, status, target] = steps[step]
  const members = useMemo(() => scenario(count, step, status, nested), [count, step, status, nested])
  const query = search.trim().toLowerCase()
  const results = query ? members.filter(member =>
    `${member.name} ${member.description}`.toLowerCase().includes(query),
  ) : []
  const matches = query ? new Set(results.map(member => member.id)) : null
  const running = members.filter((m) => m.status === 'running').length
  function resize(next) {
    if (next === count) return
    play(false)
    select(null)
    controls.current?.reset()
    setCount(next)
  }
  const badges = useMemo(() => memberBadges(members), [members])
  const person = members.find((p) => p.id === (selected || target))
  const endpoint = selected ? person : members.find((m) => m.id === 'qa')
  const parent = members.find((m) => m.id === endpoint.parentId)
  const route = [parent?.parentId && members[0], parent, endpoint].filter(Boolean)
  const developer = members[1].name
  function toggleMode(i) {
    if (Boolean(i) === nested) return
    play(false)
    controls.current?.reset()
    setNested(Boolean(i))
  }
  function jump(i) {
    go(i)
    select(null)
    play(false)
  }
  function focusMember(id) {
    setSearch('')
    showSearch(false)
    controls.current?.inspect(id)
    play(false)
  }
  useEffect(() => {
    if (searchOpen) searchInput.current?.focus()
  }, [searchOpen])
  useEffect(() => {
    if (!auto || !motion) return
    const t = setTimeout(() => {
      if (step === 4) play(false)
      else go(step + 1)
    }, 3600)
    return () => clearTimeout(t)
  }, [step, auto, motion])
  return (
    <>
      <div className="heading">
        <div>
          <h1>团队协作</h1>
          <p>跟着一次报表导出任务，看工作如何分配、等待和回传。</p>
        </div>
        <button
          className="primary"
          disabled={!motion}
          onClick={() => {
            if (!auto) {
              go(0)
              select(null)
            }
            play(!auto)
          }}
        >
          <Glyph name={auto ? 'pause' : 'play'} />
          {auto ? '暂停演示' : '播放全程'}
        </button>
      </div>
      <section className="surface team" data-step={step} data-nested={nested} data-lumina-team="">
        <div className="track" aria-label="演示阶段">
          {steps.map(([name], i) => (
            <button key={name} aria-label={name} aria-pressed={step === i} onClick={() => jump(i)}>
              <i>{i < step ? <Glyph name="check" /> : i + 1}</i>
              {name}
            </button>
          ))}
        </div>
        <div className="split">
          <div className="map">
            <div className="rowtitle">
              成员关系{' '}
              <span>
                {members.length} 名成员 · {running} 人运行中
              </span>
              <button
                type="button"
                className="member-search-toggle"
                aria-expanded={searchOpen}
                aria-controls="member-search"
                onClick={() => {
                  showSearch(!searchOpen)
                  setSearch('')
                }}
              >
                搜索成员
              </button>
            </div>
            <div className="scaleBar">
              <div className="stepper" role="group" aria-label="调整子 Agent 数量">
                <span>子 Agent</span>
                <button aria-label="减少一名子 Agent" disabled={count <= 3} onClick={() => resize(count - 1)}>
                  <Glyph name="minus" />
                </button>
                <output aria-label="当前子 Agent 数量">{count}</output>
                <button aria-label="加入一名子 Agent" disabled={count >= 150} onClick={() => resize(count + 1)}>
                  <Glyph name="plus" />
                </button>
              </div>
              <Choice
                names={sizes}
                value={sizes.indexOf(count)}
                update={(i) => resize(sizes[i])}
                label="子 Agent 数量"
              />
              <Choice
                names={['直接委派', '两级委派']}
                label="委派方式"
                value={Number(nested)}
                update={toggleMode}
              />
            </div>
            <form
              id="member-search"
              className="member-search"
              hidden={!searchOpen}
              role="search"
              onSubmit={e => {
                e.preventDefault()
                if (results.length) focusMember(results[0].id)
              }}
            >
              <input
                ref={searchInput}
                aria-label="成员姓名或分工"
                placeholder="成员姓名或分工"
                value={search}
                onChange={e => setSearch(e.target.value)}
              />
              {query && (
                <>
                  <p role="status">{results.length ? `找到 ${results.length} 名成员` : '没有匹配的成员'}</p>
                  <ul>
                    {results.slice(0, 6).map(member => (
                      <li key={member.id}>
                        <button type="button" onClick={() => focusMember(member.id)}>
                          <strong>{member.name}</strong>
                          <span>{member.description}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </form>
            <Graph
              members={members}
              badges={badges}
              selected={selected}
              select={(id) => {
                select(id)
                play(false)
              }}
              controls={controls}
              locale="zh"
              matches={matches}
              playing={motion}
              motion={motion}
            />
          </div>
          <aside>
            <div className="rowtitle">
              协作动态 <span>示例事件</span>
            </div>
            <div className="update" key={step} aria-live="polite">
              <b>{label}</b>
              <h2>{step === 0 ? `已分配 ${count} 项工作` : step === 1 ? `${running} 位成员并行处理` : head}</h2>
              <p>
                {nested && step === 0
                  ? `主 Agent 将开发任务交给${developer}，再由${developer}委派回归测试。`
                  : nested && step === 4
                    ? `回归测试通过。结果先交给${developer}，再回传主 Agent 汇总。`
                    : step === 1 && count === 3
                      ? '报表开发和权限核对同时进行。权限规则确认后，测试才能开始。'
                      : desc}
              </p>
            </div>
            {step === 2 && (
              <div className="blocked">
                <Glyph name="lock" />
                回归测试 <span>等待权限核对</span>
              </div>
            )}
            {(nested || selected) && (
              <div className="delegatePath">
                <span>{selected ? '所选成员的委派路径' : '回归测试的委派路径'}</span>
                <div>
                  {route.map((m, i) => (
                    <button
                      key={m.id}
                      onClick={() => {
                        focusMember(m.id)
                      }}
                    >
                      {i > 0 && <Glyph name="arrow" />}
                      {m.name}
                    </button>
                  ))}
                </div>
              </div>
            )}
            <div className="owner">
              <MemberBadge badge={badges.get(person.id)} status={person.status} />
              <div>
                <strong>{person.name}</strong>
                <p>{person.description}</p>
              </div>
              {selected && <button className="textBtn" onClick={() => focusMember(selected)}>聚焦分支</button>}
            </div>
            <div className="actions">
              <button
                className="textBtn"
                onClick={() => {
                  if (selected) {
                    select(null)
                    controls.current?.reset()
                  } else focusMember(target)
                  play(false)
                }}
              >
                {selected ? '查看全部' : '定位成员'}
              </button>
              <button className="primary" onClick={() => jump((step + 1) % steps.length)}>
                {['查看执行', '查看待处理', '模拟回应', '查看回传', '重新演示'][step]}
                <Glyph name={step === 4 ? 'reset' : 'arrow'} />
              </button>
            </div>
          </aside>
        </div>
      </section>
      <p className="foot">示例数据 · 彩色光带表示委派关系。等待原因单独列出，只有明确收到结果才演示回传。</p>
    </>
  )
}
const views = [
  { id: 'team', title: '团队协作' },
  { id: 'thinking', title: '思考动效' },
]
function currentView() {
  return location.hash === '#thinking' ? 'thinking' : location.hash === '#tasks' ? 'tasks' : 'team'
}
function App() {
  const [count, setCount] = useState(() => {
    const count = Number(new URLSearchParams(location.search).get('count'))
    return Number.isInteger(count) && count >= 3 && count <= 150 ? count : 4
  })
  const [nested, setNested] = useState(() => new URLSearchParams(location.search).get('nested') === '1')
  const [view, change] = useState(currentView),
    [dark, night] = useState(false)
  const [paused, pause] = useState(false),
    [hidden, hide] = useState(document.hidden),
    [reduce, limit] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches)
  useEffect(() => {
    const m = matchMedia('(prefers-reduced-motion: reduce)'),
      sync = () => limit(m.matches),
      vis = () => hide(document.hidden)
    const hash = () => change(currentView())
    m.addEventListener('change', sync)
    document.addEventListener('visibilitychange', vis)
    window.addEventListener('hashchange', hash)
    return () => {
      m.removeEventListener('change', sync)
      document.removeEventListener('visibilitychange', vis)
      window.removeEventListener('hashchange', hash)
    }
  }, [])
  const motion = !paused && !reduce && !hidden
  return (
    <div className="review" data-dark={dark && view !== 'tasks'} data-still={!motion}>
      <style>{memberStyle + atlasStyle}</style>
      <header>
        <div className="wordmark">
          <LuminaRing size={30} periodic={false} />
          Ratel Lumina <small>主原型</small>
        </div>
        <nav aria-label="原型场景">
          {views.map(item => (
            <a key={item.id} href={'#' + item.id} aria-current={(view === item.id || (item.id === 'team' && view === 'tasks')) ? 'page' : undefined}>
              {item.title}
            </a>
          ))}
        </nav>
        {view !== 'tasks' && <div className="options">
          <button
            disabled={reduce}
            aria-label={motion ? '暂停动效' : '恢复动效'}
            title={motion ? '暂停动效' : '恢复动效'}
            onClick={() => pause(!paused)}
          >
            <Glyph name={motion ? 'pause' : 'play'} />
          </button>
          <button aria-label="切换明暗" title="切换明暗" onClick={() => night(!dark)}>
            <Glyph name={dark ? 'sun' : 'moon'} />
          </button>
        </div>}
      </header>
      {view !== 'thinking' && (
        <div className="team-views" role="group" aria-label="团队协作视图">
          <a href="#team" aria-current={view === 'team' ? 'page' : undefined}>成员关系</a>
          <a href="#tasks" aria-current={view === 'tasks' ? 'page' : undefined}>任务依赖</a>
        </div>
      )}
      {view === 'tasks' ? (
        <iframe className="specialty-frame" title="任务依赖" srcDoc={__TASKS_HTML__} />
      ) : (
        <main>
          {view === 'team' ? (
            <Team motion={motion} count={count} setCount={setCount} nested={nested} setNested={setNested} />
          ) : (
            <Thinking motion={motion} />
          )}
        </main>
      )}
    </div>
  )
}
createRoot(document.getElementById('app')).render(<App />)
