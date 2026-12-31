import { Fragment, useLayoutEffect, useRef, useState } from 'react'
import { SidebarMark } from '../../../src/client/brand/artwork.tsx'
import { runEffects } from '../../../src/client/core/registry.ts'
import { installCaret } from '../../../src/client/effects/caret.ts'
import { installComposer } from '../../../src/client/effects/composer.ts'
import { installComposerRibbon } from '../../../src/client/effects/composer-ribbon.ts'
import { installPress } from '../../../src/client/effects/press.ts'
import { installSendTransfer } from '../../../src/client/effects/send-transfer.ts'
import { installThinking } from '../../../src/client/effects/thinking.ts'
import { installToolMotion } from '../../../src/client/effects/tool-motion.ts'
import { installTypeWave } from '../../../src/client/effects/type-wave.ts'
import { Choice, Glyph } from './controls.jsx'
import { ExampleReply } from './ExampleReply.jsx'
import './send.css'

const examples = ['帮我检查一下报表导出的权限逻辑。', '只读账号也能导出吗？', '再补一个回归测试。', '继续']
const modes = ['flow', 'liquid', 'dissolve', 'ghost', 'off']

// Only the host is simulated. The client adapters observe a real click or
// keydown and have to correlate it with a local receipt and a visible bubble.
function face(value) {
  const listeners = new Set()
  return {
    getSnapshot: () => value,
    subscribe(fn) {
      listeners.add(fn)
      return () => listeners.delete(fn)
    },
    set(next) {
      value = next
      listeners.forEach(fn => fn())
    },
  }
}

function createSession() {
  const session = face({ pendingSubmissions: [] })
  const chat = face({ order: [], nodes: new Map() })
  return {
    sessions: { binding: () => ({ session }) },
    uiSession: { current: face({ key: 'preview' }) },
    uiConversation: { binding: () => ({ target: () => chat }) },
    streaming: face(false),
    submit(text) {
      const { order, nodes } = chat.getSnapshot()
      const id = 'preview-' + order.length
      session.set({ pendingSubmissions: [{ requestId: id, placement: 'transcript', text, time: Date.now() }] })
      nodes.set(id, { data: { source: { kind: 'user', rpcId: id } } })
      chat.set({ order: [...order, id], nodes })
      session.set({ pendingSubmissions: [] })
      return { id, text }
    },
  }
}

function usePreviewEffects(host, themed, motion, config, dark) {
  const { intensity, thinking, effects } = config
  const { composerGlow, composerRibbon, press, caret, toolMotion, typeWave, sendTransition } = effects
  // Decoration layers are attached to body, outside the React stage.
  useLayoutEffect(() => {
    document.body.toggleAttribute('data-dsh-claude-style', themed)
    return () => { delete document.body.dataset.dshClaudeStyle }
  }, [themed])
  useLayoutEffect(() => {
    document.body.dataset.previewTone = dark ? 'dark' : 'light'
    return () => { delete document.body.dataset.previewTone }
  }, [dark])
  useLayoutEffect(() => runEffects(
    { master: motion, enabled: id => id === 'thinking' ? thinking !== 'host' : effects[id] },
    {
      composerGlow: () => installComposer(themed),
      composerRibbon: () => installComposerRibbon(themed),
      press: () => installPress(host.streaming, intensity, host, themed),
      caret: () => installCaret(),
      // Both mock skins expose the same native waiting icon slot.
      thinking: () => installThinking(thinking, false),
      toolMotion: () => installToolMotion(),
      typeWave: () => installTypeWave(document, intensity),
    },
  ), [host, themed, motion, intensity, thinking, composerGlow, composerRibbon, press, caret, toolMotion, typeWave])
  // Comparing transfers should not tear down the page's GPU renderer.
  useLayoutEffect(() => runEffects(
    { master: motion, enabled: () => sendTransition !== 'off' },
    { sendTransition: () => installSendTransfer(host, sendTransition, intensity, themed).dispose },
  ), [host, themed, motion, intensity, sendTransition])
}

function Welcome({ themed, config }) {
  return (
    <h2 className="send-greeting" data-dsh-claude-part={themed ? 'hero-headline' : undefined}>
      {themed ? (
        <svg width="32" height="32" viewBox="0 0 32 32" fill="currentColor" aria-hidden="true">
          {Array.from({length: 12}, (_, i) =>
            <path key={i} transform={'rotate(' + i * 30 + ' 16 16)'} d="M15.4 16 14.3 2.6 16.7.9 17 16Z" />
          )}
        </svg>
      ) : (
        <span data-slot="conversation.hero.brand.mark">
          <SidebarMark size={35} periodic={false} preset={config.master && config.effects.brand ? config.brandMark : 'blue-whale'} />
        </span>
      )}
      {themed ? '今天想做点什么？' : '探索未知之境'}
    </h2>
  )
}

