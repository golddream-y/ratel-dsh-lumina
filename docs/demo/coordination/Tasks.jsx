import { useLayoutEffect, useMemo, useRef } from 'react'
import { Board } from '../../../src/client/team/Board.tsx'
import { boardStyle } from '../../../src/client/team/board-style.ts'
import { MemberBadge, memberBadges } from '../../../src/client/team/MemberBadge.tsx'
import { Glyph } from './controls.jsx'
import { milestones, sharedTasks } from './report.js'
import { useLocale } from './locale.jsx'
import './tasks.css'

// Follow the same incoming-edge order as Board. Only a newly released task
// gets a single pulse. In particular, completing the API does not release QA.
function useRelease(graph, tasks, motion) {
  const previous = useRef(tasks)
  useLayoutEffect(() => {
    const before = previous.current
    previous.current = tasks
    if (!motion || before === tasks || !graph.current || !document.hasFocus()) return
    const was = id => before.find(task => task.id === id)
    const done = task => task?.status === 'completed'
    const incoming = tasks.flatMap(target => target.blockedBy.map(id => ({ id, target })))
    const index = incoming.findIndex(({id, target}) =>
      was(target.id)?.status === 'pending' && was(target.id).ready === false &&
      (target.ready || target.status === 'in_progress') &&
      was(id)?.status === 'in_progress' && done(tasks.find(task => task.id === id)))
    if (index < 0) return
    const edge = graph.current.querySelectorAll('.lt-diagram path[marker-end]')[index]
    if (!edge) return
    const pulse = edge.cloneNode(false)
    pulse.removeAttribute('marker-end')
    pulse.setAttribute('pathLength', '100')
    pulse.setAttribute('class', 'release-light')
    edge.after(pulse)
    const sweep = pulse.animate(
      { strokeDashoffset: ['36', '-100'], opacity: [0, 1, 1, 0] },
      { duration: 560, easing: 'ease-in-out' },
    )
    sweep.onfinish = () => pulse.remove()
    return () => { sweep.cancel(); pulse.remove() }
  }, [graph, tasks, motion])
}

export function Tasks({ members, report, view, go, motion, focusMember, openMember }) {
  const { t, lang } = useLocale()
  const graph = useRef(null)
  const tasks = useMemo(() => sharedTasks(report, t), [report, t])
  const badges = useMemo(() => memberBadges(members), [members])
  const { stage, chapter, action, next, summary } = report
  const owners = members.filter(member => tasks.some(task => task.ownerId === member.id))
  const running = members.filter(member => member.status === 'running').length
  useRelease(graph, tasks, motion)
  return <>
    <style>{boardStyle}</style>
    <div className="heading">
      <div>
        <h1>{t('任务依赖', 'Task dependencies')}</h1>
        <p>{t(`导出 CSV 报表 · ${members.length} 名成员 · ${running} 人运行中`, `CSV export · ${members.length} members · ${running} running`)}</p>
      </div>
      <div className="task-actions">
        {stage === 'claimed' && <button className="textBtn" onClick={() => go('reopened')}>{t('重开接口', 'Reopen API')}</button>}
        <button className="primary" onClick={() => go(next)}>
          {action}<Glyph name={stage === 'done' ? 'reset' : 'arrow'} />
        </button>
      </div>
    </div>
    <section ref={graph} className="surface task-demo" data-stage={stage} data-motion={motion}>
      <div className="track" role="group" aria-label={t('演示场景', 'Demo stages')}>
        {milestones(t).map(([label, event], i) => (
          <button key={event} aria-label={label} aria-pressed={chapter === i} onClick={() => go(event)}>
            <i>{i < chapter ? <Glyph name="check" /> : i + 1}</i>
            {label}
          </button>
        ))}
      </div>
      <Board members={members} tasks={tasks} motion={motion} locale={lang} view={view}
        shared stale={false} partial={false} entering openMember={openMember} />
      {owners.length > 0 && <div className="task-owners" data-lumina-team="" role="group" aria-label={t('定位负责人', 'Locate owners')}>
        <span>{t('定位负责人', 'Locate owners')}</span>
        {owners.map(owner => (
          <button key={owner.id} onClick={() => focusMember(owner.id)} title={t(`在成员关系中查看${owner.name}`, `Show ${owner.name} on the team map`)}>
            <MemberBadge badge={badges.get(owner.id)} status={owner.status} />
            {owner.name}
            <Glyph name="arrow" />
          </button>
        ))}
      </div>}
    </section>
    <p className="foot" role="status">{summary}</p>
  </>
}
