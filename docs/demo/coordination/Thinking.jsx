import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { drawThinking } from '../../../src/client/effects/thinking-painter.ts'
import { requestMotionFrame, cancelMotionFrame } from '../../../src/client/core/frame-scheduler.ts'
import { en, zh } from '../../../src/client/locales.ts'
import { Choice, Glyph } from './controls.jsx'
import { useLocale } from './locale.jsx'

const modes = ['current', 'pearl', 'host']
export function Thinking({ motion, skin, theme, config, update }) {
  const { t } = useLocale()
  const labels = t(zh, en)
  const variant = modes.indexOf(config.thinking)
  const [done, finish] = useState(false),
    [time, tick] = useState(0)
  useEffect(() => {
    if (!motion || done) return
    const timer = setInterval(() => tick((i) => i + 1), 1000)
    return () => clearInterval(timer)
  }, [motion, done])
  const inline = useRef(null),
    art = useRef(null),
    elapsed = useRef(0)
  useLayoutEffect(() => {
    if (done || variant === 2) return
    let frame, previous = performance.now()
    function render(now) {
      elapsed.current += Math.min(now - previous, 80) / 1000
      previous = now
      for (const ref of [inline, art]) drawThinking(ref.current.getContext('2d'), modes[variant], elapsed.current)
      if (motion) frame = requestMotionFrame(render, 'background')
    }
    render(previous)
    return () => cancelMotionFrame(frame)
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
          <h1>{labels.thinking}</h1>
          <p>{t('保留原有的状态文案和计时，只替换左侧的等待图标。', 'Change the waiting icon while keeping the status and timer in place.')}</p>
        </div>
        <Choice names={[t('DSH 默认', 'DSH default'), 'Claude Style']} value={skin} update={theme} label={t('外观示意', 'Theme')} />
      </div>
      <section className="surface split">
        <div className={'chat ' + (skin ? 'claude' : '')}>
          <div className="rowtitle">
            {t('报表中心', 'Reports')} <span>/</span> {t('导出 CSV 报表', 'Export CSV')}
          </div>
          <div className="dialogue">
            <div className="message">{t('帮我给报表页加个 CSV 导出，注意只读账号的权限。', 'Add CSV export to the reports page. Check the permissions for read-only users.')}</div>
            <div className="reply">{t('我先检查导出接口和权限配置，再安排前端与回归测试。', 'I’ll check the export endpoint and permissions, then plan the UI changes and regression tests.')}</div>
            <div className="toolrow">
              <Glyph name="code" />
              {t('读取文件', 'Read file')} <span>reports/export.ts</span>
            </div>
            <div className="waiting" key={String(done) + variant}>
              {done ? (
                <Glyph name="check" />
              ) : variant === 2 ? (
                <span className="host-loader" aria-hidden="true" />
              ) : (
                <canvas className="light" ref={inline} width={64} height={64} aria-hidden="true" />
              )}
              {done ? t('已停止', 'Stopped') : skin ? t('思考中', 'Thinking') : t('深度求索中', 'Thinking deeply')}
              <span>
                {t(skin ? '· ' + time + ' 秒' : '，用时 ' + time + ' 秒', (skin ? '· ' : '\u00a0· ') + time + 's')}
                {!done && ' …'}
              </span>
            </div>
          </div>
          <div className="composer">
            <span>{t('发送消息或创建任务', 'Send a message or create a task')}</span>
            <div>
              <Glyph name="plus" />
              <span>{t('标准模式', 'Standard')}</span>
              <button
                aria-label={done ? t('重新演示', 'Replay') : t('停止演示', 'Stop')}
                title={done ? t('重新演示', 'Replay') : t('停止演示', 'Stop')}
                onClick={done ? restart : () => finish(true)}
              >
                {done ? <Glyph name="reset" /> : <i />}
              </button>
            </div>
          </div>
        </div>
        <div className="material">
          <div className="materialTop">
            {t('图标细节', 'Icon detail')} <span>{t('放大预览', 'Zoomed in')}</span>
          </div>
          <div className="showcase">
            {done ? (
              <span className="stopped">{t('演示已停止', 'Preview stopped')}</span>
            ) : variant === 2 ? (
              <span className="host-loader" aria-hidden="true" />
            ) : (
              <canvas className="detail" ref={art} width={360} height={360} aria-hidden="true" />
            )}
          </div>
          <Choice
            names={modes.map(mode => labels['thinking_' + mode])}
            value={variant}
            update={(i) => {
              update({ thinking: modes[i] })
              if (done) restart()
            }}
            label={t('思考动效方案', 'Thinking style')}
          />
          <p>
            {variant === 2 ? t('跟随宿主时不替换等待图标。这里用默认加载环示意。', 'Keep the theme’s waiting icon, shown here as a spinner.')
              : variant ? t('冷暖光晕在球心交融，外沿随呼吸轻轻起伏。', 'Warm and cool hues blend at the center as the orb gently pulses.')
                : t('一道亮光穿过交叠的光带，左右两侧交替舒展。', 'A glint travels along the ribbon as its two loops take turns opening up.')}
          </p>
          <button className="textBtn" onClick={restart}>
            <Glyph name="reset" />
            {t('重新演示', 'Replay')}
          </button>
        </div>
      </section>
      <p className="foot">{t('示例对话 · 可切换外观、暂停动效，或点击输入框中的停止按钮。', 'Switch themes, pause motion, or press Stop in the composer.')}</p>
    </>
  )
}
