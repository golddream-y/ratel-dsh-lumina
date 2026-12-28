type Mount = (slot: HTMLElement) => () => void
type ThemeWindow = Window & {
  __DSH_CLAUDE_STYLE_CONTROLS__?: {
    apiVersion: number
    register(point: 'wait.loader', render: Mount): () => void
  }
}

const row = '[data-chat-running="true"]'
const nativeIcon = row + ' > span > span[aria-hidden="true"]:has(> span + svg[viewBox="0 0 16 16"]):has(+ span)'

/** Never inspect the waiting text or the timer. A changed host contract keeps its own icon. */
export function observeWaitingIcons(themed: boolean, mount: Mount): () => void {
  if (themed) {
    const api = (window as ThemeWindow).__DSH_CLAUDE_STYLE_CONTROLS__
    if (api?.apiVersion === 1) {
      try {
        return api.register('wait.loader', mount)
      } catch {
        // The theme permits only one owner. Leave an existing consumer in place.
      }
    }
    return () => {}
  }

  const active = new Map<HTMLElement, () => void>()
  function scan(root: Element) {
    for (const icon of root.querySelectorAll<HTMLElement>(nativeIcon)) {
      if (!active.has(icon)) active.set(icon, mount(icon))
    }
  }
  const observer = new MutationObserver(records => {
    const roots = new Set<Element>()
    for (const record of records) {
      if (record.target instanceof Element) {
        const parent = record.target.closest(row)
        if (parent) roots.add(parent)
      }
      for (const node of record.addedNodes) {
        if (node instanceof HTMLElement && (node.matches(row) || (node.childElementCount && node.querySelector(row)))) roots.add(node)
      }
    }
    for (const [icon, release] of active) {
      if (!icon.isConnected || !icon.matches(nativeIcon)) {
        release()
        active.delete(icon)
      }
    }
    for (const root of roots) if (root.isConnected) scan(root)
  })
  scan(document.body)
  observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-chat-running'] })
  return () => {
    observer.disconnect()
    for (const release of active.values()) release()
    active.clear()
  }
}
