// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { installComposerRibbon } from '../src/client/effects/composer-ribbon.ts'

const fixture = vi.hoisted(() => ({ scene: null as any, create: vi.fn(), pending: new Map<number, FrameRequestCallback>(), serial: 0 }))
vi.mock('../src/client/effects/composer-ribbon-renderer.ts', () => ({ createRibbonRenderer: fixture.create }))
vi.mock('../src/client/adapter/targets.ts', () => ({ composerRibbonScene: () => fixture.scene, composerRibbonReady: () => true, currentHeroSession: () => 'one' }))
vi.mock('../src/client/core/frame-scheduler.ts', () => ({
  requestMotionFrame: (fn: FrameRequestCallback) => { const id = ++fixture.serial; fixture.pending.set(id, fn); return id },
  cancelMotionFrame: (id: number) => fixture.pending.delete(id),
}))
vi.mock('../src/client/core/viewport.ts', () => ({ placeViewportOverlay: () => true, watchViewportScale: () => () => {} }))
let frames: Map<number, FrameRequestCallback>, hidden: boolean, dispose = () => {}
const settle = async () => { for (let i=0; i<8; i++) { await Promise.resolve(); const batch=[...frames.values()];frames.clear();batch.forEach(fn=>fn(0)) } }
const renderer = () => ({ render: vi.fn(), dispose: vi.fn() })
beforeEach(() => {
  frames=new Map();hidden=false;fixture.serial=0;fixture.pending.clear();fixture.create.mockReset()
  Object.defineProperty(document,'hidden',{configurable:true,get:()=>hidden})
  vi.stubGlobal('requestAnimationFrame',(fn:FrameRequestCallback)=>{const id=++fixture.serial;frames.set(id,fn);return id})
  vi.stubGlobal('cancelAnimationFrame',(id:number)=>frames.delete(id))
  vi.stubGlobal('ResizeObserver',class {observe(){} disconnect(){}})
  vi.stubGlobal('matchMedia',()=>({matches:false,addEventListener(){},removeEventListener(){}}))
  document.body.innerHTML='<div id="area"><div id="card"><input></div><div id="mark"></div></div>'
  fixture.scene={area:document.querySelector('#area'),card:document.querySelector('#card'),mark:document.querySelector('#mark')}
  fixture.scene.card.getBoundingClientRect=()=>({x:300,y:300,left:300,top:300,width:500,height:150,right:800,bottom:450})
  document.querySelector('input')!.focus()
})
afterEach(()=>{dispose();dispose=()=>{};vi.restoreAllMocks();vi.unstubAllGlobals();document.body.innerHTML='';Object.defineProperty(document,'hidden',{configurable:true,value:false})})

it.each([true, false])('drifts before focus, accelerates and eases back without a restart (themed %s)', async themed => {
  const gpu = renderer()
  const input = document.querySelector('input')!
  input.blur()
  fixture.create.mockResolvedValue(gpu)
  dispose = installComposerRibbon(themed)
  await settle()
  const canvas = document.querySelector<HTMLCanvasElement>('.lumina-composer-ribbon')!
  const idle = themed ? '0.5' : '0.36'
  expect(canvas.style.opacity).toBe(idle)
  expect(document.activeElement).not.toBe(input)
  let now = 0
  const tick = (ms = 50) => {
    now += ms
    const batch = [...fixture.pending.values()]
    expect(batch).toHaveLength(1)
    fixture.pending.clear()
    batch[0]!(now)
    return gpu.render.mock.lastCall![3] as number
  }
  const sweep = () => gpu.render.mock.lastCall![7]
  for (let i = 0; i < 54; i++) tick()
  const start = tick(125)
  const slow = tick(125)
  expect(slow-start).toBeCloseTo(.14*.125, 5)
  expect(sweep()).toBeUndefined()

  input.focus()
  await settle()
  expect(canvas.style.opacity).toBe('1')
  expect(tick()).toBe(slow)
  expect(sweep()).toBe(themed ? 0 : undefined)
  const accelerating = tick()
  expect(accelerating-slow).toBeGreaterThan(.14*.05)
  expect(accelerating-slow).toBeLessThan(.05)
  const progress = sweep()
  window.dispatchEvent(new Event('resize'))
  await settle()
  tick()
  if (themed) expect(sweep()).toBeGreaterThan(progress)
  for (let i = 0; i < 20; i++) tick()
  const full = tick()
  expect(tick()-full).toBeCloseTo(.05, 5)
  expect(sweep()).toBe(themed ? 1 : undefined)

  window.dispatchEvent(new Event('blur'))
  expect(fixture.pending.size).toBe(0)
  window.dispatchEvent(new Event('focus'))
  await settle()
  expect(tick(5000)).toBeCloseTo(full+.05, 5)
  expect(sweep()).toBe(themed ? 1 : undefined)
  input.blur()
  await settle()
  expect(canvas.style.opacity).toBe(idle)
  for (let i = 0; i < 16; i++) tick()
  const resting = tick(125)
  expect(tick(125)-resting).toBeCloseTo(.14*.125, 5)
  input.focus()
  await settle()
  tick()
  expect(sweep()).toBe(themed ? 0 : undefined)
  tick()
  input.blur()
  await settle()
  tick()
  expect(sweep()).toBeUndefined()
  expect(fixture.create).toHaveBeenCalledTimes(1)
  fixture.scene = null
  window.dispatchEvent(new Event('resize'))
  await settle()
  expect(gpu.dispose).toHaveBeenCalledTimes(1)
  expect(canvas.isConnected).toBe(false)
  expect(fixture.pending.size).toBe(0)
})

