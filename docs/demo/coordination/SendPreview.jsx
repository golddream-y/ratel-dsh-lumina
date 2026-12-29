import { useLayoutEffect, useRef, useState } from 'react'
import { BrandMark } from '../../../src/client/brand/artwork.tsx'
import { disposeFrameScheduler, installFrameScheduler } from '../../../src/client/core/frame-scheduler.ts'
import { brandCss } from '../../../src/client/effects/brand.ts'
import { installComposer } from '../../../src/client/effects/composer.ts'
import { installComposerRibbon } from '../../../src/client/effects/composer-ribbon.ts'
import { installPress } from '../../../src/client/effects/press.ts'
import { installSendTransfer } from '../../../src/client/effects/send-transfer.ts'
import { durationCss } from '../../../src/client/style/tokens.ts'
import { Choice, Glyph } from './controls.jsx'
import './send.css'

const examples = ['帮我检查一下报表导出的权限逻辑。', '只读账号也能导出吗？', '再补一个回归测试。', '继续']
const modes = ['flow', 'liquid', 'off']
const tokens = brandCss('deepseek') + durationCss()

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

function usePreviewEffects(host, themed, motion, mode, dark) {
  // Decoration layers are attached to body, outside the React stage.
  useLayoutEffect(() => {
    const html = document.documentElement
    html.dataset.lumina = 'on'
    html.dataset.luminaIntensity = 'normal'
    html.dataset.luminaBrand = 'deepseek'
    document.body.toggleAttribute('data-dsh-claude-style', themed)
    return () => {
      delete html.dataset.lumina
      delete html.dataset.luminaIntensity
      delete html.dataset.luminaBrand
      delete document.body.dataset.dshClaudeStyle
    }
  }, [themed])
  useLayoutEffect(() => {
    document.body.dataset.previewTone = dark ? 'dark' : 'light'
    return () => { delete document.body.dataset.previewTone }
  }, [dark])
  useLayoutEffect(() => {
    if (!motion) return
    installFrameScheduler()
    const edge = installComposer(themed)
    const ribbon = installComposerRibbon(themed)
    const press = installPress(host.streaming, 'normal', host, themed)
    return () => {
      press()
      ribbon()
      edge()
      disposeFrameScheduler()
    }
  }, [host, themed, motion])
  useLayoutEffect(() => {
    if (!motion || mode === 'off') return
    return installSendTransfer(host, mode, 'normal', themed).dispose
  }, [host, themed, motion, mode])
}

function Welcome({ themed }) {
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
          <BrandMark size={35} periodic={false} whale="coral-whale" />
        </span>
      )}
      {themed ? '今天想做点什么？' : '探索未知之境'}
    </h2>
  )
}

function Conversation({ themed, motion, mode, dark, reset }) {
  const [host] = useState(createSession)
  const [messages, setMessages] = useState([])
  const [empty, setEmpty] = useState(false)
  const editor = useRef(null)
  const nextExample = useRef(1)
  const scroll = useRef(null)
  const home = !messages.length
  usePreviewEffects(host, themed, motion, mode, dark)

  function refill() {
    const input = editor.current
    input.textContent = examples[nextExample.current++ % examples.length]
    input.focus()
    window.getSelection()?.collapse(input, input.childNodes.length)
    setEmpty(false)
  }
  useLayoutEffect(() => { editor.current.textContent = examples[0] }, [])
  useLayoutEffect(() => {
    if (!home) scroll.current.scrollTop = scroll.current.scrollHeight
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
        {home ? <Welcome themed={themed} /> : (
          <div className="send-thread" ref={scroll} data-conversation-content="" data-conversation-scroll=""
            data-conversation-region="chat" data-conversation-session="preview" role="log" aria-label="已发送的消息">
            {messages.map(({ id, text }) => (
              <div key={id} data-chat-node-key={id}>
                <div className="send-bubble"><span>{text}</span></div>
              </div>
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

export function SendPreview({ motion, skin, theme, dark }) {
  const [mode, select] = useState(0)
  const [session, restart] = useState(0)
  return (
    <>
      <style>{tokens}</style>
      <div className="heading">
        <div>
          <h1>新会话与发送</h1>
          <p>{skin ? '光绸在新会话展开，聚焦输入框后持续流动。' : '聚焦输入框展开玻璃光绸，移开焦点后淡出。'}</p>
        </div>
        <Choice names={['DSH 默认', 'Claude Style']} value={skin} update={theme} label="外观示意" />
      </div>
      <div className="surface send-surface">
        <Conversation key={session} themed={!!skin} motion={motion} mode={modes[mode]} dark={dark}
          reset={() => restart(n => n + 1)} />
        <div className="send-controls">
          <Choice names={['流光', '水滴', '仅按钮']} value={mode} update={select} label="发送效果" />
          <p>{!motion ? '动效已暂停，仍可试发消息。' : !skin && !navigator.gpu ? '此浏览器未提供 WebGPU，仍可试发消息。'
            : mode === 2 ? '只预览按钮边缘的弧光。' : 'Enter 发送，Shift + Enter 换行'}</p>
        </div>
      </div>
      <p className="foot">本地演示 · 消息只在当前页面显示，不会发给模型。</p>
    </>
  )
}
