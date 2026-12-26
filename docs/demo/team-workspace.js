// Local review only. The fixture never reads or writes a DSH session.
const $ = selector => document.querySelector(selector)
const $$ = selector => [...document.querySelectorAll(selector)]
const paths = {
  panel:'M4 4h16q1 0 1 2v12q0 2-2 2H5q-2 0-2-2V6q0-2 1-2ZM9 4v16',
  panelRight:'M5 4h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V6q0-2 2-2ZM15 4v16',
  new:'M21 11a9 9 0 0 1-9 9 9 9 0 0 1-4-.8L3 21l1.3-5A9 9 0 1 1 21 11ZM12 8v7m-3.5-3.5h7',
  puzzle:'M9 5a3 3 0 1 1 6 0v2h2a3 3 0 1 1 0 6h-2v3a3 3 0 1 1-6 0v-3H7a3 3 0 1 1 0-6h2Z',
  clock:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l4 2',
  grid:'M4 4h6v6H4zM4 14h6v6H4zM14 14h6v6h-6zM14 7h6m-3-3v6',
  search:'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0m-2 5 6 6',
  tune:'M3 7h10m5 0h3M3 17h3m5 0h10M18 7a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0M11 17a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0',
  folder:'M2 18V6q0-2 2-2h5l2 2h8q2 0 2 2v2M2 18l2-7q.3-1 1.5-1H21q1 0 .8 1l-2 7q-.3 1-1.5 1H3q-1 0-1-1Z',
  folderAdd:'M21 14v4q0 2-2 2H5q-2 0-2-2V6q0-2 2-2h4l3 3h2m5-4v8m-4-4h8',
  team:'M13 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM2 20a7 6 0 0 1 14 0M16 4.2a4 4 0 0 1 0 7.6M17.5 14.5A6 6 0 0 1 22 20',
  settings:'M10 2h4l.7 2.2 2 .9L19 4.6l2.1 3.5-1.6 1.8v4.2l1.6 1.8-2.1 3.5-2.3-.5-2 .9L14 22h-4l-.7-2.2-2-.9-2.3.5-2.1-3.5 1.6-1.8V9.9L2.9 8.1 5 4.6l2.3.5 2-.9zM15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0',
  right:'M9 6l6 6-6 6',left:'M15 6l-6 6 6 6',down:'M6 9l6 6 6-6',close:'M5 5l14 14M5 19 19 5',
  up:'M12 20V4m-7 7 7-7 7 7',plus:'M4 12h16M12 4v16',go:'M6 18 18 6M6 6h12v12',
  files:'M5 16H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10v3M9 8h11v13H9zM12 12h5m-5 4h4',
  code:'M7 7l-5 5 5 5m10-10 5 5-5 5m-3-14-4 18',
  copy:'M10 8h9q2 0 2 2v9q0 2-2 2h-9q-2 0-2-2v-9q0-2 2-2ZM4 16q-1 0-1-2V5q0-2 2-2h9q2 0 2 1',
  shield:'M12 2 3.5 6v5q0 7 8.5 11 8.5-4 8.5-11V6ZM8.5 12l2.5 2.5 4.5-5',
  maximize:'M4 9V4h5m6 0h5v5M4 15v5h5m6 0h5v-5',
  shrink:'M9 4v5H4m16 0h-5V4M9 20v-5H4m16 0h-5v5',
  tree:'M9 3h6v5H9zM3 16h6v5H3zm12 0h6v5h-6zM12 8v4m-6 4v-4h12v4',
  route:'M3 3h6v6H3zm12 12h6v6h-6zM9 6h6q5 0 5 5M15 18H9q-5 0-5-5',
  play:'M5 4q0-2 2-1l13 8q2 1 0 2L7 21q-2 1-2-1Z',check:'M4 12l5 5L20 6',
  done:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M8 12l3 3 5-6',
  run:'M21 12a9 9 0 1 1-9-9M17 4.5l.1.1m2.7 3 .1.1',
  lock:'M6 10h12q1 0 1 2v7q0 1-1 1H6q-1 0-1-1v-7q0-2 1-2Zm2 0V7a4 4 0 1 1 8 0v3M12 14v2',
  pin:'M11 3h2q6 1 6 8v4l2 2H3l2-2v-4q0-7 6-8Zm-1 17q2 3 4 0',
  sparkle:'M12 2q1 9 10 10-9 1-10 10-1-9-10-10 9-1 10-10Z'
}
function icon(name){
  return `<svg class="ico" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[name]}"/></svg>`
}
$$('[data-icon]').forEach(el=>{el.innerHTML=icon(el.dataset.icon);if(el.ariaLabel) el.title=el.ariaLabel})

