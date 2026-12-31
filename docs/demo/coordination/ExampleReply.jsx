import { useEffect, useState } from 'react'
import { Glyph } from './controls.jsx'

// Scripted turns, independent of whatever the visitor enters in the editor.
const turns = [
  ['reports/export.ts', '已找到导出接口。调用前会检查账号是否拥有报表导出权限。'],
  ['auth/roles.ts', '只读账号只能查看报表，不能导出文件。'],
  ['tests/export.spec.ts', '已补充回归用例，验证只读账号发起导出时会收到拒绝访问的提示。'],
]

function ThinkingRow({ themed }) {
  return (
    <div className="send-wait" data-chat-running="true">
      <span>
        <span aria-hidden="true">
          <span />
          <svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor">
            <path d="M8 0Q9 7 16 8Q9 9 8 16Q7 9 0 8Q7 7 8 0Z" />
          </svg>
        </span>
        <span>{themed ? '思考中' : '深度求索中'}…</span>
      </span>
    </div>
  )
}

export function ExampleReply({ id, index, themed, animate }) {
  const [file, answer] = turns[index % turns.length]
  const [phase, setPhase] = useState('handoff')
  const [length, setLength] = useState(0)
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
      if (length >= answer.length) {
        setPhase('done')
        return
      }
      const timer = setTimeout(() => setLength(length + 2), 70)
      return () => clearTimeout(timer)
    }
    const timer = setTimeout(() => setPhase(phase === 'thinking' ? 'tool' : 'streaming'), 1100)
    return () => clearTimeout(timer)
  }, [animate, phase, length, answer])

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
                {running ? '正在读取' : '已读取'} <code>{file}</code>
              </div>
            </div>
          </div>
        </div>
      )}
      {(streaming || phase === 'done') && (
        <div data-streaming={streaming ? '' : undefined}>
          <div><p>{streaming ? answer.slice(0, length) : answer}</p></div>
        </div>
      )}
    </div>
  )
}
