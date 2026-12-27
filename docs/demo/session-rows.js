// A local DSH tree fixture shared by both reviews. Only the host and its data
// are simulated. Motion is installed directly from the Lumina client sources.
window.SessionRows = (() => {
  const states = {
    idle: ['idle', '空闲'], running: ['ongoing', '运行中'],
    approval: ['warning', '等待审批', '待审批'], question: ['warning', '等待回答', '待回答'],
    review: ['warning', '等待评审计划', '计划待审'],
    failed: ['error', '运行出错'], unread: ['done', '未读'],
  }
  const folder = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"><path d="M2 18V6a2 2 0 0 1 2-2h5l2 2h8a2 2 0 0 1 2 2v2"/><path class="folder-open" d="m2 18 2-7q.3-1 1.5-1H21q1.6 0 1.2 1.6L20 19q-.3 1-1.5 1H3.6Q1.6 20 2 18Z"/><path class="folder-closed" d="M21 10v8a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2"/></svg>'
  const node = (tag, className, label = '') => {
    const el = document.createElement(tag)
    el.className = className
    el.textContent = label
    return el
  }

  function mount(tree, groups, { selected, onSelect, onFold } = {}) {
    const rows = new Map(), folders = new Map()
    tree.classList.add('session-tree')
    tree.setAttribute('role', 'tree')
    tree.setAttribute('aria-label', '工作区会话')
    function setState(id, state) {
      const { row, item } = rows.get(id)
      if (row.dataset.phase === state) return
      const [dot, label, short] = states[state]
      item.state = state
      row.dataset.phase = state
      row.title = item.name + ' · ' + label
      row.setAttribute('aria-label', item.name + '，' + label)
      const icon = node('span', 'session-mark')
      icon.dataset.state = dot
      row.querySelector('.session-slot').replaceChildren(icon)
      row.querySelector('.session-time').textContent = short || item.time
    }
    function select(id) {
      const entry = rows.get(id)
      if (!entry) return
      for (const [key, {row}] of rows) row.setAttribute('aria-selected', String(key === id))
      for (const [name, {header}] of folders) header.classList.toggle('active', name === entry.group)
    }
    function fold(name, closed) {
      const {header, list} = folders.get(name)
      header.setAttribute('aria-expanded', String(!closed))
      list.hidden = closed
      onFold?.(name, closed)
    }
    function addRow(group, item, first = false) {
      const {list} = folders.get(group)
      const row = node('button', 'session-item')
      row.type = 'button'
      row.dataset.rowKey = 'session:' + item.id
      row.setAttribute('role', 'treeitem')
      row.setAttribute('aria-level', '2')
      const slot = node('span', 'session-slot')
      slot.setAttribute('aria-hidden', 'true')
      row.append(slot, node('span','session-name',item.name), node('span','session-time'))
      rows.set(item.id, {row, item, group})
      setState(item.id, item.state || 'idle')
      if (onSelect) row.addEventListener('click', () => { select(item.id); onSelect(item.id) })
      else row.disabled = true
      if (first) list.prepend(row)
      else list.append(row)
    }
    for (const {name, sessions} of groups) {
      const header = node('button', 'session-folder')
      header.type = 'button'
      header.dataset.rowKey = 'workspace:' + name
      header.setAttribute('role', 'treeitem')
      header.setAttribute('aria-level', '1')
      header.setAttribute('aria-expanded', 'true')
      const icon = node('span', 'session-slot')
      icon.setAttribute('aria-hidden', 'true')
      icon.innerHTML = folder
      header.append(icon, node('span', 'session-name', name))
      const list = node('div', 'session-list')
      list.setAttribute('role', 'group')
      list.setAttribute('aria-label', name)
      header.addEventListener('click', () => fold(name, !list.hidden))
      folders.set(name, {header, list, sessions})
      tree.append(header, list)
      for (const item of sessions) addRow(name, item)
    }
    tree.addEventListener('keydown', event => {
      const row = event.target.closest('[role=treeitem]')
      if (!row) return
      const visible = [...tree.querySelectorAll('button:not(:disabled)')].filter(el => !el.closest('[hidden]'))
      const current = visible.indexOf(row)
      let target
      switch (event.key) {
        case 'Home': target = visible[0]; break
        case 'End': target = visible.at(-1); break
        case 'ArrowUp': target = visible[current-1]; break
        case 'ArrowDown': target = visible[current+1]; break
        case 'ArrowLeft':
          if (row.ariaExpanded === 'true') row.click()
          else if (row.ariaLevel === '2') target = row.parentElement.previousElementSibling
          break
        case 'ArrowRight':
          if (row.ariaExpanded === 'false') row.click()
          else if (row.ariaExpanded === 'true') target = row.nextElementSibling.querySelector('button:not([hidden]):not(:disabled)')
          break
        default: return
      }
      event.preventDefault()
      target?.focus()
    })
    select(selected)
    return {rows, folders, setState, select, fold, addRow}
  }

  async function client() {
    const [activity, selection, clock, quality] = await Promise.all([
      import('/__lumina/source/effects/session.js'),
      import('/__lumina/source/effects/session-selection.js'),
      import('/__lumina/source/core/frame-scheduler.js'),
      import('/__lumina/source/core/performance.js'),
    ])
    let teardown
    function start(profile = 'balanced') {
      stop()
      document.documentElement.dataset.lumina = 'on'
      quality.setRenderBudget(profile)
      const disposeActivity = activity.installSessionActivity()
      const disposeSelection = selection.installSessionSelection('normal')
      teardown = () => { disposeSelection(); disposeActivity(); clock.disposeFrameScheduler() }
    }
    function stop() {
      teardown?.()
      teardown = undefined
      delete document.documentElement.dataset.lumina
    }
    return {start, stop}
  }
  return {mount, client, states}
})()
