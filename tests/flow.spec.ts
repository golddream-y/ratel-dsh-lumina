/** @vitest-environment jsdom */
import { describe, expect, it } from 'vitest'
import { flowLight, flowRoute } from '../src/client/effects/transfer/flow-light.ts'
import { flowWindow, createFlowRenderer } from '../src/client/effects/transfer/flow.ts'
import { parseConfig, DEFAULT_CONFIG } from '../src/client/core/config.ts'
import type { TransferStage } from '../src/client/effects/transfer/types.ts'

describe('light flow transfer', () => {
  it('defaults to flow and preserves explicit selections', () => {
    expect(DEFAULT_CONFIG.effects.sendTransition).toBe('flow')
    expect(parseConfig(JSON.stringify({version:1,effects:{sendTransition:'flow'}})).effects.sendTransition).toBe('flow')
    expect(parseConfig(JSON.stringify({version:1,effects:{sendTransition:'liquid'}})).effects.sendTransition).toBe('liquid')
    expect(parseConfig(null).effects.sendTransition).toBe('flow')
    expect(parseConfig(JSON.stringify({version:1,effects:{sendTransition:'off'}})).effects.sendTransition).toBe('off')
  })
  it('draws out the leading edge and consumes the tail independently', () => {
    expect(flowWindow(0)).toEqual({head:0,tail:0})
    expect(flowWindow(160).head).toBeGreaterThan(0)
    expect(flowWindow(160).tail).toBe(0)
    expect(flowWindow(390).tail).toBeGreaterThan(0)
    expect(flowWindow(390).head).toBeGreaterThan(flowWindow(390).tail)
    expect(flowWindow(560)).toEqual({head:1,tail:1})
    const from={x:150,y:300}
    for(const to of [{x:650,y:120},{x:48,y:340},{x:150,y:300}]) {
      const route=flowRoute(from,to)
      expect(route.height(0)).toBeCloseTo(0)
      expect(route.height(1)).toBeCloseTo(0)
      expect(route.transform).not.toMatch(/NaN|Infinity/)
      const [a,b,,,e,f]=route.transform.slice(7,-1).split(' ').map(Number)
      expect(e!+a!*route.length).toBeCloseTo(to.x)
      expect(f!+b!*route.length).toBeCloseTo(to.y)
    }
  })
  it('leaves the root attached through takeoff and pulls most of the tail in by contact', () => {
    expect(flowWindow(210).head).toBeGreaterThan(.55)
    expect(flowWindow(210).tail).toBe(0)
    expect(flowWindow(380).tail).toBeGreaterThan(.65)
    expect(flowWindow(380).tail).toBeLessThan(.85)
    let previous = flowWindow(0)
    for (let t = 5; t <= 600; t += 5) {
      const current = flowWindow(t)
      expect(current.head).toBeGreaterThanOrEqual(previous.head)
      expect(current.tail).toBeGreaterThanOrEqual(previous.tail)
      expect(current.head).toBeGreaterThanOrEqual(current.tail)
      previous = current
    }
  })
  it('keeps the moving glow centred on the path while the endpoints are fixed', () => {
    const ink = document.createElement('div')
    const light = flowLight(ink)
    const origin = { x: 0, y: 0 }, target = { x: 360, y: -280 }
    const route = flowRoute(origin, target)
    function sample(time: number) {
      light.draw(origin, target, .9, .1, time)
      const path = ink.querySelector('path')!.getAttribute('d')!
      const pose = ink.querySelector('[data-flow-part] ellipse')!.getAttribute('transform')!
      const [x, y] = pose.slice(10, pose.indexOf(')')).split(' ').map(Number)
      expect(y).toBeCloseTo(route.height(x! / route.length))
      const core = ink.querySelector('linearGradient[id$="-core"]')!
      const tip = Number(core.getAttribute('x2'))
      expect(tip).toBeGreaterThan(x!)
      expect(tip).toBeLessThanOrEqual(route.length * .9)
      return { path, x: x! }
    }
    const start = sample(130), middle = sample(240), end = sample(350)
    expect(start.path).not.toBe(middle.path)
    expect(middle.path).not.toBe(end.path)
    expect(middle.x).toBeGreaterThan(start.x)
    expect(end.x).toBeGreaterThan(middle.x)
    light.dispose()
  })
  it('approaches the target without hooking back or changing sides abruptly', () => {
    const route = (x:number, y:number) => flowRoute({x:0,y:0}, {x,y})
    expect(route(0,-300).height(.5)).toBeCloseTo(0)
    expect(Math.abs(route(1,-300).height(.5)-route(-1,-300).height(.5))).toBeLessThan(1)
    expect(Math.abs(route(80,0).height(.5))).toBeLessThanOrEqual(4)
    for(const [x,y] of [[1,-300],[32,-20],[-52,-40],[760,-60],[-500,900]] as const){
      const arc=route(x,y)
      expect(Math.abs(arc.height(.5))).toBeLessThanOrEqual(40)
      // The derivative is linear so the two endpoint tangents bound the whole arc.
      for(const u of [0,1]){
        const slope=arc.slope(u)/arc.length
        expect((x-y*slope)*x).toBeGreaterThan(0)
        expect((y+x*slope)*y).toBeGreaterThan(0)
      }
    }
  })
  it('uses one open light path with fading edges and narrows it for short sends', () => {
    const ink = document.createElement('div')
    const light = flowLight(ink)
    const body = ink.querySelector('[data-flow-part]')!
    const paths = [...body.querySelectorAll('path')]
    const glow = body.querySelector('ellipse')!
    const width = (path: SVGPathElement) => Number(path.getAttribute('stroke-width'))
    const opacity = (path: SVGPathElement) => Number(path.getAttribute('stroke-opacity') ?? 1)
    function sample(x: number, y: number, t = 280) {
      const { head, tail } = flowWindow(t)
      light.draw({ x: 0, y: 0 }, {x, y}, head, tail, t)
      const d = paths[0]!.getAttribute('d')
      expect(d).toMatch(/^M[^Z]+C[^Z]+$/i)
      expect(d).not.toMatch(/NaN|Infinity/)
      for (const [i, path] of paths.entries()) {
        expect(path.getAttribute('d')).toBe(d)
        expect(path.getAttribute('fill') ?? 'none').toBe('none')
        if (i > 0) {
          expect(width(path)).toBeLessThan(width(paths[i - 1]!))
          expect(opacity(path)).toBeGreaterThan(opacity(paths[i - 1]!))
        }
      }
      expect(Number(glow.getAttribute('ry'))).toBeLessThan(Number(glow.getAttribute('rx')))
      return width(paths[0]!)
    }
    const max = sample(820, -380)
    expect(sample(30, -18)).toBeLessThan(max)
    expect(sample(0, -320, 430)).toBeLessThan(max)
    sample(820, -380, 125)
    light.draw({x: 1, y: 1}, {x: 1, y: 1}, .8, .1, 250)
    expect(body.getAttribute('opacity')).toBe('0')
    light.dispose()
  })
  it('keeps the landing dark during handoff and updates fixed geometry only on movement', () => {
    const ink = document.createElement('div')
    const light = flowLight(ink)
    const landing = ink.querySelector('svg > ellipse')!
    expect(landing.getAttribute('opacity')).toBe('0')
    const draw = (t: number, x: number) => {
      const { head, tail } = flowWindow(t)
      light.draw({ x: 0, y: 0 }, { x, y: -300 }, head, tail, t)
    }
    draw(160, 400)
    const changes = new MutationObserver(() => {})
    changes.observe(ink, { attributes: true, subtree: true, attributeFilter: ['stroke-width', 'cx', 'cy', 'opacity', 'x1'] })
    draw(200, 400)
    expect(changes.takeRecords()).toHaveLength(0)
    draw(220, 375)
    expect(landing.getAttribute('cx')).toBe('375')
    expect(ink.querySelector('[data-flow-part]')!.getAttribute('transform')).toBe(flowRoute({ x: 0, y: 0 }, { x: 375, y: -300 }).transform)
    changes.disconnect()
    light.dispose()
  })
  it('keeps text coherent, finishes and removes every owned graphic', () => {
    const root=document.createElement('div'),ink=document.createElement('div'),sourceLayer=document.createElement('div'),targetLayer=document.createElement('div')
    const glyphs=[0,1,2].map(i=>({text:'字',x:20+i*15,y:300,width:15,height:20,font:'16px sans-serif',color:'black',letterSpacing:'normal'}))
    const sourceNodes=glyphs.map(()=>document.createElement('span')),targetNodes=glyphs.map(()=>document.createElement('span'))
    const element=document.createElement('div'),source={element,text:'字字字',glyphs,box:{left:20,top:300,right:65,bottom:320}}
    const stage:TransferStage={root,ink,sourceLayer,targetLayer,sourceNodes,targetNodes,source,target:source,copyGlyphs:glyphs,hub:{x:42,y:310},edge:{x:55,y:280},arrival:{x:500,y:100},origin:{x:0,y:0},pad:64,duration:600,intensity:'normal',mask(){}}
    let progress = -1
    stage.revealTarget = value => { progress = value }
    const renderer=createFlowRenderer();renderer.enter?.(stage)
    renderer.render(0,stage);const positions=sourceNodes.map(n=>n.style.transform)
    renderer.render(1150*280/600,stage)
    expect(sourceNodes.map(n=>n.style.transform)).toEqual(positions)
    expect(sourceLayer.style.filter).toBe('')
    expect(ink.querySelectorAll('[data-flow-part="light"]')).toHaveLength(1)
    expect(ink.querySelectorAll('mask,filter')).toHaveLength(0)
    expect(ink.querySelectorAll('path').length).toBeGreaterThan(2)
    expect(ink.querySelector('svg')?.getAttribute('fill')).toBe('none')
    expect([...ink.querySelectorAll('path')].every(p=>!/(NaN|Infinity)/.test(p.getAttribute('d')??''))).toBe(true)
    expect(targetLayer.style.opacity).toBe('0')
    expect(progress).toBe(0)
    const before=ink.querySelector('path')?.getAttribute('d')
    renderer.render(1150*415/600, stage)
    expect(ink.querySelector('path')?.getAttribute('d')).not.toBe(before)
    expect(progress).toBeGreaterThan(0)
    expect(progress).toBeLessThan(1)
    expect(renderer.render(1150,stage)).toBe(true)
    expect(progress).toBe(1)
    expect(targetLayer.style.opacity).toBe('0')
    renderer.dispose?.(stage);expect(ink.childElementCount).toBe(0)
  })
})
