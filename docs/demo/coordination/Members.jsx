import { useEffect, useMemo, useRef, useState } from 'react'
import { Board } from '../../../src/client/team/Board.tsx'
import { boardStyle } from '../../../src/client/team/board-style.ts'
import { MemberBadge, memberBadges } from '../../../src/client/team/MemberBadge.tsx'
import { memberStatus } from '../../../src/client/team/MemberGraph.tsx'
import { Glyph } from './controls.jsx'
import { useLocale } from './locale.jsx'
import './members.css'

function sampleReply(member, report, t) {
  const done = member.status === 'done'
  switch (member.id) {
    case 'lead':
      return report.summary
    case 'api':
      if (report.developer === 'api' && report.stage === 'claimed') return t('导出接口已经完成。现在由我联调下载入口。', 'The export API is ready. I’m connecting it to the download button.')
      if (report.stage === 'reopened') return t('接口已经重开，正在等待重新认领。', 'The API task is open again and needs an owner.')
      if (member.status === 'idle') return t('我会先和团队确认导出范围。', 'I’ll check with the team about which data to export.')
      return done ? t('已支持按日期范围导出。CSV 按行写入，大报表也不需要一次性读入内存。', 'You can now export a date range. We write one CSV row at a time to keep memory usage low on large reports.') : t('我正在按报表列顺序生成 CSV 表头。', 'I’m matching the CSV headers to the column order in the report.')
    case 'ui':
      if (member.status === 'idle') return t('下载入口尚未认领。接口完成后就可以开始联调。', 'Nobody has claimed the download button yet. We can connect it once the API is ready.')
      return done ? t('下载入口已放在日期筛选器旁边。文件生成时会显示进度。', 'The download button is next to the date filter. It shows progress while the file is being generated.') : t('我正在接入下载按钮和进度提示。', 'I’m connecting the download button and progress indicator.')
    case 'auth':
      if (member.status === 'question') return t('只读账号可以查看报表。它们也能下载完整的 CSV 文件吗？', 'Read-only users can view reports. Can they also download the full CSV?')
      return done ? t('已确认只读账号可以查看报表，但不能下载。', 'Confirmed. Read-only users can view reports but can’t download them.') : t('我正在核对报表查看权限和下载权限。', 'I’m checking who can view and download reports.')
    case 'qa':
      if (report.chapter < 2) return t('等团队发来任务后，我会先准备测试数据。', 'Once I get my assignment, I’ll start with the test data.')
      if (report.stage === 'work') return t('我正在准备正常、空结果和跨月三组测试数据。', 'I’m preparing three test cases covering normal results, empty results and a date range spanning two months.')
      if (member.status === 'idle') return t('测试数据已经准备好，等接口和下载入口都完成后再验证导出结果。', 'The test data is ready. I’ll check the export once the API and download button are both ready.')
      return done ? t('两组账号的测试都通过了。只读账号无法下载，授权账号导出的字段与报表一致。', 'Both accounts passed. Read-only users can’t download files. For authorized users, the exported columns match the report.') : t('正在确认只读账号即使直接请求下载接口也不能获得文件。', 'I’m checking that the download API blocks direct requests from read-only accounts.')
    default:
      return done ? t('已完成这项检查，结果已发回委派人。', 'I finished the check and sent the results back to the agent who assigned it.') : t('我已收到分工，正在核对这项检查涉及的报表。', 'I’ve got my assignment and I’m reviewing the reports.')
  }
}

export function Members({ members, report, thread: source, focusMember, motion }) {
  const { t, lang } = useLocale()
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
          <h1>{t('成员分工', 'Assignments')}</h1>
          <p>{t('点成员查看分工，点 ↗ 进入对应的示例会话。', 'Select a member to see their assignment. Click ↗ to open their sample chat.')}</p>
        </div>
      </div>
      <section className="surface members-demo">
        <div className="members-panes" onClickCapture={event => {
          const link = event.target.closest('.lt-profile .lt-link')
          if (link) opener.current = link
        }}>
          <Board members={members} tasks={[]} shared={false} view={view} motion={motion}
            locale={lang} rootTitle={t('导出 CSV 报表', 'CSV export')} stale={false} partial={false} entering
            openMember={open} goToRoot={() => open(members[0].id)} />
          <section className="member-thread" aria-label={t('示例会话', 'Sample chat')} tabIndex={-1} ref={thread}>
            <div className="member-toolbar">
              {t('示例会话', 'Sample chat')}
              {source ? <a className="textBtn" href="#tasks">{t('返回任务依赖', 'Back to tasks')}</a> : parent && <button className="textBtn" onClick={back}><Glyph name="arrow" />{t('返回团队', 'Back to team')}</button>}
            </div>
            <div className="member-exchange" aria-live="polite" aria-atomic="true">
              <div key={person.id} data-playing={motion}>
                <div className="member-request">
                  <small>{parent?.name ?? t('我', 'Me')}</small>
                  <span>{parent ? person.description : t('帮我给报表加上 CSV 导出，记得核对下载权限。', 'Add CSV export to reports and check download permissions.')}</span>
                </div>
                <div className="member-answer" data-lumina-team="">
                  <MemberBadge badge={badges.get(person.id)} status={person.status} />
                  <div>
                    <div className="member-caption">
                      <strong>{person.name}</strong>
                      <small data-state={person.status}>{memberStatus(person.status, lang)}</small>
                    </div>
                    <p>{sampleReply(person, report, t)}</p>
                  </div>
                </div>
              </div>
            </div>
            <button className="member-locate textBtn" onClick={() => focusMember(person.id)}>
              {t(`在关系图中定位${person.name}`, `Show ${person.name} on the team map`)}<Glyph name="arrow" />
            </button>
          </section>
        </div>
      </section>
    </>
  )
}
