// Local state only. A phase is a fixture fact, never inferred from a row disappearing.
const $ = selector => document.querySelector(selector)
const all = selector => [...document.querySelectorAll(selector)]
const groups = [
  { name:'report-center', sessions:[
    {id:'export',name:'实现报表导出',time:'刚刚',state:'running',
      prompt:'给报表页加一个导出功能，保留当前筛选条件，支持 CSV 和 Excel。',
      reply:'导出接口沿用报表查询的日期范围和筛选条件。下载时只需指定文件格式。',
      file:'src/services/reports.ts', code:`<em>export async function</em> <b>exportReport</b>(
  filters: <b>ReportFilters</b>,
  format: <span>'csv'</span> | <span>'xlsx'</span>
) {
  <em>return</em> api.download(<span>'/reports/export'</span>, {
    ...filters,
    format
  })
}`,
      tail:'已接入下载按钮。接下来检查空结果、跨月日期和自定义筛选三种情况。'},
    {id:'permission',name:'核对测试环境权限',time:'刚刚',state:'approval',
      prompt:'确认测试环境允许导出哪些列。',reply:'权限表保存在测试目录。只需要读取字段定义，不会改动配置。'},
    {id:'api',name:'确认接口字段',time:'1 分钟',state:'question',
      prompt:'统一下载接口的日期格式。',reply:'报表服务使用 UTC，筛选栏使用本地日期。跨时区导出时需要确定日期边界。'},
    {id:'tests',name:'运行导出回归测试',time:'2 分钟',state:'failed',
      prompt:'运行一遍导出回归测试。',reply:'测试环境未能连接到报表服务，本轮执行已结束。',file:'终端',code:'pnpm test reports/export\n\n<span>12 passed</span> · 1 failed\nConnection refused · /reports/export'},
    {id:'docs',name:'更新使用说明',time:'3 分钟',state:'unread',
      prompt:'更新报表导出文档。',reply:'已在使用说明中补充格式选择、筛选条件和下载权限，并更新空结果的示例。'},
  ]},
  {name:'ratel-dsh-lumina',sessions:[
    {id:'review',name:'评审侧栏交互方案',time:'5 分钟',state:'review',
      prompt:'整理一份侧栏状态的交互方案。',reply:'保留现有的会话顺序和运行光团。先验证待处理请求与异常能否区分，再核对折叠分组、离开与返回。'},
    {id:'glass',name:'调整光绸质感',time:'6 分钟',state:'running',
      prompt:'检查玻璃光绸在不同缩放比例下的表现。',reply:'正在逐档核对输入框圆角、遮罩和银白高光的位置。'},
    {id:'budget',name:'检查动效性能',time:'昨天',
      prompt:'整理一份动效回归清单。',reply:'分别观察一行、三行和八行运行时的表现。窗口隐藏后再切回，确认没有积压动画。'},
  ]},
  {name:'design-system',sessions:[
    {id:'table',name:'优化表格组件',time:'昨天',prompt:'检查固定表头。',reply:'已验证宽表横向滚动和窄屏下的列标题。'},
    {id:'theme',name:'暗色模式适配',time:'2 天',prompt:'检查暗色模式下的可读性。',reply:'待处理请求和异常需要在两种主题下都能识别。'},
  ]},
]
const narrow = matchMedia('(max-width:745px)')
const reduce = matchMedia('(prefers-reduced-motion: reduce)')
const phases = {running:'运行中',approval:'待审批',question:'待回答',review:'计划待审',failed:'执行异常',unread:'未读',idle:'空闲'}
const requests = {
  approval:['访问测试目录','允许读取 ./fixtures/reports/ 下的测试文件吗？','拒绝','本次允许'],
  question:['需要确认','导出时，日期边界应该使用哪个时区？','UTC','本地时区'],
  review:['评审计划','确认本轮方案后，Agent 将继续执行。','退回调整','接受计划'],
}
let current = 'export', client, statusClouds, toastTimer, returnRound = 0
let version = new URLSearchParams(location.search).get('version') === '1.3.1' ? '1.3.1' : '1.4'
const drafts = new Map(), messages = new Map()
const tree = SessionRows.mount($('#tree'), groups, {selected:current,onSelect:selectSession,onFold:updateGroups})
const selected = () => tree.rows.get(current).item

