import { describe,it,expect } from 'vitest'
import { ribbonViewport } from '../src/client/effects/composer-ribbon-bounds.ts'
describe('ribbon compositor footprint',()=>{
  it('fits above a docked composer between the theme dashboard and workspace row',()=>{
    const card={x:511,y:810,width:688,height:74}
    const desk={x:280,y:0,width:1160,height:900}
    const view=ribbonViewport(1440,900,card,desk,{top:530,bottom:772})!
    expect(view.frame.width/view.frame.height).toBeCloseTo(3.28)
    expect(view.x).toBeGreaterThanOrEqual(desk.x)
    expect(view.x+view.width).toBeLessThanOrEqual(desk.x+desk.width)
    expect(view.y).toBeGreaterThan(530)
    expect(view.y+view.height).toBeLessThan(772)
    expect(ribbonViewport(1440,900,card,desk,{top:780,bottom:772})).toBeNull()
  })
  it('leaves the native titlebar outside the canvas and bounds the buffer to the ribbon',()=>{
    const bounds=ribbonViewport(1440,1000,{x:508,y:576,width:652,height:136})!
    expect(bounds.y).toBeGreaterThanOrEqual(64)
    expect(bounds.x).toBeGreaterThanOrEqual(0)
    expect(bounds.x+bounds.width).toBeLessThanOrEqual(1440)
    expect(bounds.y+bounds.height).toBeLessThanOrEqual(1000)
    expect(bounds.height).toBeLessThan(650)
  })
  it('clips an unusually high composer instead of covering window controls',()=>{
    const bounds=ribbonViewport(800,400,{x:20,y:0,width:760,height:100})!
    expect(bounds.y).toBe(64)
    expect(bounds.height).toBeGreaterThan(0)
  })
  it('does not mount a surface when there is no drawable space below the titlebar',()=>{
    expect(ribbonViewport(800,50,{x:20,y:0,width:760,height:40})).toBeNull()
  })
})

it('centres the V57 frame on the composer bottom before clipping it to the screen',()=>{
  const card={x:260,y:470,width:680,height:120}
  const desk={x:0,y:0,width:1200,height:640}
  const view=ribbonViewport(1200,640,card,desk)!
  expect(view.frame.width/view.frame.height).toBeCloseTo(3.28)
  expect(view.frame.x+view.frame.width/2).toBe(card.x+card.width/2)
  expect(view.frame.y+view.frame.height/2).toBeCloseTo(card.y+card.height)
  expect(view.y+view.height).toBe(640)
  expect(view.height).toBeLessThan(view.frame.height)
})
