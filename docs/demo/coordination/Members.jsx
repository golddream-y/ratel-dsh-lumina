import { useEffect, useMemo, useRef, useState } from 'react'
import { Board } from '../../../src/client/team/Board.tsx'
import { boardStyle } from '../../../src/client/team/board-style.ts'
import { MemberBadge, memberBadges } from '../../../src/client/team/MemberBadge.tsx'
import { memberStatus } from '../../../src/client/team/MemberGraph.tsx'
import { Glyph } from './controls.jsx'
import './members.css'

function sampleReply(member, report) {
  const done = member.status === 'done'
  switch (member.id) {
    case 'lead':
      return report.summary
    case 'api':
      if (report.developer === 'api' && report.stage === 'claimed') return '导出接口已经完成。现在由我联调下载入口。'
      if (report.stage === 'reopened') return '接口已经重开，正在等待重新认领。'
      if (member.status === 'idle') return '我会先和团队确认导出范围。'
      return done ? '已支持按日期范围导出。CSV 按行写入，大报表也不需要一次性读入内存。' : '我正在按报表列顺序生成 CSV 表头。'
    case 'ui':
      if (member.status === 'idle') return '下载入口尚未认领。接口完成后就可以开始联调。'
      return done ? '下载入口已放在日期筛选器旁边。文件生成时会显示进度。' : '我正在接入下载按钮和进度提示。'
    case 'auth':
      if (member.status === 'question') return '只读账号可以查看报表。它们也能下载完整的 CSV 文件吗？'
      return done ? '已确认只读账号可以查看报表，但不能下载。' : '我正在核对报表查看权限和下载权限。'
    case 'qa':
      if (report.chapter < 2) return '等团队发来任务后，我会先准备测试数据。'
      if (report.stage === 'work') return '我正在准备正常、空结果和跨月三组测试数据。'
      if (member.status === 'idle') return '测试数据已经准备好，等接口和下载入口都完成后再验证导出结果。'
      return done ? '两组账号的测试都通过了。只读账号无法下载，授权账号导出的字段与报表一致。' : '正在确认只读账号即使直接请求下载接口也不能获得文件。'
    default:
      return done ? '已完成这项检查，结果已发回委派人。' : '我已收到分工，正在核对这项检查涉及的报表。'
  }
}

export function Members({ members, report, thread: source, focusMember, motion }) {
  const [view] = useState(() => ({}))
  const [current, select] = useState(source ?? members[0].id)
  const thread = useRef(null)
  const opener = useRef(null)
  const badges = useMemo(() => memberBadges(members), [members])
  const person = members.find(member => member.id === current) ?? members[0]
  const parent = members.find(member => member.id === person.parentId)

  useEffect(() => {
    if (source) {
      thread.current.focus({preventScroll: true})
      thread.current.scrollIntoView({block: 'nearest'})
    }
  }, [source])

  function open(id) {
    select(id)
    thread.current.focus({ preventScroll: true })
    thread.current.scrollIntoView?.({ block: 'nearest' })
  }
  function back() {
    select(members[0].id)
    const target = opener.current?.isConnected ? opener.current : thread.current.parentElement.querySelector('.lt-summary')
    target?.focus()
    target?.scrollIntoView?.({ block: 'nearest' })
  }

  return (
    <>
      <style>{boardStyle}</style>
      <div className="heading">
        <div>
          <h1>成员分工</h1>
          <p>点成员查看分工，点 ↗ 进入对应的示例会话。</p>
        </div>
      </div>
      <section className="surface members-demo">
        <div className="members-panes" onClickCapture={event => {
          const link = event.target.closest('.lt-profile .lt-link')
          if (link) opener.current = link
        }}>
          <Board members={members} tasks={[]} shared={false} view={view} motion={motion}
            locale="zh" rootTitle="导出 CSV 报表" stale={false} partial={false} entering
            openMember={open} goToRoot={() => open(members[0].id)} />
          <section className="member-thread" aria-label="示例会话" tabIndex={-1} ref={thread}>
            <div className="member-toolbar">
              示例会话
              {source ? <a className="textBtn" href="#tasks">返回任务依赖</a> : parent && <button className="textBtn" onClick={back}><Glyph name="arrow" />返回团队</button>}
            </div>
            <div className="member-exchange" aria-live="polite" aria-atomic="true">
              <div key={person.id} data-playing={motion}>
                <div className="member-request">
                  <small>{parent?.name ?? '我'}</small>
                  <span>{parent ? person.description : '帮我给报表加上 CSV 导出，记得核对下载权限。'}</span>
                </div>
                <div className="member-answer" data-lumina-team="">
                  <MemberBadge badge={badges.get(person.id)} status={person.status} />
                  <div>
                    <div className="member-caption">
                      <strong>{person.name}</strong>
                      <small data-state={person.status}>{memberStatus(person.status, 'zh')}</small>
                    </div>
                    <p>{sampleReply(person, report)}</p>
                  </div>
                </div>
              </div>
            </div>
            <button className="member-locate textBtn" onClick={() => focusMember(person.id)}>
              在关系图中定位{person.name}<Glyph name="arrow" />
            </button>
          </section>
        </div>
      </section>
    </>
  )
}
