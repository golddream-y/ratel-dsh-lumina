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

function sameBox(a: RibbonBox | undefined | null, b: RibbonBox) {
  return !!a && a.x===b.x && a.y===b.y && a.width===b.width && a.height===b.height
}

/** Claude's new-session dashboard can be visible before its editor gets focus. */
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
  let width=0,height=0,raf=0,updateFrame=0,last=0,stopTimer: ReturnType<typeof setTimeout>|undefined
  let disposed=false,visible=false,phase=0,sessionKey: string|undefined
  let renderer: RibbonRenderer | null=null, initializing=false, unavailable=false
  let generation=0, dark=false, blurred=false, resting=false
  let anchors: Element[]=[]
  const releaseRenderer=()=>{
    generation++;stop();clearTimeout(stopTimer);stopTimer=undefined
    visible=false;last=0;canvas.style.opacity='0'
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
  const draw=(now:number)=>{
    raf=0
    if(disposed || blurred || document.hidden || prefersReducedMotion()) { stop();return }
    {
      const elapsed=last?Math.min(60,now-last):0
      phase+=elapsed/1000;last=now
      if(bounds) renderer?.render(width,height,box,phase,true,bounds,dark)
    }
    // Keep the fully revealed surface. Resume at this same phase on focus.
    if(resting && phase>=RIBBON_FLOW.reveal) {last=0;return}
    if(!disposed && !unavailable && renderer) raf=requestMotionFrame(draw, 'background')
  }
  const resize=new ResizeObserver(()=>schedule())
  const setVisible=(next:boolean,redraw=false)=>{
    if(next&&!renderer) {initialize();return}
    const opacity=next ? (resting ? '0.72' : '1') : '0'
    if(canvas.style.opacity!==opacity) canvas.style.opacity=opacity
    if(visible===next) {
      if(next && !raf && (!resting || phase<RIBBON_FLOW.reveal || redraw)) raf=requestMotionFrame(draw,'background')
      return
    }
    visible=next;clearTimeout(stopTimer);stopTimer=undefined
    if(next) { if(!raf){last=0;raf=requestMotionFrame(draw, 'background')} }
    else stopTimer=setTimeout(()=>{
      if(!visible) releaseRenderer()
    },460)
  }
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
      phase=0;last=0;sessionKey=key
    }
    if(next.card!==scene?.card || next.area!==scene?.area) {
      resize.disconnect();anchors=[];resize.observe(next.card);resize.observe(next.area)
    }
    scene=next
    const focused=next.card.contains(document.activeElement)
    resting=themed && !focused
    if((!themed && !focused) || !composerRibbonReady(next)) {
      if(visible) setVisible(false)
      else if(!stopTimer && (renderer || canvas.isConnected)) releaseRenderer()
      return
    }
    const card=next.card.getBoundingClientRect()
    width=innerWidth
    height=innerHeight
    if(width<10 || height<10 || card.width<10 || card.height<10) {releaseRenderer();return}
    const oldBox=box, oldBounds=bounds, oldDark=dark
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
    const resized=canvas.width!==bw || canvas.height!==bh
    if(resized) {canvas.width=bw;canvas.height=bh}
    if(!canvas.isConnected) document.body.append(canvas)
    const tinted=renderer?.refreshPalette?.()
    if(!placeViewportOverlay(canvas,bounds)) {releaseRenderer();return}
    setVisible(true,resting && (!!tinted || resized || dark!==oldDark || !sameBox(oldBox,box)
      || !sameBox(oldBounds,bounds) || !sameBox(oldBounds?.frame,bounds.frame)))
  }
  function schedule() {if(!disposed && !updateFrame) updateFrame=requestAnimationFrame(update)}
  const observer=new MutationObserver(records=>{
    if(records.every(record => record.target===canvas ||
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
