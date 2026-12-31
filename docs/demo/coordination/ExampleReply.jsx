import { useEffect, useState } from 'react'
import { Glyph } from './controls.jsx'
import { useLocale } from './locale.jsx'

// Scripted turns, independent of whatever the visitor enters in the editor.
const turns = [
  ['reports/export.ts', '已找到导出接口。调用前会检查账号是否拥有报表导出权限。', 'I found the export endpoint. It checks permissions before exporting a report.'],
  ['auth/roles.ts', '只读账号只能查看报表，不能导出文件。', 'Read-only users can view reports, but they can’t export files.'],
  ['tests/export.spec.ts', '已补充回归用例，验证只读账号发起导出时会收到拒绝访问的提示。', 'I added a regression test to verify that read-only users see “Access denied” when they try to export a report.'],
]

function ThinkingRow({ themed }) {
  const { t } = useLocale()
  return (
    <div className="send-wait" data-chat-running="true">
      <span>
        <span aria-hidden="true">
          <span />
          <svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor">
            <path d="M8 0Q9 7 16 8Q9 9 8 16Q7 9 0 8Q7 7 8 0Z" />
          </svg>
        </span>
        <span>{themed ? t('思考中', 'Thinking') : t('深度求索中', 'Thinking deeply')}…</span>
      </span>
    </div>
  )
}

export function ExampleReply({ id, index, themed, animate }) {
  const { t } = useLocale()
  const [file, chinese, english] = turns[index % turns.length]
  const answer = t(chinese, english)
  const [phase, setPhase] = useState('handoff')
  const [step, advance] = useState(0)
  // Keep playback progress and duration independent of the display language.
  const steps = Math.ceil(chinese.length / 2)
  useEffect(() => {
    // A follow-up completes the previous turn without blocking the next send.
    if (!animate) {
      setPhase('done')
      return
    }
    if (phase === 'done') return
    if (phase === 'handoff') {
      // Wait for the actual transfer to release the composer before growing
      // the thread. Long flights and layout handoffs have different durations.
      let observer
      const timer = setTimeout(() => {
        const card = document.querySelector('.send-input[data-lumina-transfer]')
        if (!card) return setPhase('thinking')
        observer = new MutationObserver(() => {
          if (!card.hasAttribute('data-lumina-transfer')) setPhase('thinking')
        })
        observer.observe(card, { attributes: true, attributeFilter: ['data-lumina-transfer'] })
      }, 780)
      return () => { clearTimeout(timer); observer?.disconnect() }
    }
    if (phase === 'streaming') {
      if (step >= steps) {
        setPhase('done')
        return
      }
      const timer = setTimeout(() => advance(step + 1), 70)
      return () => clearTimeout(timer)
    }
    const timer = setTimeout(() => setPhase(phase === 'thinking' ? 'tool' : 'streaming'), 1100)
    return () => clearTimeout(timer)
  }, [animate, phase, step, steps])

  const running = phase === 'tool'
  const streaming = phase === 'streaming'
  return (
    <div className="send-answer" data-reply-phase={phase} aria-busy={phase !== 'done'}>
      {phase === 'thinking' && <ThinkingRow themed={themed} />}
      {(running || streaming || phase === 'done') && (
        <div data-chat-flow-kind="tool-call" data-chat-node-key={id + '-read'}>
          <div data-tool="read" data-variant="read" data-state={running ? 'running' : 'ok'}>
            <div data-disclosure-header="">
              <div className="send-read" data-disclosure-row="">
                <span><Glyph name={running ? 'code' : 'check'} /></span>
                {running ? t('正在读取', 'Reading') : t('已读取', 'Read')} <code>{file}</code>
              </div>
            </div>
          </div>
        </div>
      )}
      {(streaming || phase === 'done') && (
        <div data-streaming={streaming ? '' : undefined}>
          <div><p>{streaming ? answer.slice(0, Math.ceil(answer.length * step / steps)) : answer}</p></div>
        </div>
      )}
    </div>
  )
}
