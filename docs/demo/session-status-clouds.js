import { createStatusPainter, isStatusPhase, statusOffset } from '/__lumina/source/effects/session-status-painter.js'
import { RENDER_BUDGETS } from '/__lumina/source/core/performance.js'
import { requestMotionFrame, cancelMotionFrame } from '/__lumina/source/core/frame-scheduler.js'

const targets = new Map()
let painter, profile, motion = false, task = 0, last = 0

function draw(now) {
  task = 0
  const delta = last ? Math.min(64,now-last)/1000 : 0
  last = now
  for (const [canvas,target] of targets) {
    if (!target.visible) continue
    target.seconds += delta
    if (!painter.draw(target.ctx, target.phase, target.seconds)) detach(canvas)
  }
  schedule()
}

function schedule() {
  if (motion && !document.hidden) {
    for (const target of targets.values()) {
      if (!target.visible) continue
      if (!task) task = requestMotionFrame(draw,'background')
      return
    }
  }
  if (task) cancelMotionFrame(task)
  task = last = 0
}

const observer = new IntersectionObserver(entries => {
  for (const entry of entries) {
    const target = targets.get(entry.target)
    if (target) target.visible = entry.isIntersecting && entry.intersectionRatio > 0
  }
  schedule()
})
document.addEventListener('visibilitychange',schedule)

function detach(canvas) {
  observer.unobserve(canvas)
  targets.delete(canvas)
  canvas.remove()
}

export function pauseStatusClouds() {
  motion = false
  schedule()
}

export function syncStatusClouds(tree, enabled, quality, animate) {
  if (profile !== quality || !enabled) {
    painter?.clear()
    painter = null
  }
  if (enabled) painter ??= createStatusPainter(RENDER_BUDGETS[quality])
  profile = quality
  motion = enabled && animate
  for (const [canvas,target] of targets) {
    if (!enabled || !canvas.isConnected || canvas.dataset.quality !== quality) {
      detach(canvas)
    } else if (!motion && !painter.draw(target.ctx, target.phase, null)) {
      detach(canvas)
    }
  }
  if (!enabled) return schedule()
  for (const {row,item} of tree.rows.values()) {
    const phase = item.state
    if (!isStatusPhase(phase) || row.querySelector('.status-cloud')) continue
    try {
      const cloud = document.createElement('canvas')
      cloud.width = cloud.height = RENDER_BUDGETS[quality].cloudResolution
      cloud.className = 'status-cloud'
      cloud.dataset.quality = quality
      cloud.setAttribute('aria-hidden','true')
      const ctx = cloud.getContext('2d')
      if (!ctx || !painter.draw(ctx, phase, null)) continue
      row.querySelector('.session-mark').append(cloud)
      targets.set(cloud,{ctx,phase,seconds:statusOffset(item.id,phase),visible:false})
      observer.observe(cloud)
    } catch (error) {
      console.warn('保留会话原生标记',error)
    }
  }
  schedule()
}
