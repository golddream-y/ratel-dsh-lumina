import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Graph } from '../../../src/client/team/atlas/Graph.tsx'
import { MemberBadge, memberBadges } from '../../../src/client/team/MemberBadge.tsx'
import { makeMembers } from '../team-atlas/fixtures.js'
import { Choice, Glyph } from './controls.jsx'
import { milestones } from './report.js'
import { useLocale } from './locale.jsx'

const sizes = [3, 4, 5, 20, 50, 150]
const people = [
  ['lead', '主 Agent', 'Lead agent', '协调成员并汇总验证结果', 'Coordinate the team and summarize test results'],
  ['api', '接口开发', 'API dev', '实现 CSV 流式导出', 'Stream reports as CSV files'],
  ['ui', '前端开发', 'UI dev', '添加导出按钮和进度反馈', 'Add an export button and progress indicator'],
  ['auth', '权限核对', 'Access', '确认只读账号的导出权限', 'Check export permissions for read-only accounts'],
  ['qa', '回归测试', 'QA', '用只读账号验证下载行为', 'Test downloads with a read-only account'],
]
export function scenario(count, report, nested, zh) {
  const { states, chapter } = report
  const core = people.map(([id, name, enName, description, enDescription], i) => ({
    id,
    name: zh ? name : enName,
    description: zh ? description : enDescription,
    status: states[i],
    parentId: nested && id === 'qa' ? 'api' : i ? 'lead' : undefined,
  }))
  if (count === 3) {
    core.splice(2, 1)
    core[1].name = zh ? '报表开发' : 'Reports dev'
    core[1].description = zh ? '实现 CSV 导出接口和页面' : 'Build the CSV export API and reports page'
    return core
  }
  const extra = makeMembers(count - 4, chapter > 0 && chapter < 3 ? 'all' : 'idle', zh ? 'zh' : 'en', nested).slice(1)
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
  const { t, lang } = useLocale()
  const [selected, select] = useState(null),
    [auto, play] = useState(false),
    [searchOpen, showSearch] = useState(false),
    [search, setSearch] = useState('')
  const searchInput = useRef(null)
  const controls = useRef(null)
  const { chapter, stage, target, headline, summary, next, action } = report
  const steps = milestones(t)
  const label = steps[chapter][0]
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
    const timer = setTimeout(() => {
      if (stage === 'done') play(false)
      else go(next)
    }, 3600)
    return () => clearTimeout(timer)
  }, [stage, next, auto, motion, go])
  return (
    <>
      <div className="heading">
        <div>
          <h1>{t('成员关系', 'Team map')}</h1>
          <p>{t('跟着一次报表导出任务，看工作如何分配、等待和回传。', 'Follow a CSV export from the first assignment to the final test results.')}</p>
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
          {auto ? t('暂停演示', 'Pause demo') : t('播放全程', 'Play demo')}
        </button>
      </div>
      <section className="surface team" data-step={stage} data-nested={nested} data-lumina-team="">
        <div className="track" role="group" aria-label={t('演示阶段', 'Demo stages')}>
          {steps.map(([name, event], i) => (
            <button key={event} aria-label={name} aria-pressed={chapter === i} onClick={() => jump(event)}>
              <i>{i < chapter ? <Glyph name="check" /> : i + 1}</i>
              {name}
            </button>
          ))}
        </div>
        <div className="split">
          <div className="map">
            <div className="rowtitle">
              {t('导出 CSV 报表', 'CSV export')}{' '}
              <span>
                {t(`${members.length} 名成员 · ${running} 人运行中`, `${members.length} members · ${running} running`)}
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
                {t('搜索成员', 'Find member')}
              </button>
            </div>
            <div className="scaleBar">
              <div className="stepper" role="group" aria-label={t('调整子 Agent 数量', 'Adjust subagent count')}>
                <span>{t('子 Agent', 'Subagents')}</span>
                <button aria-label={t('减少一名子 Agent', 'Remove one subagent')} disabled={count <= 3} onClick={() => resize(count - 1)}>
                  <Glyph name="minus" />
                </button>
                <output aria-label={t('当前子 Agent 数量', 'Current subagent count')}>{count}</output>
                <button aria-label={t('加入一名子 Agent', 'Add one subagent')} disabled={count >= 150} onClick={() => resize(count + 1)}>
                  <Glyph name="plus" />
                </button>
              </div>
              <Choice
                names={sizes}
                value={sizes.indexOf(count)}
                update={(i) => resize(sizes[i])}
                label={t('子 Agent 数量', 'Subagent count')}
              />
              <Choice
                names={t(['直接委派', '两级委派'], ['Direct', 'Two levels'])}
                label={t('委派方式', 'Delegation')}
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
                aria-label={t('成员姓名或分工', 'Name or assignment')}
                placeholder={t('成员姓名或分工', 'Name or assignment')}
                value={search}
                onChange={e => setSearch(e.target.value)}
              />
              {query && (
                <>
                  <p role="status">{results.length
                    ? t(`找到 ${results.length} 名成员`, `${results.length} ${results.length === 1 ? 'match' : 'matches'}`)
                    : t('没有匹配的成员', 'No matching members')}</p>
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
              locale={lang}
              matches={matches}
              playing={motion}
              motion={motion}
            />
          </div>
          <aside>
            <div className="rowtitle">
              {t('协作动态', 'Team activity')} <span>{t('示例事件', 'Sample event')}</span>
            </div>
            <div className="update" key={stage} aria-live="polite">
              <b>{label}</b>
              <h2>{headline}</h2>
              <p>{nested && stage === 'first'
                ? t(`主 Agent 将开发工作交给${developer}，再由${developer}委派回归测试。`, `The lead assigns development to ${developer}, who delegates regression testing to QA.`)
                : nested && stage === 'done'
                  ? t(`回归测试通过。结果先交给${developer}，再回传主 Agent 汇总。`, `Regression tests passed. QA sends the results to ${developer}, who reports back to the lead.`)
                  : summary}</p>
            </div>
            {stage === 'question' && (
              <div className="blocked">
                <Glyph name="lock" />
                {t('下载入口', 'Download')} <span>{t('等待导出接口', 'Waiting for API')}</span>
              </div>
            )}
            {(nested || selected) && (
              <div className="delegatePath">
                <span>{selected ? t('所选成员的委派路径', 'Delegation path') : t('回归测试的委派路径', 'Delegation path to QA')}</span>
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
              {selected && <button className="textBtn" onClick={() => focusMember(selected)}>{t('聚焦分支', 'Focus branch')}</button>}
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
                {selected ? t('查看全部', 'Show all') : t('定位成员', 'Locate')}
              </button>
              <button className="primary" onClick={() => jump(stage === 'done' ? 'first' : next)}>
                {action}
                <Glyph name={stage === 'done' ? 'reset' : 'arrow'} />
              </button>
            </div>
          </aside>
        </div>
      </section>
      <p className="foot">{t('示例数据 · 彩色光带表示委派关系。等待原因单独列出，只有明确收到结果才演示回传。', 'Colored ribbons show who assigned the work. The activity panel explains delays. A return pulse marks a confirmed result.')}</p>
    </>
  )
}