const stages=['等待审批','已批准访问','接口完成','前端认领','接口重开','断开连接','已拒绝访问']
const people=['主 Agent','接口开发','前端开发','测试','代码审查']
const autoCopy={
  manual:'点击会话标题旁的「团队」时打开。',
  smart:'首位成员或首项任务出现时展开一次。正在输入或右栏被占用时只提示。',
  always:'进入已有成员或任务的团队时展开。主动收起后，等你再次打开。'
}
const settings=[
  ['motion','sparkle','视觉与动效','控制运行提示、连线流光和界面过渡。'],
  ['awareness','pin','状态感知','在会话列表提示运行变化和待处理请求。'],
  ['team','team','团队工作区','从主会话打开右侧的分工和依赖视图。']
]
const state={
  stage:0,offline:false,ask:true,member:null,showMember:false,
  map:'people',person:null,selection:null,full:false,closed:false,
  all:true,motion:true,awareness:true,team:true,
  auto:'smart',review:null,dismissed:false,seen:false
}
const root=$('#app')
const narrow=matchMedia('(max-width:767px)')
const draft={}
const statuses={
  running:['进行中','run'],blocked:['等前置','lock'],done:['已完成','done'],
  unknown:['待确认','clock'],ready:['可认领','clock'],idle:['空闲','clock'],pending:['待审批','shield']
}
// Local fixture using the subset of TeamTaskView exposed in this study.
// Descriptions are assignment text, not progress reports.
const memberIds=['lead','api','web','qa','review']
function sampleTasks(){
  const completed=state.stage===2||state.stage===3
  const claimed=state.stage>=3
  const reopened=state.stage===4
  return [
    {id:'task-1',subject:'定义导出接口',description:'约定日期范围、CSV 字段和无权限时的返回格式。',
      ownerId:reopened?undefined:'api',status:reopened?'pending':completed?'completed':'in_progress',ready:reopened,blockedBy:[]},
    {id:'task-2',subject:'联调下载入口',description:'在报表页接入导出按钮，处理加载中和下载失败的状态。',
      ownerId:claimed?'web':undefined,status:claimed?'in_progress':'pending',ready:completed&&!claimed,blockedBy:['task-1']},
    {id:'task-3',subject:'验证导出结果',description:'核对日期范围、空数据和字段权限，确认导出的 CSV 与报表一致。',
      status:'pending',ready:false,blockedBy:['task-1','task-2']},
    {id:'task-4',subject:'准备测试数据',description:'准备正常、空结果和跨月三组报表样本。',
      ownerId:'qa',status:'completed',ready:false,blockedBy:[]}
  ]
}
function tasks(){
  const records=sampleTasks().filter(t=>t.status!=='deleted')
  const index=new Map(records.map((t,i)=>[t.id,i]))
  const captions={'task-1':'导出接口','task-2':'下载入口','task-3':'验证结果','task-4':'测试数据'}
  const list=records.map((t,i)=>{
    const needs=t.blockedBy.map(id=>index.get(id)).filter(i=>i!=null)
    const incomplete=needs.length!==t.blockedBy.length
    const waiting=needs.filter(i=>records[i].status!=='completed')
    const owner=memberIds.indexOf(t.ownerId)
    const status=t.status==='completed'?'done':t.status==='in_progress'?'running'
      :incomplete?'unknown':t.ready?'ready':waiting.length?'blocked':'unknown'
    return {
      id:t.id,index:i,title:t.subject,short:captions[t.id]??t.subject,description:t.description,
      owner:owner<0?null:owner,ownerLabel:people[owner]??t.ownerName??(t.ownerId?'成员未加载':'未分配'),
      status,needs,waiting,incomplete,next:[]
    }
  })
  list.forEach((task,i)=>task.needs.forEach(from=>list[from].next.push(i)))
  return list
}
function plain(value){
  const span=document.createElement('span')
  span.textContent=value
  return span.innerHTML
}
function members(){
  return people.slice(0,state.review?5:4).map((title,id)=>({
    title,status:[state.ask?'pending':'running',state.stage<2?'running':'idle',state.stage>=3?'running':'idle','done',state.review][id],
    detail:['协调报表导出，核对测试环境的访问范围。','负责报表导出接口和字段权限。','负责报表筛选区的导出入口。','准备测试样本，核对导出内容。','检查报表导出改动和权限边界。'][id]
  }))
}
function label(status,person=false){
  if(person&&status==='done')return '本轮结束'
  if(person&&status==='running')return '运行中'
  return statuses[status][0]
}
function badge(status,person=false){
  return `<span class="badge ${status}">${icon(statuses[status][1])}${label(status,person)}</span>`
}
function button(action,key,text,cls=''){
  return `<button data-do="${action}" data-key="${key}" class="${cls}">${text}</button>`
}
function notice(message){
  $('.toast').textContent=message
  $('.toast').hidden=false
  clearTimeout(notice.timer)
  notice.timer=setTimeout(()=>$('.toast').hidden=true,2500)
}
// Roles stay identifiable in the diagram, task list and compact owner labels.
function roleMark(id){
  const marks=[
    '<span class="whale"></span>',
    '<path d="m3 8 9-5 9 5-9 5z" fill="currentColor" fill-opacity=".14"/><path d="m3 12 9 5 9-5M3 16l9 5 9-5"/>',
    '<rect x="2.8" y="4" width="18.4" height="16" rx="3"/><path d="M3 9h18M9 9v11"/><path d="M3 9h6v10H5q-2 0-2-2z" fill="currentColor" stroke="none" opacity=".14"/>',
    '<path d="M9 3h6M10 3v7L4.7 18a2 2 0 0 0 1.7 3h11.2a2 2 0 0 0 1.7-3L14 10V3M7 15q2.5-1.5 5 0t5 0"/><path d="M7 15q2.5-1.5 5 0t5 0l2 4q0 2-2 2H7q-2 0-2-2z" fill="currentColor" stroke="none" opacity=".16"/>',
    '<path d="M12 2.5 4 6v5c0 5 3.6 8.4 8 10.5 4.4-2.1 8-5.5 8-10.5V6z" fill="currentColor" fill-opacity=".08"/><path d="m8.5 12 2.5 2.5 4.5-5"/>'
  ]
  return `<span class="role" aria-hidden="true">${id===0?marks[0]:`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="1.65">${marks[id]}</svg>`}</span>`
}

