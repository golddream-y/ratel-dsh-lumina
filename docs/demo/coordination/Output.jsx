import { useEffect, useLayoutEffect, useState } from 'react'
import { installToolMotion } from '../../../src/client/effects/tool-motion.ts'
import { installTypeWave } from '../../../src/client/effects/type-wave.ts'
import { Choice, Glyph } from './controls.jsx'
import { useLocale } from './locale.jsx'
import './output.css'

const states = ['running', 'ok', 'error', 'stopped']
const labels = {
  zh: ['执行中', '已完成', '执行失败', '已停止'],
  en: ['Running', 'Done', 'Failed', 'Stopped'],
}
const transcripts = {
  zh: [
    'RUN  tests/report-export.spec.ts\n\n✓ 导出字段顺序与表头一致\n· 正在验证只读账号权限…',
    'PASS  tests/report-export.spec.ts\n\n✓ 导出字段顺序与表头一致\n✓ 只读账号无法导出\n\n2 passed',
    'FAIL  tests/report-export.spec.ts\n\n× 只读账号无法导出\n  Expected 403, received 200',
    'RUN  tests/report-export.spec.ts\n\n已停止本次模拟测试。',
  ],
  en: [
    'RUN  tests/report-export.spec.ts\n\n✓ Column order matches the headers\n· Checking read-only permissions…',
    'PASS  tests/report-export.spec.ts\n\n✓ Column order matches the headers\n✓ Read-only users cannot export\n\n2 passed',
    'FAIL  tests/report-export.spec.ts\n\n× Read-only users cannot export\n  Expected 403, received 200',
    'RUN  tests/report-export.spec.ts\n\nTest run stopped.',
  ],
}
function ToolRow({ name, file, command, mode, children }) {
  const { lang } = useLocale()
  const [open, toggle] = useState(command)
  return (
    <div data-chat-flow-kind="tool-call" data-chat-node-key={file}>
      <div className="preview-tool" data-tool={command ? 'bash' : 'read'} data-variant={command ? 'bash' : 'read'} data-state={states[mode]}>
        <div data-disclosure-header="">
          <button data-disclosure-row="" aria-expanded={open} onClick={() => toggle(!open)}>
            <span><Glyph name={command ? 'code' : 'sample'} /></span>
            {name}<code>{file}</code><em>{labels[lang][mode]}</em><Glyph name="chevron" />
          </button>
        </div>
        {open && <pre>{children}</pre>}
      </div>
    </div>
  )
}

export function Tools({ motion, config }) {
  const { lang, t } = useLocale()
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
      <div><h1>{t('工具执行', 'Tool calls')}</h1><p>{t('展开工具查看输出，切换执行状态观察图标旁的柔光。', 'Expand a tool to see its output. Switch states to see the glow around its icon.')}</p></div>
      <button className="primary" disabled={!motion} onClick={() => {setMode(0); restart(i => i + 1)}}>
        <Glyph name="play" />{t('播放全程', 'Play through')}
      </button>
    </div>
    <section className="surface output">
      <div className="output-story" data-conversation-content="" data-conversation-region="chat" data-conversation-session="tools">
        <div className="output-question">{t('帮我跑一下报表导出的权限测试。', 'Run the permission tests for report exports.')}</div>
        <p>{t('我先检查测试脚本，再单独运行导出用例。', 'I’ll check the test script first, then run just the export tests.')}</p>
        <ToolRow name={t('读取文件', 'Read file')} file="package.json" mode={1} command={false}>{'{\n  "scripts": { "test": "vitest run" }\n}'}</ToolRow>
        <ToolRow key={replay} name={t('运行命令', 'Run command')} file="npm test" mode={mode} command>{'$ npm test -- report-export\n' + transcripts[lang][mode]}</ToolRow>
      </div>
      <div className="output-footer">
        <Choice names={labels[lang]} value={mode} update={i => {restart(0); setMode(i)}} label={t('工具状态', 'Tool status')} />
        <p>{enabled ? t('仅模拟输出，不运行命令', 'Simulated output') : t('工具动效已关闭', 'Tool motion is off')}</p>
      </div>
    </section>
  </>
}

const messages = {
  zh: [
    '只读账号可以浏览报表，但不能导出 CSV。\n\n我已在服务端补上权限校验，并为只读账号增加了回归测试。现在，即使绕过页面按钮直接请求导出接口，也会收到没有导出权限的提示。',
    '报表页保留原有的筛选条件，导出时沿用当前日期范围。\n\n生成文件前先核对字段顺序和列标题，再将内容逐行写入 CSV。数据为空时，文件仍保留表头。',
  ],
  en: [
    'Read-only users can view reports, but they can’t export CSV files.\n\nI added a server-side permission check and a regression test. The server now denies access even if someone calls the export endpoint directly.',
    'Yes. The export uses the filters and date range you selected on the reports page.\n\nIt checks the column order and headers before writing each row to the CSV. Even an empty report keeps its headers.',
  ],
}
export function Reply({ config, motion }) {
  const { lang, t } = useLocale()
  const [example, choose] = useState(0)
  const [speed, pace] = useState(1)
  const [step, advance] = useState(0)
  const [hold, pause] = useState(false)
  const text = messages[lang][example]
  const steps = messages.zh[example].length
  const done = step >= steps
  const wave = motion && config.effects.typeWave
  useLayoutEffect(() => {
    if (wave) return installTypeWave(document, config.intensity)
  }, [wave, config.intensity])
  useEffect(() => {
    if (!motion || done || hold) return
    const id = setTimeout(() => advance(n => n + (speed === 2 ? 2 : 1)), [130, 76, 48][speed])
    return () => clearTimeout(id)
  }, [speed, step, done, hold, motion])
  function replay(index) { choose(index); advance(0); pause(false) }
  return <>
    <div className="heading">
      <div><h1>{t('逐字回复', 'Streaming replies')}</h1><p>{t('对比不同输出速度下，新文字从亮起到落定的节奏。', 'Compare how new text lights up and settles at different speeds.')}</p></div>
      <button className="primary" disabled={!motion} onClick={() => replay(example)}><Glyph name="reset" />{t('重新演示', 'Replay')}</button>
    </div>
    <section className="surface output">
      <div className="output-story">
        <div className="output-question">{example ? t('导出的文件会保留当前的筛选条件吗？', 'Will the export keep my current filters?') : t('只读账号也能导出报表吗？', 'Can read-only users export reports?')}</div>
        <div className="output-reply" data-streaming={motion && !done ? '' : undefined}>{motion ? text.slice(0, Math.ceil(text.length * step / steps)) : text}</div>
        <button className="textBtn" onClick={() => replay(1-example)}><Glyph name="sample" />{t('换个示例', 'Next example')}</button>
      </div>
      <div className="output-footer">
        <Choice names={t(['慢速', '常速', '快速'], ['Slow', 'Normal', 'Fast'])} value={speed} update={i => {pace(i); if (done) replay(example)}} label={t('回复速度', 'Reply speed')}/>
        <button className="textBtn" disabled={!motion} onClick={() => done ? replay(example) : pause(!hold)}>
          <Glyph name={done || hold ? 'play' : 'pause'}/>{done ? t('再次播放', 'Play again') : hold ? t('继续输出', 'Resume reply') : t('暂停输出', 'Pause reply')}
        </button>
      </div>
    </section>
    <p className="foot">{wave ? t('使用示例回复，调速只影响本页播放。', 'Speed changes apply only to this preview.') : t('逐字动效已关闭，仍可查看示例回复。', 'The character wave is off. You can still read the sample reply.')}</p>
  </>
}