function notify(text) {
  clearTimeout(toastTimer)
  $('#notice').textContent = text
  $('#notice').hidden = false
  toastTimer = setTimeout(() => $('#notice').hidden = true, 2100)
}
function renderChat() {
  const item = selected()
  $('#title').textContent = item.name
  $('#prompt').textContent = item.prompt || ''
  $('#prompt').hidden = !item.prompt
  const response = $('#response')
  response.innerHTML = item.prompt ? '<small>'+icon('terminal')+' 已查看工作区文件</small><p></p>' : ''
  if (item.prompt) response.querySelector('p').textContent = item.reply
  if (item.code) {
    response.insertAdjacentHTML('beforeend', `<div class="code"><header><b>${item.file.endsWith('.ts')?'TS':''}</b>${item.file}<button class="icon end" aria-label="复制代码">${icon('copy')}</button></header><pre>${item.code}</pre></div>`)
    response.querySelector('button').onclick = async event => {
      const button = event.currentTarget
      try {
        await navigator.clipboard.writeText(response.querySelector('pre').textContent)
        button.innerHTML = icon('check')
        setTimeout(() => button.innerHTML = icon('copy'), 1400)
      } catch { notify('无法访问剪贴板，请选中代码复制') }
    }
  }
  if (item.tail) response.insertAdjacentHTML('beforeend', '<p>'+item.tail+'</p>')
  $('#events').replaceChildren()
  for (const text of messages.get(current) || []) {
    const bubble = document.createElement('div')
    bubble.className = 'bubble'
    bubble.textContent = text
    $('#events').append(bubble)
  }
  const draft = $('#draft')
  draft.value = drafts.get(current) || ''
  $('#send').disabled = !draft.value.trim()
  $('.transcript').scrollTop = 0
  renderPhase()
}
function renderPhase() {
  const item = selected(), phase = item.state
  let request = requests[phase]
  if (phase === 'approval' && current === 'docs') request = ['访问文档目录','允许更新 docs/reports/ 下的使用说明吗？','拒绝','本次允许']
  if (phase === 'question' && current === 'glass') request = ['需要确认','小窗口优先保留哪一处高光？','左侧折面','右侧折面']
  $('#phase').value = phase
  $('#advance').textContent = phase === 'running' ? '模拟完成' : '开始运行'
  $('#request').hidden = !request
  $('#request').innerHTML = request ? `<strong>${request[0]}</strong><p>${request[1]}</p><div class="decision"><button>${request[2]}</button><button>${request[3]}</button></div>` : ''
  all('.decision button').forEach((button,index) => button.onclick = () => {
    notify('已模拟「'+button.textContent+'」')
    change(current, !index && phase === 'approval' ? 'idle' : 'running')
  })
  let activity = $('.activity')
  if (!activity) {
    activity = document.createElement('div')
    $('#events').append(activity)
  }
  const activityPhase = item.lastError ? 'failed' : phase
  const [symbol,text] = {
    running:['run','正在执行…'],failed:['close','本轮执行出错'],idle:['done',item.prompt?'本轮结束':'新会话'],
    unread:['done','有未读内容'],
  }[activityPhase] || ['clock',phases[phase]]
  activity.className = 'activity '+activityPhase
  activity.innerHTML = icon(symbol)+text
}
function selectSession(id) {
  current = id
  if (selected().state === 'unread' || selected().state === 'failed') {
    // The demo host acknowledges the unread flag when its chat is opened.
    const failed = selected().state === 'failed'
    change(id, 'idle')
    selected().lastError = failed
  }
  renderChat()
  if(narrow.matches) document.body.classList.add('folded')
}

