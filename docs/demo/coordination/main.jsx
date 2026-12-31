import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { DEFAULT_CONFIG } from '../../../src/client/core/config.ts'
import { installFrameScheduler, disposeFrameScheduler } from '../../../src/client/core/frame-scheduler.ts'
import { ALL_KEYFRAMES } from '../../../src/client/core/keyframes.ts'
import { reducedMotionCss } from '../../../src/client/core/motion.ts'
import { setRenderBudget } from '../../../src/client/core/performance.ts'
import { brandCss } from '../../../src/client/effects/brand.ts'
import { durationCss } from '../../../src/client/style/tokens.ts'
import { memberStyle } from '../../../src/client/team/member-style.ts'
import { atlasStyle } from '../../../src/client/team/atlas/style.ts'
import './style.css'
import { Navigation, scenes } from './Navigation.jsx'
import { LocaleProvider, useLocale } from './locale.jsx'
import { Team, scenario } from './Team.jsx'
import { reportAt } from './report.js'
import { Tasks } from './Tasks.jsx'
import { Members } from './Members.jsx'
import { Sessions } from './Sessions.jsx'
import { SendPreview } from './SendPreview.jsx'
import { Thinking } from './Thinking.jsx'
import { Tools, Reply } from './Output.jsx'
import { Entrance, Surfaces } from './Interface.jsx'
import { Settings } from './Settings.jsx'
import './shell.css'

const commonStyles = durationCss() + ALL_KEYFRAMES + reducedMotionCss() + memberStyle + atlasStyle
const params = new URLSearchParams(location.search)
const embedded = window.self !== window.top
function currentView() {
  return scenes.find(scene => scene.id === location.hash.slice(1)) ?? scenes[0]
}

// The demo owns a single rendering clock and keeps its preferences in memory.
function App() {
  const { lang, zh } = useLocale()
  const [scene, change] = useState(currentView)
  const [config, configure] = useState(DEFAULT_CONFIG)
  const [dark, night] = useState(false)
  const [skin, theme] = useState(null)
  const [paused, pause] = useState(false)
  const [hidden, hide] = useState(document.hidden)
  const [reduce, limit] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [count, setCount] = useState(() => {
    const value = Number(params.get('count'))
    return Number.isInteger(value) && value >= 3 && value <= 150 ? value : 4
  })
  const [nested, setNested] = useState(params.get('nested') === '1')
  const [stage, go] = useState('question')
  const report = useMemo(() => reportAt(stage, count, zh), [stage, count, zh])
  const [taskView] = useState(() => ({ dependencies: true, task: 'test' }))
  const [thread, openThread] = useState(null)
  const focus = useRef(null)
  const members = useMemo(() => scenario(count, report, nested, zh), [count, report, nested, zh])
  const motion = config.master && !paused && !reduce && !hidden
  const teamMotion = motion && config.teamMotion
  const view = scene.id
  function update(patch) {
    configure(prev => ({ ...prev, ...patch, effects: { ...prev.effects, ...patch.effects } }))
  }
  function openMember(id) {
    openThread(id)
    location.hash = 'members'
  }
  useEffect(() => {
    if (view !== 'members') openThread(null)
  }, [view])
  function focusMember(id) {
    focus.current = id
    location.hash = 'team'
  }
  useLayoutEffect(() => {
    document.title = scene.label[lang] + ' · Ratel Lumina'
  }, [scene, lang])
  useLayoutEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' })
  }, [scene])
  useEffect(() => {
    const m = matchMedia('(prefers-reduced-motion: reduce)')
    const sync = () => limit(m.matches)
    const vis = () => hide(document.hidden)
    const hash = () => change(currentView())
    m.addEventListener('change', sync)
    document.addEventListener('visibilitychange', vis)
    window.addEventListener('hashchange', hash)
    installFrameScheduler()
    return () => {
      disposeFrameScheduler()
      m.removeEventListener('change', sync)
      document.removeEventListener('visibilitychange', vis)
      window.removeEventListener('hashchange', hash)
    }
  }, [])
  // Install tokens before child layout effects measure the simulated host.
  return (
    <div className="review" data-dark={dark} data-still={!motion} data-scene={view} data-embedded={embedded}>
      <Host config={config} />
      <Navigation {...{scene, dark, night, pause, paused, reduce}} />
      <main key={view} id="scene" aria-label={scene.label[lang]}>
        {view === 'team' && <Team {...{ members, report, count, setCount, nested, setNested, focus, go }} motion={teamMotion} />}
        {view === 'tasks' && <Tasks {...{ members, report, focusMember, openMember, go }} view={taskView} motion={teamMotion} />}
        {view === 'members' && <Members {...{ members, report, focusMember, thread }} motion={teamMotion} />}
        {view === 'sessions' && <Sessions {...{config, update, motion, dark}} />}
        {view === 'send' && <SendPreview {...{config, update, motion, dark, theme}} skin={skin ?? 1} />}
        {view === 'thinking' && <Thinking {...{config, update, motion, theme}} skin={skin ?? 0} />}
        {view === 'tools' && <Tools {...{config, motion}} />}
        {view === 'reply' && <Reply {...{config, motion}} />}
        {view === 'entrance' && <Entrance {...{config, motion, update}} />}
        {view === 'surfaces' && <Surfaces {...{config, motion}} />}
        {view === 'settings' && <Settings {...{config, motion, update}} reset={() => configure(DEFAULT_CONFIG)} />}
      </main>
    </div>
  )
}

function Host({ config }) {
  useLayoutEffect(() => {
    const root = document.documentElement
    root.dataset.lumina = config.master ? 'on' : 'off'
    root.dataset.luminaIntensity = config.intensity
    root.dataset.luminaBrand = config.brand
    setRenderBudget(config.performance.profile)
  }, [config])
  return <style>{brandCss(config.brand) + commonStyles}</style>
}
createRoot(document.getElementById('app')).render(<LocaleProvider><App /></LocaleProvider>)
