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
import { en, zh } from '../../../src/client/locales.ts'
import { Choice, Glyph } from './controls.jsx'
import { ExampleReply } from './ExampleReply.jsx'
import { useLocale } from './locale.jsx'
import './send.css'

const prompts = {
  zh: ['帮我检查一下报表导出的权限逻辑。', '只读账号也能导出吗？', '再补一个回归测试。', '继续'],
  en: ['Check who can export reports.', 'Can read-only users export reports?', 'Add a regression test.', 'Continue'],
}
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
  const { t } = useLocale()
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
      {themed ? t('今天想做点什么？', 'What’s on your mind?') : t('探索未知之境', 'Explore the unknown')}
    </h2>
  )
}

function Conversation({ themed, motion, config, dark, reset }) {
  const { lang, t } = useLocale()
  const examples = prompts[lang]
  const [host] = useState(createSession)
  const [messages, setMessages] = useState([])
  const [empty, setEmpty] = useState(false)
  const editor = useRef(null)
  const draftExample = useRef(0)
  const nextExample = useRef(1)
  const scroll = useRef(null)
  const follow = useRef(true)
  const home = !messages.length
  usePreviewEffects(host, themed, motion, config, dark)

  function refill() {
    const input = editor.current
    draftExample.current = nextExample.current++ % examples.length
    input.textContent = examples[draftExample.current]
    input.focus()
    window.getSelection()?.collapse(input, input.childNodes.length)
    setEmpty(false)
  }
  // Translate only the untouched samples, including in the chat history.
  useLayoutEffect(() => {
    if (draftExample.current !== null) editor.current.textContent = examples[draftExample.current]
  }, [examples])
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
    const message = { ...host.submit(text), sample: draftExample.current }
    draftExample.current = null
    editor.current.textContent = ''
    setEmpty(true)
    setMessages(previous => [...previous, message])
  }

  return (
    <div className="send-desk" data-skin={themed ? 'clay' : 'blue'} data-phase={home ? 'hero' : 'chat'}>
      <div className="send-top">
        <div className="send-title"><Glyph name="folder" />{t('报表中心', 'Reports')}<span>/</span>{home ? t('新会话', 'New chat') : t('本地对话', 'Local chat')}</div>
        <button onClick={reset}><Glyph name="plus" />{t('新会话', 'New chat')}</button>
      </div>
      <section className="send-stage" data-composer-seat=""
        data-dsh-claude-part={home && themed ? 'composer-stack composer-hero' : undefined}>
        {home ? <Welcome themed={themed} config={config} /> : (
          <div className="send-thread" ref={scroll} data-conversation-content="" data-conversation-scroll=""
            data-conversation-region="chat" data-conversation-session="preview" role="log" aria-label={t('示例对话', 'Sample conversation')}
            onScroll={({ currentTarget: el }) => { follow.current = el.scrollHeight - el.scrollTop - el.clientHeight < 24 }}>
            {messages.map(({ id, text, sample }, index) => (
              <Fragment key={id}>
                <div data-chat-node-key={id}>
                  <div className="send-bubble"><span>{sample === null ? text : examples[sample]}</span></div>
                </div>
                <ExampleReply id={id} index={index} themed={themed} animate={motion && index === messages.length - 1} />
              </Fragment>
            ))}
          </div>
        )}
        <div className="send-input" data-composer-card="">
          <div ref={editor} contentEditable="plaintext-only" data-composer-input="" role="textbox" aria-multiline="true"
            aria-label={t('消息', 'Message')} data-placeholder={t('输入消息，或填入示例继续发送', 'Type a message or use an example')}
            onInput={e => {
              draftExample.current = null
              setEmpty(!e.currentTarget.innerText.trim())
            }}
            onKeyDown={e => {
              if (e.key !== 'Enter' || e.shiftKey || e.nativeEvent.isComposing || e.keyCode === 229) return
              e.preventDefault()
              if (!e.repeat) submit()
            }} />
          <div className="send-input-actions">
            <button className="send-fill" onClick={refill}><Glyph name="sample" />{empty ? t('填入示例', 'Use example') : t('换个示例', 'Next example')}</button>
            <button className="send-arrow" aria-label={t('发送消息', 'Send message')} title={t('发送消息 (Enter)', 'Send message (Enter)')} disabled={empty} onClick={submit}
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
  const { t } = useLocale()
  const labels = t(zh, en)
  const { sendTransition, press, composerRibbon } = config.effects
  const [session, restart] = useState(0)
  return (
    <>
      <div className="heading">
        <div>
          <h1>{t('新会话与发送', 'New chat and sending')}</h1>
          <p>{!composerRibbon || !motion ? t('试发一条消息，查看工具调用和示例回复。', 'Send a message to see a tool call and a sample reply.')
            : skin ? t('光绸缓慢流动。点进输入框，暖光掠过，光绸随之提亮加速。', 'Click in the composer. A warm glow sweeps across the ribbon as it brightens and speeds up.')
              : t('点进输入框，玻璃光绸提亮加速。移开焦点，光绸变淡，继续缓慢流动。', 'Focus the composer to brighten the ribbon and speed it up. Click away to let it drift.')}</p>
        </div>
        <Choice names={[t('DSH 默认', 'DSH default'), 'Claude Style']} value={skin} update={theme} label={t('外观示意', 'Theme')} />
      </div>
      <div className="surface send-surface">
        <Conversation key={session} themed={!!skin} motion={motion} config={config} dark={dark}
          reset={() => restart(n => n + 1)} />
        <div className="send-controls">
          <Choice names={[labels.transferModeFlow, labels.transferModeLiquid, labels.transferModeDissolve, labels.transferModeGhost,
            press ? t('仅按钮', 'Button only') : labels.transferModeOff]} value={modes.indexOf(sendTransition)}
            update={i => update({ effects: { sendTransition: modes[i] } })} label={t('发送效果', 'Send effect')} />
          <p>{!motion ? t('动效已暂停，仍可试发消息。', 'Motion is paused. You can still send messages.')
            : !skin && !navigator.gpu ? t('此浏览器未提供 WebGPU，仍可试发消息。', 'WebGPU is unavailable. You can still send messages.')
              : sendTransition === 'off' && press ? t('只预览按钮边缘的弧光。', 'Only the send button lights up.')
                : t('Enter 发送，Shift + Enter 换行', 'Enter to send · Shift + Enter for a new line')}</p>
        </div>
      </div>
    </>
  )
}
