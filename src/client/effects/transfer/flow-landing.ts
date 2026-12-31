/** Geometry and reversible visual reveal of an already-associated host message. */
import type { Point } from './types.ts'
import { paintedAncestor } from './shared.ts'
export const FLOW_REVEAL='data-lumina-flow-reveal'
const PROGRESS='--lumina-flow-progress'

/** Enter the near boundary, keeping the ribbon out of the text's centre. */
export function flowLandingPoint(element:HTMLElement,from:Point,visible?:{left:number;top:number;right:number;bottom:number}):Point {
  // snapshotSurface already intersected the painted bubble with all clipping ancestors.
  const rect=visible ?? paintedAncestor(element).getBoundingClientRect()
  const cx=(rect.left+rect.right)/2,cy=(rect.top+rect.bottom)/2
  const inset=Math.min(18,(rect.right-rect.left)*.15)
  const height=rect.bottom-rect.top
  const x=Math.max(rect.left+inset,Math.min(rect.right-inset,from.x))
  if(from.y>rect.bottom)return{x,y:rect.bottom-1}
  if(from.y<rect.top)return{x,y:rect.top+1}
  return{x:from.x<cx?rect.left+1:rect.right-1,y:Math.max(rect.top+Math.min(12,height/2),Math.min(rect.bottom-Math.min(12,height/2),from.y||cy))}
}

export function flowMessageReveal(id:string) {
  const owned=new Map<HTMLElement,{attribute:string|null;value:string;priority:string}>()
  return {
    update(node:HTMLElement,progress:number) {
      const attribute = node.getAttribute(FLOW_REVEAL)
      if (!owned.has(node)) {
        // Our own progress on a cloned message is temporary, too.
        owned.set(node, attribute === id
          ? { attribute: null, value: '', priority: '' }
          : { attribute, value: node.style.getPropertyValue(PROGRESS), priority: node.style.getPropertyPriority(PROGRESS) })
      }
      if (attribute !== id) node.setAttribute(FLOW_REVEAL, id)
      const value=String(Math.max(0,Math.min(1,progress)))
      if(node.style.getPropertyValue(PROGRESS)!==value)node.style.setProperty(PROGRESS,value)
    },
    dispose() {
      for(const [node,previous] of owned)if(node.getAttribute(FLOW_REVEAL)===id){
        if(previous.attribute===null)node.removeAttribute(FLOW_REVEAL);else node.setAttribute(FLOW_REVEAL,previous.attribute)
        if(previous.value)node.style.setProperty(PROGRESS,previous.value,previous.priority);else node.style.removeProperty(PROGRESS)
      }
      owned.clear()
    },
  }
}