function change(id, phase, completed = false) {
  const {row,item} = tree.rows.get(id)
  if (item.state === phase) return
  clearEffects(row)
  if (completed && phase === 'idle' && item.state === 'running' && canAnimate(row)) finishRun(row)
  item.lastError = false
  tree.setState(id,phase)
  if (current === id) renderPhase()
  updateGroups()
}
function updateGroups() {
  const enabled = version === '1.4' && $('#awareness').checked
  $('#tree').classList.toggle('aware',enabled)
  syncClouds()
  for (const [name,{header,list,sessions}] of tree.folders) {
    if (list.hidden) clearEffects(list)
    const items = enabled && list.hidden ? sessions.filter(item => !tree.rows.get(item.id).row.hidden) : []
    const waiting = items.some(item => requests[item.state])
    const failed = items.some(item => item.state === 'failed')
    let badge = header.querySelector('.folder-status')
    if (!waiting && !failed) {
      badge?.remove()
      delete header.dataset.summary
      header.removeAttribute('title')
      header.removeAttribute('aria-label')
      continue
    }
    if (!badge) {
      badge = document.createElement('span')
      badge.className = 'folder-status'
      header.append(badge)
    }
    header.dataset.summary = waiting ? 'request' : 'error'
    badge.toggleAttribute('data-also-failed',waiting && failed)
    badge.textContent = waiting ? '待处理' : '有异常'
    header.title = name+' · '+(waiting && failed ? '待处理 · 有异常' : badge.textContent)
    header.setAttribute('aria-label',header.title)
  }
  $('#fold').title = [...tree.folders.values()].some(g => !g.list.hidden) ? '折叠所有工作区' : '展开所有工作区'
  $('#fold').setAttribute('aria-label',$('#fold').title)
}

function selectVersion(next) {
  clearEffects()
  version = next
  if (location.protocol.startsWith('http')) {
    const url = new URL(location.href)
    url.searchParams.set('version',version)
    history.replaceState(null,'',url)
  }
  for(const button of all('[data-version]')) button.setAttribute('aria-pressed',String(button.dataset.version === next))
  $('#awareness').disabled = next === '1.3.1'
  updateGroups()
}
function motionAllowed() {
  return !!client && $('#motion').checked && !reduce.matches && $('#away').hidden
}
function syncClouds() {
  statusClouds?.syncStatusClouds(tree,$('#tree').classList.contains('aware'),$('#quality').value,motionAllowed())
}
function syncMotion() {
  clearEffects()
  // Client reinstallation clears the scheduler, including our shared task.
  statusClouds?.pauseStatusClouds()
  if (motionAllowed()) client.start($('#quality').value)
  else client?.stop()
  syncClouds()
}

