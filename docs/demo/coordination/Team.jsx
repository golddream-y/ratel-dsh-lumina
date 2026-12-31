import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Graph } from '../../../src/client/team/atlas/Graph.tsx'
import { MemberBadge, memberBadges } from '../../../src/client/team/MemberBadge.tsx'
import { makeMembers } from '../team-atlas/fixtures.js'
import { Choice, Glyph } from './controls.jsx'
import { milestones } from './report.js'

const sizes = [3, 4, 5, 20, 50, 150]
const people = [
  ['lead', '主 Agent', '协调成员并汇总验证结果'],
  ['api', '接口开发', '实现 CSV 流式导出'],
  ['ui', '前端开发', '添加导出按钮和进度反馈'],
  ['auth', '权限核对', '确认只读账号的导出权限'],
  ['qa', '回归测试', '用只读账号验证下载行为'],
]
export function scenario(count, report, nested) {
  const { states, chapter } = report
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
  const extra = makeMembers(count - 4, chapter > 0 && chapter < 3 ? 'all' : 'idle', 'zh', nested).slice(1)
  if (nested) {
    // Keep the report owners at level one so their checks never introduce a third level.
    const leads = new Set(['lead'])
    for (const member of extra) {
      if (member.id.endsWith('-report') || !leads.has(member.parentId)) member.parentId = 'lead'
      if (member.parentId === 'lead') leads.add(member.id)
    }
  }
  // A few independent checks keep running while the permissions decision is pending.
  if (chapter >= 3 && chapter < 6) {
    extra.forEach((m, i) => {
      if (i % 6 === 0 && (chapter === 3 || i % 12 === 0)) m.status = 'running'
    })
  }
  return core.concat(extra)
}

export function Team({ motion, count, setCount, nested, setNested, report, go, members, focus }) {
  const [selected, select] = useState(null),
    [auto, play] = useState(false),
    [searchOpen, showSearch] = useState(false),
    [search, setSearch] = useState('')
  const searchInput = useRef(null)
  const controls = useRef(null)
  const { chapter, stage, target, headline, summary, next, action } = report
  const label = milestones[chapter][0]
  useLayoutEffect(() => {
    if (focus.current) controls.current?.inspect(focus.current)
    focus.current = null
  }, [focus])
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
      if (stage === 'done') play(false)
      else go(next)
    }, 3600)
    return () => clearTimeout(t)
  }, [stage, next, auto, motion, go])
  return (
    <>
      <div className="heading">
        <div>
          <h1>成员关系</h1>
          <p>跟着一次报表导出任务，看工作如何分配、等待和回传。</p>
        </div>
        <button
          className="primary"
          disabled={!motion}
          onClick={() => {
            if (!auto) {
              go('first')
              select(null)
            }
            play(!auto)
          }}
        >
          <Glyph name={auto ? 'pause' : 'play'} />
          {auto ? '暂停演示' : '播放全程'}
        </button>
      </div>
      <section className="surface team" data-step={stage} data-nested={nested} data-lumina-team="">
        <div className="track" aria-label="演示阶段">
          {milestones.map(([name, event], i) => (
            <button key={name} aria-label={name} aria-pressed={chapter === i} onClick={() => jump(event)}>
              <i>{i < chapter ? <Glyph name="check" /> : i + 1}</i>
              {name}
            </button>
          ))}
        </div>
        <div className="split">
          <div className="map">
            <div className="rowtitle">
              导出 CSV 报表{' '}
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
            <div className="update" key={stage} aria-live="polite">
              <b>{label}</b>
              <h2>{headline}</h2>
              <p>{nested && stage === 'first'
                ? `主 Agent 将开发工作交给${developer}，再由${developer}委派回归测试。`
                : nested && stage === 'done'
                  ? `回归测试通过。结果先交给${developer}，再回传主 Agent 汇总。`
                  : summary}</p>
            </div>
            {stage === 'question' && (
              <div className="blocked">
                <Glyph name="lock" />
                下载入口 <span>等待导出接口</span>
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
              <button className="primary" onClick={() => jump(stage === 'done' ? 'first' : next)}>
                {action}
                <Glyph name={stage === 'done' ? 'reset' : 'arrow'} />
              </button>
            </div>
          </aside>
        </div>
      </section>
      <p className="foot">示例数据 · 彩色光带表示委派关系。等待原因单独列出，只有明确收到结果才演示回传。</p>
    </>
  )
}
