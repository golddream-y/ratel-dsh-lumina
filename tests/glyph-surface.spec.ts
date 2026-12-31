/** @vitest-environment jsdom */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { snapshotGlyphs, snapshotSurface } from '../src/client/adapter/glyphs.ts'

const rect = (left: number, top: number, width: number, height: number) => ({
  x: left, y: top, left, top, width, height, right: left + width, bottom: top + height, toJSON() {},
})
afterEach(() => { vi.restoreAllMocks(); document.body.replaceChildren() })

describe('flow draft measurement', () => {
  function draft(text: string, columns = 300) {
    const editor = document.createElement('div')
    editor.textContent = text
    editor.getBoundingClientRect = () => rect(0, 0, columns, 200)
    document.body.append(editor)
    const range = document.createRange()
    const fragments = vi.fn(() => {
      const boxes = []
      let i = range.startOffset
      while (i < range.endOffset) {
        const width = Math.min(columns - i % columns, range.endOffset - i)
        boxes.push(rect(i % columns, Math.floor(i / columns) * 20, width, 20))
        i += width
      }
      return boxes
    })
    Object.assign(range, { getClientRects: fragments, getBoundingClientRect: () => fragments()[0] })
    vi.spyOn(document, 'createRange').mockReturnValue(range)
    return { editor, fragments }
  }

  it('measures a complete line once, counting graphemes before grouping', () => {
    const text = '字'.repeat(239) + '👩‍💻'
    const { editor, fragments } = draft(text)
    expect(snapshotGlyphs(editor, 'runs')?.glyphs.map(g => g.text)).toEqual([text])
    expect(fragments).toHaveBeenCalledOnce()
    expect(snapshotGlyphs(editor)?.glyphs).toHaveLength(240)
    editor.textContent = text + '多'
    expect(snapshotGlyphs(editor, 'runs')).toBeNull()
    editor.textContent = ' '.repeat(4000) + '字'
    expect(snapshotGlyphs(editor, 'runs')).toBeNull()
  })

  it('keeps line positions and separates gaps, styles and clipped text', () => {
    const { editor } = draft('abcdefgh ijk', 5)
    editor.getBoundingClientRect = () => rect(0, 0, 5, 60)
    const bold = document.createElement('b')
    bold.textContent = 'xy'
    editor.append(bold)
    const rows = () => snapshotGlyphs(editor, 'runs')?.glyphs.map(g => [g.text, g.x, g.y])
    expect(rows()).toEqual([['abcde',0,0],['fgh',0,20],['i',4,20],['jk',0,40],['xy',0,0]])
    editor.getBoundingClientRect = () => rect(0, 20, 3, 20)
    expect(rows()).toEqual([['fgh',0,20]])
  })
})

describe('visible flow landing surfaces', () => {
  it('keeps a partially clipped bubble without requiring complete visible glyphs', () => {
    const scroll = document.createElement('div'), bubble = document.createElement('div'), text = document.createElement('span')
    scroll.style.overflowY = 'auto'
    scroll.getBoundingClientRect = () => rect(20, 20, 400, 200)
    bubble.getBoundingClientRect = () => rect(100, 210, 200, 60)
    text.textContent = 'message'.repeat(100)
    bubble.append(text); scroll.append(bubble); document.body.append(scroll)
    const snapshot = snapshotSurface(text, bubble)
    expect(snapshot?.box).toEqual({ left: 100, top: 210, right: 300, bottom: 220 })
    expect(snapshot?.glyphs).toEqual([])
    expect(snapshot?.element).toBe(text)
    bubble.getBoundingClientRect = () => rect(100, 230, 200, 60)
    expect(snapshotSurface(text, bubble)).toBeNull()
  })

  it('does not clip to a display-contents wrapper with no layout box', () => {
    const wrapper = document.createElement('div'), bubble = document.createElement('div')
    wrapper.style.display = 'contents'; wrapper.style.overflow = 'hidden'
    wrapper.getBoundingClientRect = () => rect(0, 0, 0, 0)
    bubble.getBoundingClientRect = () => rect(40, 80, 200, 40)
    wrapper.append(bubble); document.body.append(wrapper)
    expect(snapshotSurface(bubble)?.box).toEqual({ left: 40, top: 80, right: 240, bottom: 120 })
  })
})