// The live client owns the running canvas. All proposed one-shot effects have
// separate, disposable layers so comparison never needs to remount the row.
function clearEffects(parent = $('#tree')) {
  for (const cloud of parent.querySelectorAll('.status-cloud')) {
    for (const animation of cloud.getAnimations()) animation.cancel()
  }
  for (const el of parent.querySelectorAll('[data-transient]')) {
    for (const anim of el.getAnimations()) anim.cancel()
    el.remove()
  }
}
function canAnimate(row) {
  if (version !== '1.4' || reduce.matches || document.hidden || !$('#motion').checked || !$('#away').hidden) return false
  const bounds = $('#tree').getBoundingClientRect(), rect = row.getBoundingClientRect()
  return rect.height > 0 && rect.top >= bounds.top && rect.bottom <= bounds.bottom
}
function play(row, effect, frames, duration, layer = document.createElement('span')) {
  layer.className = effect
  layer.dataset.transient = ''
  layer.setAttribute('aria-hidden','true')
  row.append(layer)
  const animation = layer.animate(frames,{duration, easing:'cubic-bezier(.28,.05,.2,1)'})
  animation.onfinish = animation.oncancel = () => layer.remove()
}
function finishRun(row) {
  const live = row.querySelector('.lumina-session-galaxy')
  if (!live?.width || !row.querySelector('[data-lumina-session-cloud-ready]')) return
  const river = document.createElement('canvas')
  river.width = live.width
  river.height = live.height
  const context = river.getContext('2d')
  if (!context) return
  context.drawImage(live,0,0)
  play(row,'finish-river',[
    {transform:'scaleX(1)',opacity:1},
    {transform:'scaleX(.19)',opacity:.95,offset:.65},
    {transform:'scaleX(.02) translateY(-9px)',opacity:0},
  ],480,river)
  play(row,'finish-flash',[
    {transform:'scale(.82)',opacity:.6},
    {transform:'scale(.7)',opacity:.48,offset:.35},
    {transform:'scale(1.18)',opacity:1,offset:.64},
    {transform:'scale(.35)',opacity:0},
  ],680)
}
function pulseStatus(row,phase) {
  const cloud = row.querySelector('.status-cloud')
  if (!cloud || !canAnimate(row)) return
  if (phase === 'failed') {
    cloud.animate([
      {transform:'scale(1.25)',opacity:.5},
      {transform:'scale(.84)',opacity:1,offset:.58},
      {transform:'scale(1)',opacity:1},
    ],{duration:430,easing:'ease-out'})
    return
  }
  if (!requests[phase]) return
  const gather = phase === 'approval'
  const duration = gather ? 1100 : 1480
  const glow = cloud.cloneNode()
  const context = glow.getContext('2d')
  if (!context) return
  context.drawImage(cloud,0,0)
  play(cloud.parentElement,'request-glow',[
    {transform:gather?'scale(2.1)':'scale(.8)',opacity:0},
    {transform:'scale(1.38)',opacity:.72,offset:.46},
    {transform:gather?'scale(.86)':'scale(1.72)',opacity:0},
  ],duration,glow)
  cloud.animate([
    {transform:gather?'scale(1.15)':'scale(.86)',opacity:.72},
    {transform:gather?'scale(.86)':'scale(1.13)',opacity:1,offset:.48},
    {transform:'scale(1)',opacity:1},
  ],{duration,easing:'ease-in-out'})
}
function highlightFirst(changed) {
  if (!$('#tree').classList.contains('aware') || document.activeElement === $('#draft')
      || document.activeElement === $('#filter') || !getSelection().isCollapsed) return
  for (const [id,{row,item}] of tree.rows) {
    if (!changed.has(id) || !requests[item.state] || id === current || !canAnimate(row)) continue
    pulseStatus(row,item.state)
    break
  }
}
// Alternate between two batches of incoming requests. An unchanged pending
// review is deliberately present in both batches to test deduplication.
function simulateReturn() {
  if (!$('#away').hidden) return
  $('#away').hidden = false
  syncMotion()
  const incoming = returnRound++ % 2 === 0
    ? {permission:'running',api:'running',docs:'approval',glass:'question'}
    : {permission:'approval',api:'question',docs:'unread',glass:'running'}
  setTimeout(() => {
    const changed = new Set()
    for (const [id,phase] of Object.entries(incoming)) {
      if (tree.rows.get(id).item.state === phase) continue
      changed.add(id)
      change(id,phase)
    }
    $('#away').hidden = true
    syncMotion()
    highlightFirst(changed)
  },reduce.matches ? 250 : 900)
}

function filterTree() {
  clearEffects()
  const query = $('#filter').value.trim().toLowerCase()
  for (const [key,{header,list,sessions}] of tree.folders) {
    const found = sessions.filter(item => item.name.toLowerCase().includes(query) || key.includes(query))
    for(const item of sessions) tree.rows.get(item.id).row.hidden = !found.includes(item)
    header.hidden = !found.length
    if (query && found.length && list.hidden) tree.fold(key,false)
  }
  $('#nothing').hidden = [...tree.folders.values()].some(g => !g.header.hidden)
  updateGroups()
}

