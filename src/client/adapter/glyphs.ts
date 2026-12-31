/** Short-lived, visible user glyph geometry; never retained or logged. */
import { isGlyphDecoration } from './targets.ts'
export interface Glyph {
  text: string
  x: number
  y: number
  width: number
  height: number
  font: string
  color: string
  letterSpacing: string
}
export interface GlyphSnapshot {
  element: HTMLElement
  text: string
  glyphs: Glyph[]
  box: { left: number; top: number; right: number; bottom: number }
}

export type SourceLayout = 'glyphs' | 'runs'

export function snapshotGlyphs(element: HTMLElement, layout: SourceLayout = 'glyphs'): GlyphSnapshot | null {
  try { return captureGlyphs(element, layout) } catch { return null }
}

/** A flow landing needs a visible surface, not copies of each target glyph. */
export function snapshotSurface(element: HTMLElement, surface = element): GlyphSnapshot | null {
  try {
    const box = visibleBox(surface)
    return box ? { element, text: element.innerText ?? element.textContent ?? '', glyphs: [], box } : null
  } catch { return null }
}

function visibleBox(element: HTMLElement): GlyphSnapshot['box'] | null {
  const bounds = element.getBoundingClientRect()
  let left = Math.max(0, bounds.left), top = Math.max(0, bounds.top)
  let right = Math.min(innerWidth, bounds.right), bottom = Math.min(innerHeight, bounds.bottom)
  for (let parent = element.parentElement; parent; parent = parent.parentElement) {
    const style = getComputedStyle(parent)
    if (style.display === 'contents') continue
    const clipX = /hidden|clip|auto|scroll/.test(style.overflowX)
    const clipY = /hidden|clip|auto|scroll/.test(style.overflowY)
    if (!clipX && !clipY) continue
    const rect = parent.getBoundingClientRect()
    if (clipX) { left = Math.max(left, rect.left); right = Math.min(right, rect.right) }
    if (clipY) { top = Math.max(top, rect.top); bottom = Math.min(bottom, rect.bottom) }
  }
  if (right <= left || bottom <= top) return null
  return { left, top, right, bottom }
}

let segmenter: Intl.Segmenter | undefined

function captureGlyphs(element: HTMLElement, layout: SourceLayout): GlyphSnapshot | null {
  const box = visibleBox(element)
  if (!box) return null
  const { left, top, right, bottom } = box
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT)
  const glyphs: Glyph[] = []
  const range = document.createRange()
  // Segmenter preserves combining marks and emoji sequences as one visual unit.
  segmenter ??= new Intl.Segmenter(undefined, { granularity: 'grapheme' })
  let node: Node | null
  let scanned = 0, visible = 0
  while ((node = walker.nextNode())) {
    const parent = node.parentElement
    if (!parent || isGlyphDecoration(parent)) continue
    const { font, color, letterSpacing } = getComputedStyle(parent)
    const text = node.textContent ?? ''
    const offsets: number[] = []
    let run: Glyph | undefined
    // Measure whole runs first. Only split at grapheme boundaries when a
    // range crosses a line, a bidi fragment or the edge of the visible area.
    const measure = (lo: number, hi: number): boolean => {
      const start = offsets[lo]!, end = offsets[hi]!
      range.setStart(node!, start)
      range.setEnd(node!, end)
      const fragments = hi - lo > 1 ? range.getClientRects() : null
      const rect = fragments ? fragments[0] : range.getBoundingClientRect()
      const clipped = rect && (rect.left < left - 1 || rect.right > right + 1 || rect.top < top - 1 || rect.bottom > bottom + 1)
      const partial = clipped && rect.right > left && rect.left < right && rect.bottom > top && rect.top < bottom
      if (fragments && (fragments.length > 1 || partial)) {
        const mid = (lo + hi) >> 1
        return measure(lo, mid) && measure(mid, hi)
      }
      if (!rect || rect.width <= 0 || rect.height <= 0 || clipped) {
        run = undefined
        return true
      }
      visible += hi - lo
      if (visible > 240) return false
      const segment = text.slice(start, end)
      if (layout === 'runs' && run && rect.top === run.y && rect.height === run.height
        && Math.abs(rect.left - run.x - run.width) < .1) {
        run.text += segment
        run.width = rect.right - run.x
      } else {
        run = { text: segment, x: rect.left, y: rect.top, width: rect.width, height: rect.height, font, color, letterSpacing }
        glyphs.push(run)
      }
      return true
    }
    for (const { segment, index } of segmenter.segment(text)) {
      if (++scanned > 4000) return null
      if (!segment.trim()) {
        if (offsets.length && !measure(0, offsets.length - 1)) return null
        offsets.length = 0
        run = undefined
        continue
      }
      if (!offsets.length) offsets.push(index)
      offsets.push(index + segment.length)
      if (layout === 'glyphs' || offsets.length > 240) {
        if (!measure(0, offsets.length - 1)) return null
        offsets.length = 0
      }
    }
    if (offsets.length && !measure(0, offsets.length - 1)) return null
  }
  if (!glyphs.length) return null
  return { element, text: element.innerText ?? element.textContent ?? '', glyphs, box }
}
