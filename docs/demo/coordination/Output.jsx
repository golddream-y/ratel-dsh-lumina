import { useEffect, useLayoutEffect, useState } from 'react'
import { installToolMotion } from '../../../src/client/effects/tool-motion.ts'
import { installTypeWave } from '../../../src/client/effects/type-wave.ts'
import { Choice, Glyph } from './controls.jsx'
import './output.css'

const states = ['running', 'ok', 'error', 'stopped']
const labels = ['执行中', '已完成', '执行失败', '已停止']
const transcripts = [
  'RUN  tests/report-export.spec.ts\n\n✓ 导出字段顺序与表头一致\n· 正在验证只读账号权限…',
  'PASS  tests/report-export.spec.ts\n\n✓ 导出字段顺序与表头一致\n✓ 只读账号无法导出\n\n2 passed',
  'FAIL  tests/report-export.spec.ts\n\n× 只读账号无法导出\n  Expected 403, received 200',
  'RUN  tests/report-export.spec.ts\n\n已停止本次模拟测试。',
]
function ToolRow({ name, file, command, mode, children }) {
  const [open, toggle] = useState(command)
  return (
    <div data-chat-flow-kind="tool-call" data-chat-node-key={file}>
      <div className="preview-tool" data-tool={command ? 'bash' : 'read'} data-variant={command ? 'bash' : 'read'} data-state={states[mode]}>
        <div data-disclosure-header="">
          <button data-disclosure-row="" aria-expanded={open} onClick={() => toggle(!open)}>
            <span><Glyph name={command ? 'code' : 'sample'} /></span>
            {name}<code>{file}</code><em>{labels[mode]}</em><Glyph name="chevron" />
          </button>
        </div>
        {open && <pre>{children}</pre>}
      </div>
    </div>
  )
}

export function Tools({ motion, config }) {
  const [mode, setMode] = useState(0)
  const [replay, restart] = useState(0)
  const enabled = motion && config.effects.toolMotion
  useLayoutEffect(() => {
    if (enabled) return installToolMotion()
  }, [enabled])
  useEffect(() => {
    if (!replay || mode || !motion) return
    const id = setTimeout(() => setMode(1), 3200)
    return () => clearTimeout(id)
  }, [mode, replay, motion])
  return <>
    <div className="heading">
      <div><h1>工具执行</h1><p>展开工具查看输出，切换执行状态观察图标旁的柔光。</p></div>
      <button className="primary" disabled={!motion} onClick={() => {setMode(0); restart(i => i + 1)}}>
        <Glyph name="play" />播放全程
      </button>
    </div>
    <section className="surface output">
      <div className="output-story" data-conversation-content="" data-conversation-region="chat" data-conversation-session="tools">
        <div className="output-question">帮我跑一下报表导出的权限测试。</div>
        <p>我先检查测试脚本，再单独运行导出用例。</p>
        <ToolRow name="读取文件" file="package.json" mode={1} command={false}>{'{\n  "scripts": { "test": "vitest run" }\n}'}</ToolRow>
        <ToolRow key={replay} name="运行命令" file="npm test" mode={mode} command>{'$ npm test -- report-export\n' + transcripts[mode]}</ToolRow>
      </div>
      <div className="output-footer">
        <Choice names={labels} value={mode} update={i => {restart(0); setMode(i)}} label="工具状态" />
        <p>{enabled ? '仅模拟输出，不运行命令' : '工具动效已关闭'}</p>
      </div>
    </section>
  </>
}

const messages = [
  '只读账号可以浏览报表，但不能导出 CSV。\n\n我已在服务端补上权限校验，并为只读账号增加了回归测试。现在，即使绕过页面按钮直接请求导出接口，也会收到没有导出权限的提示。',
  '报表页保留原有的筛选条件，导出时沿用当前日期范围。\n\n生成文件前先核对字段顺序和列标题，再将内容逐行写入 CSV。数据为空时，文件仍保留表头。',
]
export function Reply({ config, motion }) {
  const [example, choose] = useState(0)
  const [speed, pace] = useState(1)
  const [length, advance] = useState(0)
  const [hold, pause] = useState(false)
  const text = messages[example]
  const done = length >= text.length
  const wave = motion && config.effects.typeWave
  useLayoutEffect(() => {
    if (wave) return installTypeWave(document, config.intensity)
  }, [wave, config.intensity])
  useEffect(() => {
    if (!motion || done || hold) return
    const id = setTimeout(() => advance(n => n + (speed === 2 ? 2 : 1)), [130, 76, 48][speed])
    return () => clearTimeout(id)
  }, [speed, length, done, hold, motion])
  function replay(index) { choose(index); advance(0); pause(false) }
  return <>
    <div className="heading">
      <div><h1>逐字回复</h1><p>对比不同输出速度下，新文字从亮起到落定的节奏。</p></div>
      <button className="primary" disabled={!motion} onClick={() => replay(example)}><Glyph name="reset" />重新演示</button>
    </div>
    <section className="surface output">
      <div className="output-story">
        <div className="output-question">{example ? '导出的文件会保留当前的筛选条件吗？' : '只读账号也能导出报表吗？'}</div>
        <div className="output-reply" data-streaming={motion && !done ? '' : undefined}>{motion ? text.slice(0, length) : text}</div>
        <button className="textBtn" onClick={() => replay(1-example)}><Glyph name="sample" />换个示例</button>
      </div>
      <div className="output-footer">
        <Choice names={['慢速', '常速', '快速']} value={speed} update={i => {pace(i); if (done) replay(example)}} label="回复速度"/>
        <button className="textBtn" disabled={!motion} onClick={() => done ? replay(example) : pause(!hold)}>
          <Glyph name={done || hold ? 'play' : 'pause'}/>{done ? '再次播放' : hold ? '继续输出' : '暂停输出'}
        </button>
      </div>
    </section>
    <p className="foot">{wave ? '使用示例回复，调速只影响本页播放。' : '逐字动效已关闭，仍可查看示例回复。'}</p>
  </>
}