for(const el of all('[data-icon]')) {
  el.innerHTML=icon(el.dataset.icon)
  if(el.ariaLabel) el.title=el.ariaLabel
}
for(const [key,name] of Object.entries(phases)) $('#phase').add(new Option(name,key))
$('#phase').onchange = event => {
  // The manual selector auditions a single transition, including the one
  // normally suppressed when the host's request card is already visible.
  change(current,event.target.value)
  pulseStatus(tree.rows.get(current).row,event.target.value)
}
for (const button of all('[data-version]')) button.onclick = () => selectVersion(button.dataset.version)
$('#theme').onclick = () => {
  const dark = document.body.classList.toggle('dark')
  $('#theme').innerHTML=icon(dark?'sun':'moon')
}
$('#return').onpointerdown = event => {
  if (document.activeElement.matches('textarea,input')) event.preventDefault()
}
$('#return').onclick = simulateReturn
$('#tree').addEventListener('scroll',() => clearEffects(),{passive:true})
document.addEventListener('visibilitychange',() => { if (document.hidden) clearEffects() })
window.addEventListener('blur',() => clearEffects())
document.addEventListener('click',event => {
  if (narrow.matches && !document.body.classList.contains('folded') &&
      event.target.closest('main') && !event.target.closest('main>header')) {
    event.preventDefault()
    event.stopPropagation()
    $('#hide').click()
  }
},true)
$('#hide').onclick = () => {clearEffects();document.body.classList.add('folded')}
$('#show').onclick = () => document.body.classList.remove('folded')
$('#search-toggle').onclick = () => {
  const field=$('#filter')
  field.hidden=!field.hidden
  if (field.hidden) {field.value='';filterTree()} else field.focus()
}
$('#filter').oninput = filterTree
$('#filter').onkeydown = event => { if(event.key === 'Escape') $('#search-toggle').click() }
$('#fold').onclick = () => {
  const collapse = [...tree.folders.values()].some(g => !g.list.hidden)
  for (const name of tree.folders.keys()) tree.fold(name,collapse)
}
$('#new').onclick = () => {
  const id = 'draft'
  if (!tree.rows.has(id)) {
    const item = {id,name:'新会话',time:'刚刚'}
    groups[0].sessions.unshift(item)
    tree.addRow(groups[0].name,item,true)
  }
  if(!$('#filter').hidden) $('#search-toggle').click()
  tree.fold(groups[0].name,false);tree.select(id);selectSession(id);$('#draft').focus()
}
$('#draft').oninput = event => {
  drafts.set(current,event.target.value)
  $('#send').disabled = !event.target.value.trim()
}
$('#send').onclick = () => {
  const text = $('#draft').value.trim()
  if(!text) return
  if(!messages.has(current)) messages.set(current,[])
  messages.get(current).push(text)
  drafts.delete(current)
  change(current,'running')
  renderChat()
  $('.transcript').scrollTop = $('.transcript').scrollHeight
}
$('#reset').onclick = () => {
  location.href = location.pathname+'?version='+version
}
$('#advance').onclick = () => {
  const completed = selected().state === 'running'
  change(current,completed ? 'idle' : 'running',completed)
}
$('#awareness').onchange = () => {clearEffects();updateGroups()}
$('#motion').onchange = $('#quality').onchange = syncMotion
reduce.addEventListener('change',syncMotion)
document.addEventListener('keydown',event=>{
  if(event.key==='Escape' && narrow.matches && !$('#settings').matches(':popover-open')) $('#hide').click()
})
selectVersion(version)
renderChat()
SessionRows.client().then(api => {client=api;syncMotion()}).catch(error=>{
  console.error(error)
  $('#notice').textContent='生产动效未加载，请使用本地原型服务打开。'
  $('#notice').hidden=false
})
import('./session-status-clouds.js').then(module => {
  statusClouds = module
  updateGroups()
}).catch(error => console.warn('状态材质未加载，保留原生图标',error))