function Conversation({ themed, motion, config, dark, reset }) {
  const [host] = useState(createSession)
  const [messages, setMessages] = useState([])
  const [empty, setEmpty] = useState(false)
  const editor = useRef(null)
  const nextExample = useRef(1)
  const scroll = useRef(null)
  const follow = useRef(true)
  const home = !messages.length
  usePreviewEffects(host, themed, motion, config, dark)

  function refill() {
    const input = editor.current
    input.textContent = examples[nextExample.current++ % examples.length]
    input.focus()
    window.getSelection()?.collapse(input, input.childNodes.length)
    setEmpty(false)
  }
  useLayoutEffect(() => { editor.current.textContent = examples[0] }, [])
  useLayoutEffect(() => {
    const thread = scroll.current
    if (!thread) return
    follow.current = true
    thread.scrollTop = thread.scrollHeight
    const observer = new ResizeObserver(() => {
      if (follow.current) thread.scrollTop = thread.scrollHeight
    })
    observer.observe(thread.lastElementChild)
    return () => observer.disconnect()
  }, [messages])
  function submit() {
    const text = editor.current.innerText
    if (!text.trim()) return
    const message = host.submit(text)
    editor.current.textContent = ''
    setEmpty(true)
    setMessages(previous => [...previous, message])
  }

  return (
    <div className="send-desk" data-skin={themed ? 'clay' : 'blue'} data-phase={home ? 'hero' : 'chat'}>
      <div className="send-top">
        <div className="send-title"><Glyph name="folder" />报表中心<span>/</span>{home ? '新会话' : '本地对话'}</div>
        <button onClick={reset}><Glyph name="plus" />新会话</button>
      </div>
      <section className="send-stage" data-composer-seat=""
        data-dsh-claude-part={home && themed ? 'composer-stack composer-hero' : undefined}>
        {home ? <Welcome themed={themed} config={config} /> : (
          <div className="send-thread" ref={scroll} data-conversation-content="" data-conversation-scroll=""
            data-conversation-region="chat" data-conversation-session="preview" role="log" aria-label="示例对话"
            onScroll={({ currentTarget: el }) => { follow.current = el.scrollHeight - el.scrollTop - el.clientHeight < 24 }}>
            {messages.map(({ id, text }, index) => (
              <Fragment key={id}>
                <div data-chat-node-key={id}>
                  <div className="send-bubble"><span>{text}</span></div>
                </div>
                <ExampleReply id={id} index={index} themed={themed} animate={motion && index === messages.length - 1} />
              </Fragment>
            ))}
          </div>
        )}
        <div className="send-input" data-composer-card="">
          <div ref={editor} contentEditable="plaintext-only" data-composer-input="" role="textbox" aria-multiline="true"
            aria-label="消息" data-placeholder="输入消息，或填入示例继续发送"
            onInput={e => setEmpty(!e.currentTarget.innerText.trim())}
            onKeyDown={e => {
              if (e.key !== 'Enter' || e.shiftKey || e.nativeEvent.isComposing || e.keyCode === 229) return
              e.preventDefault()
              if (!e.repeat) submit()
            }} />
          <div className="send-input-actions">
            <button className="send-fill" onClick={refill}><Glyph name="sample" />{empty ? '填入示例' : '换个示例'}</button>
            <button className="send-arrow" aria-label="发送消息" title="发送消息 (Enter)" disabled={empty} onClick={submit}
              data-dsh-claude-part={themed ? 'composer-primary' : undefined}>
              <Glyph name="up" />
            </button>
          </div>
        </div>
      </section>
    </div>
  )
}

export function SendPreview({ motion, skin, theme, dark, config, update }) {
  const { sendTransition, press, composerRibbon } = config.effects
  const [session, restart] = useState(0)
  return (
    <>
      <div className="heading">
        <div>
          <h1>新会话与发送</h1>
          <p>{!composerRibbon || !motion ? '试发一条消息，查看工具调用和示例回复。'
            : skin ? '光绸缓慢流动。点进输入框，暖光掠过，光绸随之提亮加速。' : '点进输入框，玻璃光绸提亮加速。移开焦点，光绸变淡，继续缓慢流动。'}</p>
        </div>
        <Choice names={['DSH 默认', 'Claude Style']} value={skin} update={theme} label="外观示意" />
      </div>
      <div className="surface send-surface">
        <Conversation key={session} themed={!!skin} motion={motion} config={config} dark={dark}
          reset={() => restart(n => n + 1)} />
        <div className="send-controls">
          <Choice names={['流光', '水滴', '文字消解', '小幽灵', press ? '仅按钮' : '关闭']} value={modes.indexOf(sendTransition)}
            update={i => update({ effects: { sendTransition: modes[i] } })} label="发送效果" />
          <p>{!motion ? '动效已暂停，仍可试发消息。' : !skin && !navigator.gpu ? '此浏览器未提供 WebGPU，仍可试发消息。'
            : sendTransition === 'off' && press ? '只预览按钮边缘的弧光。' : 'Enter 发送，Shift + Enter 换行'}</p>
        </div>
      </div>
      <p className="foot">本地演示 · 工具调用和回复均为预设示例，消息不会发给模型。</p>
    </>
  )
}