// Two tangent Béziers per edge. Both faces share the same turn and the same
// endpoints, so a horizontal connection still shows a twist in the silk.
function branch(i,y,active){
  const rise=150-y
  const origin=150-.15*rise
  if(!active)return `<path data-branch="${i}" d="M175 ${origin} C398 ${origin} 407 ${y} 630 ${y}" stroke="#d7dee8"/>`
  const mid=(origin+y)/2
  const wave=rise===0?12:0
  function edge(a,b,c,d,e,f){
    const points=[[175,origin+a],[246,origin+wave+b],[320,mid+.38*rise+.45*wave+c],
      [403,mid+d],[486,mid-.38*rise-.45*wave+2*d-c],[554,y-wave+e],[630,y+f]]
    return {out:`M${points[0]} C${points[1]} ${points[2]} ${points[3]} S${points[5]} ${points[6]}`,
      back:`L${points[6]} C${points[5]} ${points[4]} ${points[3]} S${points[1]} ${points[0]} Z`}
  }
  const top=edge(-2,-6,-26,-13,-21,-2)
  const bottom=edge(2,6,21,14,14,3)
  const crest=edge(-1,-2,-19,6,7,2)
  const curl=edge(1,9,18,-5,-10,-1)
  const ridge=edge(1,3,19,0,-16,-1)
  const reflection=edge(-1,3,-7,-10,-19,-2)
  const face=top.out+bottom.back
  return `<g class="silk">
    <path d="${face}" fill="url(#silk-body)" opacity=".6" filter="url(#silk-halo)"/>
    <path d="${face}" fill="url(#silk-body)"/>
    <path d="${crest.out+bottom.back}" fill="url(#silk-back)"/>
    <path d="${curl.out+bottom.back}" fill="url(#silk-ice)"/>
    <path d="${ridge.out+curl.back}" fill="url(#silk-edge)"/>
    <path d="${reflection.out+top.back}" fill="url(#silk-edge)" opacity=".52"/>
    <path d="${reflection.out}" stroke="white" stroke-width="4" filter="url(#silk-glow)" opacity=".9"/>
    <path d="${top.out}" stroke="url(#silk-edge)" stroke-width=".8"/>
    <path d="${bottom.out}" stroke="url(#silk-back)" stroke-width=".95"/>
    <path d="${crest.out}" stroke="white" opacity=".83" stroke-width="1.1"/>
    <path d="${curl.out}" stroke="url(#silk-rim)" stroke-width="1.25"/>
    <path d="${ridge.out}" stroke="url(#silk-rim)" stroke-width=".78"/>
    <g class="pulse" mask="url(#travel)">
      <path d="${face}" fill="white" opacity=".23"/>
      <path d="${ridge.out}" stroke="white" stroke-width="7" filter="url(#silk-glow)"/>
      <path d="${ridge.out}" stroke="white" stroke-width="2"/>
      <path d="${bottom.out}" stroke="#86aeff" stroke-width="4" filter="url(#silk-glow)"/>
      <path d="${bottom.out}" stroke="white" stroke-width="1.65"/>
    </g>
  </g>`
}
function silkLight(){
  return `<defs>
    <linearGradient id="silk-body" gradientUnits="userSpaceOnUse" x1="219" x2="615">
      <stop stop-color="#ffdfcd"/><stop offset=".16" stop-color="#fff3df"/>
      <stop offset=".32" stop-color="#a9bcdf"/><stop offset=".50" stop-color="#ddeaff"/>
      <stop offset=".69" stop-color="#81aef1"/><stop offset=".87" stop-color="#e9f9ff"/><stop offset="1" stop-color="#77bbff"/>
    </linearGradient>
    <linearGradient id="silk-back" gradientUnits="userSpaceOnUse" x1="222" x2="600">
      <stop stop-color="#ef9489"/><stop offset=".18" stop-color="#ffbda6"/><stop offset=".3" stop-color="#fff8e8"/>
      <stop offset=".48" stop-color="#566e9d"/><stop offset=".65" stop-color="#8abaef"/>
      <stop offset=".8" stop-color="#f6faff"/><stop offset="1" stop-color="#6089d8"/>
    </linearGradient>
    <linearGradient id="silk-ice" gradientUnits="userSpaceOnUse" x1="242" x2="608">
      <stop stop-color="#ffd7c7" stop-opacity=".55"/><stop offset=".24" stop-color="#b1cbfa" stop-opacity=".3"/>
      <stop offset=".53" stop-color="#fbfdff" stop-opacity=".45"/><stop offset=".71" stop-color="#598bda"/>
      <stop offset=".83" stop-color="#c6e4ff"/><stop offset=".94" stop-color="#e7fbff"/><stop offset="1" stop-color="#8db3f9"/>
    </linearGradient>
    <linearGradient id="silk-edge" gradientUnits="userSpaceOnUse" x1="223" x2="618">
      <stop stop-color="#ff947e"/><stop offset=".22" stop-color="#ffbf98"/><stop offset=".4" stop-color="#ffffff"/>
      <stop offset=".51" stop-color="#658bc6"/><stop offset=".65" stop-color="#b7dbff"/>
      <stop offset=".78" stop-color="#3662a8"/><stop offset="1" stop-color="#bfeeff"/>
    </linearGradient>
    <linearGradient id="silk-rim" gradientUnits="userSpaceOnUse" x1="232" x2="607">
      <stop stop-color="#fff2d2"/><stop offset=".34" stop-color="#fffbf1"/>
      <stop offset=".46" stop-color="#ffffff" stop-opacity=".3"/><stop offset=".65" stop-color="#e5fbff"/>
      <stop offset=".81" stop-color="white"/><stop offset="1" stop-color="#e3f7ff" stop-opacity=".6"/>
    </linearGradient>
    <filter id="silk-halo" filterUnits="userSpaceOnUse" x="156" y="5" width="500" height="290"><feGaussianBlur stdDeviation="12 6"/></filter>
    <filter id="silk-glow" filterUnits="userSpaceOnUse" x="156" y="5" width="500" height="290"><feGaussianBlur stdDeviation="5 2"/></filter>
    <linearGradient id="falloff">
      <stop stop-color="white" stop-opacity="0"/>
      <stop offset=".46" stop-color="white" stop-opacity=".32"/>
      <stop offset=".69" stop-color="white"/>
      <stop offset=".8" stop-color="white" stop-opacity=".85"/>
      <stop offset="1" stop-color="white" stop-opacity="0"/>
    </linearGradient>
    <mask id="travel" maskUnits="userSpaceOnUse" x="160" y="20" width="500" height="260">
      <rect class="spark" width="180" height="300" fill="url(#falloff)"/>
    </mask>
  </defs>`
}
function family(){
  const tree=members()
  const y=state.review?[150,36,112,188,264]:[150,50,150,250]
  const live=i=>tree[i].status==='running'&&!state.offline
  const children=tree.slice(1).map((_,i)=>i+1)
  const links=children.map(i=>`<g data-link="${i}">${branch(i,y[i],live(i))}</g>`).join('')
  const nodes=tree.map(({title,status},i)=>`
    <button data-do="person" data-key="${i}" aria-controls="assignment rows" title="查看${title}的分工"
       class="node ${i===0?'lead':''} ${live(i)?'lit':''}" style="left:${i===0?17.5:63}%;top:${y[i]/3}%">
      ${roleMark(i)}<span class="label">${title}<span class="state ${status}">${label(status,true)}</span></span>
    </button>`).join('')
  return `<svg class="wires" aria-hidden="true" stroke-width="1.4" viewBox="0 0 1000 300" preserveAspectRatio="none">
    <linearGradient id="branch-front">
      <stop offset=".84" stop-color="white"/><stop offset="1" stop-color="white" stop-opacity="0"/>
    </linearGradient>
    ${children.some(live)?silkLight():''}${links}</svg>${nodes}`
}
function dependency(list){
  const x=[17,50,83,50],y=[40,40,40,76]
  const arrows=[]
  const edges=list.flatMap((task,to)=>task.needs.map(from=>{
    const related=state.selection===list[from].id||state.selection===list[to].id
    const color=list[from].status==='done'?'#2aa388':related?'#477cea':'#94a9cc'
    const arch=to-from>1
    const path=arch?`M${x[from]} 40 C${x[from]} -4 ${x[to]} -4 ${x[to]} 40`:`M${x[from]} 40 H${x[to]}`
    arrows.push(`<span class="edge" style="left:${arch?50:(x[from]+x[to])/2}%;top:${arch?7:40}%;color:${color}">${icon('right')}</span>`)
    return `<path d="${path}" fill="none" stroke="${color}" stroke-width="${related?2:1.45}" />`
  })).join('')
  const nodes=list.map(({id,short,status,owner,ownerLabel,title},i)=>`
    <button class="job" data-do="task" data-key="${i}" aria-pressed="${state.selection===id}" style="left:${x[i]}%;top:${y[i]}%">
      <span><b>0${i+1}</b> <span class="short">${plain(short)}</span><span class="long">${plain(title)}</span></span>
      <span class="job-owner">${owner==null?'':roleMark(owner)}${plain(ownerLabel)}</span>
      <small class="${status}">${icon(statuses[status][1])}${label(status)}</small>
    </button>`).join('')
  return `<svg class="wires" aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none">${edges}</svg>${arrows.join('')}${nodes}`
}
function memberLink(owner){
  if(owner==null||state.offline)return ''
  return button('member',owner,`打开${people[owner]}会话 ${icon('go')}`,'conversation-link')
}
function relations(title,ids,list){
  if(!ids.length)return ''
  return `<div class="relations"><h3>${title}</h3>${ids.map(i=>{
    const t=list[i]
    return button('task',i,
      `<span>${plain(t.title)}</span><small class="push">${plain(t.ownerLabel)} · ${label(t.status)}</small>${icon('right')}`)
  }).join('')}</div>`
}
function details(item,list){
  const active=item.status==='running'
  const description=item.description?.trim()
  const text=description?`<h3>任务说明</h3><p>${plain(description)}</p>`:''
  return `<div class="extra">
    ${description?.length>160?`<details><summary>查看完整任务说明 ${icon('down')}</summary><p>${plain(description)}</p></details>`:text}
    ${item.incomplete?'<p>依赖信息不全</p>':''}
    ${relations(active?'尚未完成的前置':'正在等待',item.waiting,list)}
    ${relations('后续任务',item.next,list)}
    ${state.person==null?memberLink(item.owner):''}
  </div>`
}
function progress(item,list){
  if(item.status==='running'&&item.waiting.length)return '进行中 · 前置任务未完成'
  if(item.incomplete)return '依赖信息不全'
  if(item.status==='blocked')return '等待'+item.waiting.map(n=>list[n].short).join('、')
  const waitingCount=item.next.filter(n=>list[n].status==='blocked'&&list[n].waiting.includes(item.index)).length
  return label(item.status)+(waitingCount?` · ${waitingCount} 项任务在等`:'')
}
function listRows(list){
  const person=state.person
  const assigned=person==null?null:members()[person]
  const visible=list.filter(t=>!assigned||t.owner===person)
  const done=list.filter(t=>t.status==='done').length
  $('.task-heading h2').textContent=assigned?`${assigned.title}的任务`:'共享任务'
  $('#count').innerHTML=assigned?button('all-tasks','','查看全部','all-tasks')
    :`已完成 ${done}/${list.length} <i style="--done:${100*done/(list.length||1)}%"></i>`
  const focus=$('#assignment')
  focus.hidden=!assigned
  focus.innerHTML=assigned?`<div class="line">${badge(assigned.status,true)}
    ${memberLink(person)}</div><p>${assigned.detail}</p>`:''
  $('#rows').innerHTML=visible.map(item=>{
    const expanded=state.selection===item.id
    const {owner,ownerLabel,title,status}=item
    const ownerCell=assigned?'':`<span class="owner push ${owner==null?'missing':''}">${owner==null?'':roleMark(owner)}${plain(ownerLabel)}</span>`
    return `<div class="record">
      <button class="row" data-do="row" data-key="${item.index}" aria-expanded="${expanded}">
        <i class="task-status ${status}" title="${label(status)}">${icon(statuses[status][1])}</i>
        <span class="subject"><strong>${plain(title)}</strong><small>${plain(progress(item,list))}</small></span>
        ${ownerCell}
        <i>${icon('right')}</i>
      </button>
      ${expanded?details(item,list):''}
    </div>`
  }).join('')||`<p class="no-work">${assigned?'暂无负责的任务':'暂无共享任务'}</p>`
}
function renderGraph(refresh=false){
  $$('.graph-switch button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.key===state.map))
  const diagram=$('#diagram')
  const list=tasks()
  const selected=list.find(t=>t.id===state.selection)
  if(!selected||(state.person!=null&&selected.owner!==state.person))state.selection=null
  if(state.map==='people'){
    // Selecting a row must not restart the light travelling to a member.
    if(refresh||!diagram.querySelector('.node'))diagram.innerHTML=family()
    const highlighted=state.person??selected?.owner
    diagram.querySelectorAll('.node').forEach(el=>{
      el.setAttribute('aria-pressed',state.person===+el.dataset.key)
      el.classList.toggle('related',highlighted===+el.dataset.key)
    })
    diagram.querySelectorAll('[data-branch]').forEach(el=>el.classList.toggle('selected',highlighted===+el.dataset.branch))
  }else diagram.innerHTML=dependency(list)
  listRows(list)
}
function scenarios(){
  const demo=(key,title,glyph,disabled=false)=>`<button data-do="demo" data-key="${key}" ${disabled?'disabled':''}>${icon(glyph)}${title}</button>`
  $('#scenes').innerHTML=`<div class="demo-actions"><p>模拟协作</p>
    ${demo('first','首次协作','play')}
    ${demo('return','进入已有团队','panelRight')}
    ${state.review?demo('run',state.review==='idle'?'开始代码审查':'审查回到空闲','code',state.offline)+demo('reset','恢复初始成员','left',state.offline)
      :demo('join','新成员加入','team',state.offline)}
  </div><p>切换示例数据</p>`+stages.map((name,i)=>{
    const current=state.offline?i===5:i===(state.stage===0&&!state.ask?6:state.stage)
    return `<button data-do="example" data-key="${i}" aria-pressed="${current}">${name}${current?`<span class="push">${icon('check')}</span>`:''}</button>`
  }).join('')
}
function showMenu(open){
  $('#scenes').hidden=!open
  $('[data-do="scene"]').setAttribute('aria-expanded',open)
}
function renderMember(){
  const i=state.member
  const active=i!==null&&state.showMember
  $('#team-page').hidden=active
  $('#member-page').hidden=!active
  $('.team-tab').classList.toggle('current',!active)
  $('#member-tab').innerHTML=i==null?'':button('member',i,people[i],active?'current':'')+
    `<button class="icon" data-do="forget" aria-label="关闭成员会话">${icon('close')}</button>`
  if(!active)return
  const item=members()[i]
  const text=['','正在核对日期范围和导出字段，权限校验会沿用报表查询逻辑。','下载入口会放在筛选栏右侧，接入前先核对接口。','正常、空结果和跨月三组测试数据都准备好了。',state.review==='running'?'正在检查导出接口的权限校验。':'已加入团队，等待审查安排。'][i]
  const report=i===1&&state.stage>=2?'已提交导出接口定义，字段清单和错误码已同步。':i===2&&state.stage>=3?'已认领下载入口联调，正在接入导出按钮。':text
  $('#member-page').innerHTML=`
    <button class="back" data-do="team">${icon('left')}返回团队</button>
    <div class="line">${roleMark(i)} <h2>${item.title}</h2> ${badge(item.status,true)}</div>
    <p class="member-description">${item.detail}</p>
    <h3>成员会话 · 示例</h3><p class="member-message">${report}</p>
    <div class="paper"><div class="prompt"><textarea rows="3" aria-label="给${item.title}的草稿" placeholder="给${item.title}补充说明…"></textarea>
      <div class="toolbar">仅预览草稿，不会发送</div></div></div>`
  const field=$('#member-page textarea')
  field.value=draft[i]||''
  field.addEventListener('input',()=>draft[i]=field.value)
}
function renderScenario(){
  root.classList.toggle('offline',state.offline)
  $('#approval').innerHTML=state.offline
    ?`<div class="callout quiet">${icon('clock')}连接中断，已暂停操作 ${button('connect','', '重新连接','push')}</div>`
    :state.ask?`<div class="request">
    <div><i>${icon('shield')}</i><div><strong>允许访问测试环境吗？</strong><small>读取报表字段权限 · 模拟请求</small></div></div>
    <div class="actions"><button data-do="deny">拒绝</button><button class="primary" data-do="approve">本次允许</button></div>
  </div>`:''
  $('#message').textContent=[
    '测试数据已备好。我需要读取测试环境的字段权限，确认可导出的列。',
    '已获准访问测试环境。接口还在开发，联调和验证仍需等待。','接口定义已完成，可以认领下载入口联调。验证还需要等联调完成。',
    '前端开发已认领下载入口联调。完成后就能验证导出结果。','接口任务已重开。前端仍在联调，需要核对接口变化。'
  ][state.stage]
  if(!state.ask&&state.stage===0)$('#message').textContent='已拒绝访问测试环境。接口开发仍在进行，导出字段的权限范围还需确认。'
  refreshRoster()
  root.classList.toggle('attention',state.ask&&!state.offline)
  renderGraph(true)
  renderMember()
}
function refreshRoster(){
  const team=members()
  $('.team-entry b').textContent=team.length
  $('#delegations summary span').textContent=`已创建 ${team.length-1} 个子智能体`
  $('#delegations p').textContent=team.slice(1).map(m=>m.title).join('、')
  $('#attention').innerHTML=state.offline
    ?`<div class="connection">已断开 · 上次同步结果 ${button('connect','', '重新连接')}</div>`
    :state.ask?button('request','',`主会话待审批 ${icon('go')}`,'jump')
      :`${team.length} 名成员 · ${team.filter(item=>item.status==='running').length} 人运行中`
  scenarios()
}
function showWorkspace(){
  const enabled=state.all&&state.team
  const visible=enabled&&!state.closed
  if(!visible||!state.motion)finishMotion()
  root.classList.toggle('closed',!visible)
  // The simulator stays reachable when its pane is closed.
  const menu=$('.scene')
  const settingsButton=$(visible?'.tabs [data-do=settings]':'.chat header [data-do=settings]')
  if(menu.nextElementSibling!==settingsButton)settingsButton.before(menu)
  root.classList.toggle('no-team',!enabled)
  root.classList.toggle('full',visible&&state.full&&!narrow.matches)
  root.classList.toggle('no-awareness',!state.all||!state.awareness)
  root.classList.toggle('still',!state.all||!state.motion)
  $('.team-entry').setAttribute('aria-pressed',visible)
  const showScope=root.classList.contains('full')||narrow.matches
  $('.intro h1').textContent=showScope?$('.chat header strong').textContent:'团队概览'
  const fullscreen=$('[data-do=full]')
  fullscreen.title=fullscreen.ariaLabel=state.full?'退出全屏':'全屏'
  fullscreen.innerHTML=icon(state.full?'shrink':'maximize')
}
function settingsPanel(){
  $('#switches').innerHTML=settings.map(([key,glyph,name,desc])=>`
    <div class="module">
      <i>${icon(glyph)}</i><div><strong>${name}</strong><p>${desc}</p></div>
      <button class="toggle push" data-do="toggle" data-key="${key}" role="switch" aria-label="${name}"></button>
    </div>`).join('')
  updateSettings()
}
$('.auto-mode').addEventListener('change',e=>{
  state.auto=e.target.value
  updateSettings()
})
function updateSettings(){
  $('.auto-mode').disabled=!state.team||!state.all
  $('.auto-mode p').textContent=autoCopy[state.auto]
  $$('.toggle').forEach(b=>{
    b.disabled=!state.all&&b.dataset.key!=='all'
    b.setAttribute('aria-checked',state[b.dataset.key])
  })
}
function chatFocus(selector){
  if(narrow.matches)state.closed=true
  state.full=false
  showWorkspace()
  $(selector).focus()
}
function openTask(index,toggle){
  const item=tasks()[index]
  if(state.person!=null&&item.owner!==state.person)state.person=null
  state.selection=toggle&&state.selection===item.id?null:item.id
  renderGraph()
  const row=$(`.row[data-key="${index}"]`)
  row.focus({preventScroll:true})
  row.parentElement.scrollIntoView({block:'nearest'})
}
function filterPerson(person){
  const previous=state.person
  state.person=person===previous?null:person
  state.selection=null
  renderGraph()
  if(state.person==null){
    $(`.node[data-key="${previous}"]`)?.focus()
  }else{
    $('#assignment').scrollIntoView({block:'nearest'})
    $('[data-do=all-tasks]').focus({preventScroll:true})
  }
}
// Demo only. The real host owns the column transition and the root session.
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
const transitions=new Set()
const ease='cubic-bezier(.22,.72,.23,1)'
function motionAllowed(){
  return state.all&&state.team&&state.motion&&!reduced.matches&&!document.hidden&&document.hasFocus()
}
function animate(el,frames,duration,delay=0){
  if(!el||!motionAllowed())return
  const animation=el.animate(frames,{duration,delay,easing:ease,fill:'backwards'})
  transitions.add(animation)
  animation.onfinish=animation.oncancel=()=>transitions.delete(animation)
  return animation
}
function finishMotion(){
  for(const a of transitions)a.cancel()
  transitions.clear()
}
function revealBranch(i,delay){
  if(!motionAllowed())return
  const link=$(`[data-link="${i}"]`)
  const node=$(`.node[data-key="${i}"]`)
  // Sweep a feathered edge in viewBox space without stretching the ribbon.
  const id='reveal-'+i
  link.insertAdjacentHTML('beforebegin',`<mask id="${id}" maskUnits="userSpaceOnUse" x="0" y="0" width="1000" height="300">
    <rect x="-600" width="600" height="300" fill="url(#branch-front)"/>
  </mask>`)
  const mask=link.previousElementSibling
  link.setAttribute('mask',`url(#${id})`)
  const sweep=animate(mask.firstElementChild,{transform:['translateX(170px)','translateX(732px)']},320,delay)
  const clear=()=>{link.removeAttribute('mask');mask.remove()}
  sweep.finished.then(clear,clear)
  animate(node,{opacity:[0,1],translate:['-7px 0','0 0']},200,delay+120)
  animate(node?.querySelector('.role'),{scale:[.92,1]},200,delay+120)
}
function showEntrance(first,delay=0){
  if(!motionAllowed()||state.closed)return
  const desk=$('#desk')
  // The negative outer margin simulates the host letting the chat make room.
  // Contents keep their final width during the slide.
  if(narrow.matches)animate(desk,{opacity:[0,1],translate:['12px 0','0 0']},180)
  else animate(desk,{marginRight:[`-${desk.offsetWidth}px`,'0px']},280,delay)
  if(!first)return
  animate($('.intro'),{opacity:[0,1]},160,delay+95)
  animate($('.node.lead'),{opacity:[0,1],scale:[.94,1]},180,delay+140)
  $$('#diagram [data-link]').forEach((el,n)=>revealBranch(el.dataset.link,delay+240+Math.min(150,n*50)))
  animate($('.task-heading'),{opacity:[0,1]},160,delay+175)
  $$('#rows .record').forEach((row,n)=>animate(row,{opacity:[0,1],translate:['0 4px','0 0']},160,delay+220+Math.min(n*50,150)))
}
function onTeamSignal(kind,preview=false){
  const first=kind==='first'
  const eligible=state.auto==='always'||(first&&!state.seen&&state.auto==='smart')
  state.seen=true
  const entry=$('.team-entry')
  const blocked=narrow.matches||document.hidden||!document.hasFocus()||$('dialog').open||
    document.activeElement.matches('textarea, input, [contenteditable=true]')
  const open=eligible&&!blocked&&!state.dismissed&&state.closed&&state.team&&state.all
  const delay=preview?280:0
  entry.classList.toggle('notify',!open&&state.closed&&state.all&&state.awareness)
  if(first&&state.awareness)animate(entry,[
    {color:'#667081',background:'transparent'},
    {color:'#245aec',background:'#e8f0ff',boxShadow:'0 0 10px #7fa8ff52',offset:.42},
    {color:'#667081',background:'transparent'}
  ],220,delay)
  if(open){
    state.closed=false
    showWorkspace()
    showEntrance(first,delay+(first?115:0))
  }else if(preview&&state.closed){
    notice(narrow.matches?'窗口较窄，点击「团队」查看':state.dismissed?'已手动收起，点击「团队」重新打开':'点击标题旁的「团队」查看')
  }
}
function replayOpen(kind){
  finishMotion()
  $('.toast').hidden=true
  // "First collaboration" models a fresh root. Re-entry retains a user's
  // dismissal, as opposed to a sidebar merely hidden while changing sessions.
  if(kind==='first'){
    Object.assign(state,{stage:0,offline:false,ask:true,member:null,showMember:false,
      review:null,map:'people',person:null,selection:null,seen:false,dismissed:false})
    $('#team-page').scrollTop=0
  }
  state.full=false
  state.closed=true
  renderScenario()
  showWorkspace()
  onTeamSignal(kind,true)
  $('[data-do=scene]').focus({preventScroll:true})
}
function moveBranch(oldLink,newLink,visible){
  const paths=oldLink.querySelectorAll('path')
  newLink.querySelectorAll('path').forEach((path,n)=>{
    const old=paths[n]
    const start=old.getAttribute('d'),end=path.getAttribute('d')
    if(start===end)return
    old.setAttribute('d',end)
    if(visible)animate(old,{d:[`path("${start}")`,`path("${end}")`]},240)
  })
}
function updateFamily(joining){
  const diagram=$('#diagram')
  const svg=diagram.querySelector('.wires')
  if(state.map!=='people'||!svg)return
  const next=document.createElement('template')
  next.innerHTML=family()
  const fresh=selector=>next.content.querySelector(selector)
  const visible=!state.closed&&!state.showMember&&!root.classList.contains('idle-map')
  if(!svg.querySelector('defs')&&fresh('defs'))svg.prepend(fresh('defs'))
  if(!fresh('.silk'))svg.querySelector('defs')?.remove()
  // Retain the other branches, the sweep clock, selected task DOM and scroll.
  for(const node of diagram.querySelectorAll('.node:not(.lead)')){
    const i=node.dataset.key
    const target=fresh(`.node[data-key="${i}"]`)
    const link=svg.querySelector(`[data-link="${i}"]`)
    if(!target){node.remove();link.remove();continue}
    const newLink=fresh(`[data-link="${i}"]`)
    const start=node.style.top
    node.style.top=target.style.top
    if(start!==node.style.top){
      if(visible)animate(node,{top:[start,node.style.top]},240)
      moveBranch(link,newLink,visible)
    }else if(node.classList.contains('lit')!==target.classList.contains('lit')){
      node.classList.toggle('lit',target.classList.contains('lit'))
      node.querySelector('.state').replaceWith(target.querySelector('.state'))
      newLink.querySelector('[data-branch]')?.classList.toggle('selected',state.person===+i)
      link.replaceWith(newLink)
      if(visible)animate(newLink,{opacity:[0,1]},180)
    }
  }
  if(joining){
    svg.append(fresh('[data-link="4"]'))
    const member=fresh('.node[data-key="4"]')
    member.setAttribute('aria-pressed','false')
    diagram.append(member)
    if(visible)revealBranch(4,95)
  }
}
function reviewEvent(kind){
  if(state.offline)return
  finishMotion()
  state.review=kind==='reset'?null:kind==='join'||state.review==='running'?'idle':'running'
  if(!state.review&&state.member===4){state.member=null;state.showMember=false;renderMember()}
  if(state.person===4){
    if(!state.review)state.person=null
    listRows(tasks())
  }
  refreshRoster()
  updateFamily(kind==='join')
  if(state.member===4&&state.showMember)renderMember()
  if(kind==='join'&&(state.closed||state.showMember||state.map==='tasks'))notice('代码审查已加入团队')
  if(document.activeElement===document.body)$('[data-do=scene]').focus({preventScroll:true})
}
function example(i){
  finishMotion()
  state.offline=i===5
  if(!state.offline){
    state.ask=i===0
    state.stage=i===6?0:i
  }
  renderScenario()
  $('[data-do=scene]').focus()
}
document.addEventListener('click',async e=>{
  const target=e.target.closest('[data-do]')
  if(!e.target.closest('.scene'))showMenu(false)
  if(!e.target.closest('.sidebar'))root.classList.remove('show-sidebar')
  if(!target)return
  const key=target.dataset.key
  switch(target.dataset.do){
    case 'demo':
      showMenu(false)
      if(key==='first'||key==='return')replayOpen(key)
      else reviewEvent(key)
      break
    case 'scene':showMenu($('#scenes').hidden);break
    case 'example':showMenu(false);example(+key);break
    case 'connect':state.offline=false;renderScenario();break
    case 'sidebar':
      if(innerWidth<=1150)root.classList.toggle('show-sidebar',!!target.closest('.chat'))
      else root.classList.toggle('folded')
      break
    case 'settings':$('dialog').showModal();break
    case 'dismiss':$('dialog').close();break
    case 'toggle':
      state[key]=!state[key]
      updateSettings()
      showWorkspace()
      break
    case 'full':state.full=!state.full;showWorkspace();break
    case 'close':state.dismissed=true;state.closed=true;state.full=false;showWorkspace();$('.team-entry').focus();break
    case 'open':{
      const wasClosed=state.closed
      if(!wasClosed&&!state.showMember){$('.team-tab').focus({preventScroll:true});break}
      finishMotion()
      $('.toast').hidden=true
      state.dismissed=false
      $('.team-entry').classList.remove('notify')
      state.closed=false
      root.classList.remove('show-sidebar')
      showWorkspace()
      state.showMember=false
      renderMember()
      if(wasClosed)showEntrance(false)
      $('.team-tab').focus({preventScroll:true})
      break
    }
    case 'map':
      finishMotion()
      state.map=key
      if(key==='tasks')state.person=null
      renderGraph()
      break
    case 'person':filterPerson(+key);break
    case 'all-tasks':filterPerson(null);break
    case 'task':openTask(+key,false);break
    case 'row':openTask(+key,true);break
    case 'request':chatFocus('#approval');break
    case 'approve':
    case 'deny':
      if(state.offline||!state.ask)break
      state.ask=false
      state.stage=target.dataset.do==='approve'?1:0
      renderScenario()
      notice('已模拟处理，任务进度保持不变')
      $('.chat textarea').focus()
      break
    case 'member':
      if(state.offline){notice('连接中断，请先重新连接');break}
      if(+key===0){chatFocus('.chat textarea');break}
      state.member=+key
      state.showMember=true
      renderMember()
      $('.back').focus()
      break
    case 'team':
    case 'forget':
      if(target.dataset.do==='forget')state.member=null
      state.showMember=false
      renderMember()
      const selectedRow=$('.row[aria-expanded=true]')
      if(selectedRow)selectedRow.focus({preventScroll:true})
      else if(state.person!=null)$('#assignment .conversation-link')?.focus()
      else $('.team-tab').focus()
      break
    case 'copy':
      try{await navigator.clipboard.writeText($('.code pre').textContent);notice('已复制代码')}
      catch{const range=document.createRange();range.selectNodeContents($('.code pre'));window.getSelection().removeAllRanges();window.getSelection().addRange(range);notice('已选中代码，可使用复制快捷键')}
      break
  }
})
document.addEventListener('keydown',e=>{
  if(e.key!=='Escape'||$('dialog').open)return
  if(!$('#scenes').hidden){showMenu(false);$('[data-do=scene]').focus()}
  else if(root.classList.contains('show-sidebar'))root.classList.remove('show-sidebar')
  else if(state.full){state.full=false;showWorkspace()}
  else if(state.showMember){state.showMember=false;renderMember()}
})
const drag=$('.divider')
function resize(width){
  const left=$('.sidebar').offsetWidth
  const min=innerWidth<=1150?348:375
  const max=innerWidth-left-400
  const value=Math.max(min,Math.min(max,width))
  root.style.setProperty('--desk',value+'px')
  drag.setAttribute('aria-valuenow',Math.round(value))
  drag.setAttribute('aria-valuemin',min)
  drag.setAttribute('aria-valuemax',max)
}
drag.addEventListener('pointerdown',e=>{drag.setPointerCapture(e.pointerId);root.classList.add('dragging')})
drag.addEventListener('pointermove',e=>{if(drag.hasPointerCapture(e.pointerId))resize(innerWidth-e.clientX)})
drag.addEventListener('lostpointercapture',()=>root.classList.remove('dragging'))
drag.addEventListener('keydown',e=>{
  if(!['ArrowLeft','ArrowRight'].includes(e.key))return
  e.preventDefault()
  resize($('#desk').offsetWidth+(e.key==='ArrowLeft'?24:-24))
})
narrow.addEventListener('change',()=>{state.full=false;showWorkspace()})
function pause(){
  const paused=document.hidden||!document.hasFocus()
  root.classList.toggle('paused',paused)
  if(paused)finishMotion()
}
reduced.addEventListener('change',finishMotion)
new IntersectionObserver(([entry])=>{
  root.classList.toggle('idle-map',!entry.isIntersecting)
}).observe($('#diagram'))
window.addEventListener('blur',pause)
window.addEventListener('focus',pause)
document.addEventListener('visibilitychange',pause)
settingsPanel()
renderScenario()
pause()
// Narrow windows open the existing review view. A simulated new session
// on these screens is announced in the header and requires a tap.
if(!narrow.matches&&document.hasFocus()&&!document.hidden){
  state.closed=true
  onTeamSignal('first')
}else showWorkspace()
