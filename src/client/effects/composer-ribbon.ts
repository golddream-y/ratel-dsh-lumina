import { requestMotionFrame, cancelMotionFrame } from '../core/frame-scheduler.ts'
import { renderBudget } from '../core/performance.ts'
import { RIBBON_FLOW } from '../style/tokens.ts'
import { composerRibbonScene, composerRibbonReady, currentHeroSession } from '../adapter/targets.ts'
import { claudeHeroGap } from '../adapter/claude-style.ts'
import { placeViewportOverlay, watchViewportScale } from '../core/viewport.ts'
import { prefersReducedMotion, watchReducedMotion } from '../core/motion.ts'
import type { RibbonBox } from './composer-ribbon-bounds.ts'
import { ribbonViewport, type RibbonViewport } from './composer-ribbon-bounds.ts'
import { createRibbonRenderer, type RibbonRenderer } from './composer-ribbon-renderer.ts'

/** Reveal once, then vary the speed of the same surface with composer focus. */
export function installComposerRibbon(themed = false): () => void {
  if(typeof ResizeObserver === 'undefined') return ()=>{}
  const canvas=document.createElement('canvas')
  canvas.className='lumina-composer-ribbon'
  canvas.setAttribute('aria-hidden','true')
  canvas.draggable=false
  canvas.style.cssText='position:fixed;pointer-events:none;z-index:1;opacity:0;transition:opacity 450ms ease;contain:strict;-webkit-app-region:no-drag;app-region:no-drag;'
  canvas.style.setProperty('pointer-events','none','important')
  let scene: ReturnType<typeof composerRibbonScene>=null
  let box: RibbonBox={x:0,y:0,width:0,height:0}
  let bounds:RibbonViewport|null=null
  let width=0,height=0,raf=0,updateFrame=0,last=0
  let disposed=false,phase=0,sessionKey: string|undefined
  let renderer: RibbonRenderer | null=null, initializing=false, unavailable=false
  let generation=0, dark=false, blurred=false, resting=false
  let activity=1, age=0, focusedAt: number | undefined
  let anchors: Element[]=[]
  const releaseRenderer=()=>{
    generation++;stop()
    last=0;focusedAt=undefined;canvas.style.opacity='0'
    renderer?.dispose();renderer=null;canvas.remove()
  }
  const initialize=()=>{
    if(renderer||initializing||unavailable||disposed) return
    initializing=true
    const attempt=++generation
    const fail=()=>{
      if(disposed||attempt!==generation) return
      unavailable=true;releaseRenderer()
    }
    void createRibbonRenderer(canvas,fail,themed).then(value=>{
      initializing=false
      if(disposed||attempt!==generation) {value?.dispose();schedule();return}
      if(!value) {fail();return}
      renderer=value
      schedule()
    }).catch(()=>{initializing=false;if(attempt===generation) fail();else schedule()})
  }
  const stop=()=>{cancelMotionFrame(raf);raf=0}
  const queueDraw=()=>{
    if (!raf && !disposed && !unavailable && renderer) {
      raf=requestMotionFrame(draw, resting && activity===0 ? 'ribbon-idle' : 'background')
    }
  }
  function draw(now:number) {
    raf=0
    if(disposed || blurred || document.hidden || prefersReducedMotion()) { stop();return }
    // Keep elapsed time at the lower idle frame rate, but never catch up a long stall.
    const limit = activity===0 ? 1.5/renderBudget().ribbonIdleFps : .06
    const dt = last ? Math.min(limit, (now-last)/1000) : 0
    last=now
    age+=dt
    if (!resting) activity=Math.min(1, activity+dt/RIBBON_FLOW.accelerate)
    else if (phase>=RIBBON_FLOW.reveal) activity=Math.max(0, activity-dt/RIBBON_FLOW.decelerate)
    const eased=activity*activity*(3-2*activity)
    phase+=dt*(RIBBON_FLOW.idleSpeed+(1-RIBBON_FLOW.idleSpeed)*eased)
    // The reflection follows real elapsed time, even while the surface accelerates.
    const sweep = focusedAt === undefined ? undefined
      : Math.min(1, (age-focusedAt)/Math.max(RIBBON_FLOW.focusSweep, RIBBON_FLOW.reveal-focusedAt))
    if(bounds) renderer?.render(width,height,box,phase,true,bounds,dark,sweep)
    queueDraw()
  }
  const resize=new ResizeObserver(()=>schedule())
  function update() {
    updateFrame=0
    if(disposed||unavailable) return
    const next=composerRibbonScene(themed)
    if(!next || prefersReducedMotion()) {
      releaseRenderer();scene=null;resize.disconnect();anchors=[];return
    }
    if(blurred || document.hidden) {stop();last=0;return}
    const key=currentHeroSession()
    if(key!==sessionKey || next.card!==scene?.card || next.mark!==scene?.mark) {
      phase=0;age=0;activity=1;last=0;focusedAt=undefined;sessionKey=key
    }
    if(next.card!==scene?.card || next.area!==scene?.area) {
      resize.disconnect();anchors=[];resize.observe(next.card);resize.observe(next.area)
    }
    scene=next
    const focused=next.card.contains(document.activeElement)
    // Promote the next frame immediately, without waiting for the idle interval.
    if (resting && focused) {stop();last=0}
    resting=!focused
    if (themed && focused) focusedAt ??= age
    else focusedAt=undefined
    if(!composerRibbonReady(next)) {
      if(renderer || canvas.isConnected) releaseRenderer()
      return
    }
    const card=next.card.getBoundingClientRect()
    width=innerWidth
    height=innerHeight
    if(width<10 || height<10 || card.width<10 || card.height<10) {releaseRenderer();return}
    box={x:card.left,y:card.top,width:card.width,height:card.height}
    const desk=next.area.getBoundingClientRect()
    const gap=themed && card.bottom > desk.bottom - card.height ? claudeHeroGap(next.card) : undefined
    if(themed) {
      const nextAnchors=gap?.anchors ?? []
      for(const node of anchors) if(!nextAnchors.includes(node)) resize.unobserve(node)
      for(const node of nextAnchors) if(!anchors.includes(node)) resize.observe(node)
      anchors=nextAnchors
    }
    bounds=ribbonViewport(width,height,box,desk,gap)
    const ink=getComputedStyle(next.area).color.match(/[0-9.]+/g)?.slice(0,3).map(Number)
    dark=!!ink && ink.reduce((a,b)=>a+b,0)>420
    if(!bounds || card.bottom<=0 || card.top>=height || card.right<=0 || card.left>=width) {releaseRenderer();return}
    const dpr=Math.min(devicePixelRatio||1,renderBudget().ribbonDpr,Math.sqrt(renderBudget().ribbonPixels/(bounds.width*bounds.height)))
    const bw=Math.max(1,Math.floor(bounds.width*dpr)),bh=Math.max(1,Math.floor(bounds.height*dpr))
    if(canvas.width!==bw || canvas.height!==bh) {canvas.width=bw;canvas.height=bh}
    if(!canvas.isConnected) document.body.append(canvas)
    renderer?.refreshPalette?.()
    if(!placeViewportOverlay(canvas,bounds)) {releaseRenderer();return}
    if(!renderer) {initialize();return}
    const opacity=resting ? String(RIBBON_FLOW.idleOpacity) : '1'
    if(canvas.style.opacity!==opacity) canvas.style.opacity=opacity
    queueDraw()
  }
  function schedule() {if(!disposed && !updateFrame) updateFrame=requestAnimationFrame(update)}
  const observer=new MutationObserver(records=>{
    if(records.every(record => record.target===canvas ||
      (record.attributeName === 'data-phase' && (record.target as Element).classList.contains('lumina-transfer')) ||
      (record.type==='childList' && [...record.addedNodes,...record.removedNodes].every(node=>node===canvas)))) return
    schedule()
  })
  observer.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['data-lumina-assembling','data-lumina-echo','data-lumina-echo-gate','data-phase','data-content-phase','data-conversation-session','data-sidebar-collapsed','data-rightbar-collapsed',...(themed ? ['data-dsh-claude-part'] : [])]})
  observer.observe(document.documentElement,{attributes:true,attributeFilter:['data-lumina-echo-gate']})
  // A palette change may only update a body flag or replace a stylesheet.
  const themeObserver=themed ? new MutationObserver(()=>{if(renderer) schedule()}) : undefined
  themeObserver?.observe(document.body,{attributes:true})
  themeObserver?.observe(document.head,{subtree:true,childList:true,characterData:true})
  const unwatchViewport=watchViewportScale(schedule)
  const onBlur=()=>{blurred=true;stop();last=0}
  const onResume=()=>{
    if(disposed) return
    last=0
    if(document.hidden) {stop();return}
    blurred=false;unavailable=false
    schedule()
  }
  window.addEventListener('blur',onBlur)
  window.addEventListener('focus',onResume)
  window.addEventListener('pageshow',onResume)
  document.addEventListener('visibilitychange',onResume)
  const events=['focusin','focusout','animationend','animationcancel','scroll']
  events.forEach(event=>document.addEventListener(event,schedule,true));window.addEventListener('resize',schedule)
  const unwatch=watchReducedMotion(reduced=>{
    if(reduced) releaseRenderer()
    else schedule()
  })
  schedule()
  return ()=>{
    disposed=true
    releaseRenderer()
    cancelAnimationFrame(updateFrame)
    observer.disconnect()
    themeObserver?.disconnect()
    resize.disconnect()
    unwatchViewport()
    unwatch()
    window.removeEventListener('blur',onBlur)
    window.removeEventListener('focus',onResume)
    window.removeEventListener('pageshow',onResume)
    window.removeEventListener('resize',schedule)
    document.removeEventListener('visibilitychange',onResume)
    events.forEach(event=>document.removeEventListener(event,schedule,true))
  }
}