it('switches the material with the appearance and does not read its palette from the draw loop', async () => {
  const silk = { ...renderer(), refreshPalette: vi.fn() }
  fixture.create.mockResolvedValueOnce(silk).mockResolvedValueOnce(renderer())
  dispose = installComposerRibbon(true)
  await settle()
  expect(fixture.create).toHaveBeenCalledWith(expect.any(HTMLCanvasElement), expect.any(Function), true)
  expect(silk.refreshPalette).toHaveBeenCalled()
  silk.refreshPalette.mockClear()
  for (const now of [100, 133, 166]) {
    const tick = [...fixture.pending.values()]
    fixture.pending.clear()
    tick.forEach(fn => fn(now))
  }
  expect(silk.render).toHaveBeenCalledTimes(3)
  expect(silk.refreshPalette).not.toHaveBeenCalled()
  document.body.dataset.dshClaudePalette = 'paper'
  await settle()
  expect(silk.refreshPalette).toHaveBeenCalledTimes(1)
  dispose()
  delete document.body.dataset.dshClaudePalette
  dispose = installComposerRibbon()
  await settle()
  expect(silk.dispose).toHaveBeenCalledTimes(1)
  expect(fixture.pending.size).toBe(1)
  expect(fixture.create).toHaveBeenLastCalledWith(expect.any(HTMLCanvasElement), expect.any(Function), false)
})

it('pauses and resumes a focused ribbon without replacing its healthy GPU device',async()=>{
  const gpu=renderer();fixture.create.mockResolvedValue(gpu);dispose=installComposerRibbon();await settle()
  expect(fixture.pending.size).toBe(1)
  hidden=true;document.dispatchEvent(new Event('visibilitychange'));await settle()
  expect(fixture.pending.size).toBe(0)
  expect(gpu.dispose).not.toHaveBeenCalled()
  hidden=false;document.dispatchEvent(new Event('visibilitychange'));await settle()
  expect(fixture.pending.size).toBe(1);expect(fixture.create).toHaveBeenCalledTimes(1)
})
it('retries a failed renderer once on returning focus, and does not queue empty drawing',async()=>{
  const first=renderer(),second=renderer();let fail=()=>{}
  fixture.create.mockImplementationOnce((_canvas,failed)=>{fail=failed;return Promise.resolve(first)}).mockResolvedValue(second)
  dispose=installComposerRibbon();await settle()
  first.render.mockImplementationOnce(()=>fail())
  const tick=[...fixture.pending.values()];fixture.pending.clear();tick.forEach(fn=>fn(100))
  expect(fixture.pending.size).toBe(0)
  window.dispatchEvent(new Event('focus'));await settle()
  expect(fixture.create).toHaveBeenCalledTimes(2);expect(fixture.pending.size).toBe(1)
  expect(document.querySelector<HTMLCanvasElement>('.lumina-composer-ribbon')?.style.opacity).toBe('1')
})
it('disposes an async renderer that belongs to a scene already removed',async()=>{
  const stale=renderer(),fresh=renderer();let finish!:(value:ReturnType<typeof renderer>)=>void
  fixture.create.mockImplementationOnce(()=>new Promise(resolve=>finish=resolve)).mockResolvedValue(fresh)
  dispose=installComposerRibbon();await settle()
  const original=fixture.scene;fixture.scene=null;window.dispatchEvent(new Event('resize'));await settle()
  fixture.scene=original;window.dispatchEvent(new Event('resize'));await settle()
  // Never let two async pipelines configure the same canvas concurrently.
  expect(fixture.create).toHaveBeenCalledTimes(1)
  finish(stale);await settle();expect(stale.dispose).toHaveBeenCalledTimes(1)
  expect(fixture.create).toHaveBeenCalledTimes(2);expect(fixture.pending.size).toBe(1)
})
it('never resurrects a renderer or drawing task after uninstall',async()=>{
  let finish!:(value:ReturnType<typeof renderer>)=>void
  fixture.create.mockImplementation(()=>new Promise(resolve=>finish=resolve))
  dispose=installComposerRibbon();await settle();dispose();dispose=()=>{}
  const gpu=renderer();finish(gpu);await settle()
  window.dispatchEvent(new Event('focus'));await settle()
  expect(gpu.dispose).toHaveBeenCalledTimes(1);expect(fixture.pending.size).toBe(0)
  expect(document.querySelector('.lumina-composer-ribbon')).toBeNull()
})

it('pauses on window blur, resumes once, and releases the device when the hero exits', async () => {
  const gpu=renderer()
  fixture.create.mockResolvedValue(gpu)
  dispose=installComposerRibbon()
  await settle()
  window.dispatchEvent(new Event('blur'))
  window.dispatchEvent(new Event('resize'))
  await settle()
  expect(fixture.pending.size).toBe(0)
  window.dispatchEvent(new Event('focus'))
  await settle()
  expect(fixture.pending.size).toBe(1)
  expect(fixture.create).toHaveBeenCalledTimes(1)
  fixture.scene=null
  window.dispatchEvent(new Event('resize'))
  await settle()
  expect(gpu.dispose).toHaveBeenCalledTimes(1)
  expect(fixture.pending.size).toBe(0)
  expect(document.querySelector('.lumina-composer-ribbon')).toBeNull()
})
