import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { drawThinking } from '../../../src/client/effects/thinking-painter.ts'
import { requestMotionFrame, cancelMotionFrame } from '../../../src/client/core/frame-scheduler.ts'
import { Choice, Glyph } from './controls.jsx'

const modes = ['current', 'pearl', 'host']
export function Thinking({ motion, skin, theme, config, update }) {
  const variant = modes.indexOf(config.thinking)
  const [done, finish] = useState(false),
    [time, tick] = useState(0)
  useEffect(() => {
    if (!motion || done) return
    const t = setInterval(() => tick((i) => i + 1), 1000)
    return () => clearInterval(t)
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
          <h1>思考动效</h1>
          <p>保留原有的状态文案和计时，只替换左侧的等待图标。</p>
        </div>
        <Choice names={['DSH 默认', 'Claude Style']} value={skin} update={theme} label="外观示意" />
      </div>
      <section className="surface split">
        <div className={'chat ' + (skin ? 'claude' : '')}>
          <div className="rowtitle">
            报表中心 <span>/</span> 导出 CSV 报表
          </div>
          <div className="dialogue">
            <div className="message">帮我给报表页加个 CSV 导出，注意只读账号的权限。</div>
            <div className="reply">我先检查导出接口和权限配置，再安排前端与回归测试。</div>
            <div className="toolrow">
              <Glyph name="code" />
              读取文件 <span>reports/export.ts</span>
            </div>
            <div className="waiting" key={String(done) + variant}>
              {done ? (
                <Glyph name="check" />
              ) : variant === 2 ? (
                <span className="host-loader" aria-hidden="true" />
              ) : (
                <canvas className="light" ref={inline} width={64} height={64} aria-hidden="true" />
              )}
              {done ? '已停止' : skin ? '思考中' : '深度求索中'}
              <span>
                {skin ? '· ' + time + ' 秒' : '，用时 ' + time + ' 秒'}
                {!done && ' …'}
              </span>
            </div>
          </div>
          <div className="composer">
            <span>发送消息或创建任务</span>
            <div>
              <Glyph name="plus" />
              <span>标准模式</span>
              <button
                aria-label={done ? '重新演示' : '停止演示'}
                title={done ? '重新演示' : '停止演示'}
                onClick={done ? restart : () => finish(true)}
              >
                {done ? <Glyph name="reset" /> : <i />}
              </button>
            </div>
          </div>
        </div>
        <div className="material">
          <div className="materialTop">
            图标细节 <span>放大预览</span>
          </div>
          <div className="showcase">
            {done ? (
              <span className="stopped">演示已停止</span>
            ) : variant === 2 ? (
              <span className="host-loader" aria-hidden="true" />
            ) : (
              <canvas className="detail" ref={art} width={360} height={360} aria-hidden="true" />
            )}
          </div>
          <Choice
            names={['心流', '凝光', '跟随宿主']}
            value={variant}
            update={(i) => {
              update({ thinking: modes[i] })
              if (done) restart()
            }}
            label="思考动效方案"
          />
          <p>
            {variant === 2 ? '跟随宿主时不替换等待图标。这里用默认加载环示意。' : variant ? '冷暖光晕在球心交融，外沿随呼吸轻轻起伏。' : '一道亮光穿过交叠的光带，左右两侧交替舒展。'}
          </p>
          <button className="textBtn" onClick={restart}>
            <Glyph name="reset" />
            重新演示
          </button>
        </div>
      </section>
      <p className="foot">示例对话 · 可切换外观、暂停动效，或点击输入框中的停止按钮。</p>
    </>
  )
}
