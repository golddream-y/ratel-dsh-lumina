// Both team views follow the same story. A reply can change a member's state
// without finishing a task, and a released task can remain unclaimed.
export const milestones = [
  ['准备', 'empty'], ['委派', 'first'], ['执行', 'work'], ['待处理', 'question'],
  ['联调', 'ready'], ['解除阻塞', 'testing'], ['回传', 'done'],
]

const moments = {
  empty: [0, '首项任务到达', 'first', '暂无共享任务', '团队已就绪，等待第一项分工。', 'lead', 'idle idle idle idle idle'],
  first: [1, '派发更多任务', 'work', '接口开发已接手', '先约定报表字段、日期范围和权限规则。', 'api', 'running running idle idle idle'],
  work: [2, '查看待处理', 'question', '接口和数据并行准备', '测试数据可以独立准备。下载入口要等导出接口完成。', 'api', 'running running idle running running'],
  question: [3, '模拟回应', 'answered', '权限核对需要你的回应', '只读账号能否导出报表？确认规则后，接口开发还要完成校验。', 'auth', 'running running idle question idle'],
  answered: [4, '接口完成', 'ready', '已确认只读账号不可导出', '接口仍在开发，下载入口和导出验证仍需等待。', 'api', 'running running idle done idle'],
  ready: [4, '前端认领', 'claimed', '下载入口可认领', '接口已完成。下载入口尚未分配，导出验证还要等联调完成。', 'ui', 'running done idle done idle'],
  claimed: [4, '联调完成', 'testing', '下载入口正在联调', '已认领下载入口。联调完成后，回归测试才能验证导出结果。', 'ui', 'running done running done idle'],
  reopened: [4, '重新完成接口', 'claimed', '接口已重开', '接口重新开放认领。下载入口仍在联调，负责人保持不变。', 'ui', 'running idle running done idle'],
  testing: [5, '验证通过', 'done', '回归测试已启动', '接口和入口均已完成。测试成员正在验证只读账号无法下载。', 'qa', 'running done done done running'],
  done: [6, '重新演示', 'empty', '主 Agent 已收到测试结果', '回归测试通过。结果沿原分支返回，主 Agent 开始汇总。', 'qa', 'running done done done done'],
}

export function reportAt(stage, count) {
  const [chapter, action, next, headline, summary, target, activity] = moments[stage]
  const combined = count === 3
  const states = activity.split(' ')
  if (combined && states[2] === 'running') states[1] = 'running'
  return {
    stage, chapter, next, headline, summary, states,
    action: combined && stage === 'ready' ? '认领下载入口' : action,
    target: combined && target === 'ui' ? 'api' : target,
    developer: combined ? 'api' : 'ui',
  }
}

export function sharedTasks({stage, developer}) {
  if (stage === 'empty') return []
  const released = ['ready', 'claimed', 'testing', 'done'].includes(stage)
  const claimed = ['claimed', 'reopened', 'testing', 'done'].includes(stage)
  const testing = stage === 'testing' || stage === 'done'
  const api = {
    id: 'export', subject: '导出接口', description: '定义导出接口，约定日期范围、CSV 字段和权限校验规则。',
    blockedBy: [], ownerId: stage === 'reopened' ? undefined : 'api',
    status: stage === 'reopened' ? 'pending' : released ? 'completed' : 'in_progress',
    ready: stage === 'reopened',
  }
  if (stage === 'first') return [api]
  return [api, {
    id: 'download', subject: '下载入口', description: '联调报表页的下载按钮，处理加载和导出失败状态。',
    blockedBy: ['export'], ownerId: claimed ? developer : undefined,
    status: testing ? 'completed' : claimed ? 'in_progress' : 'pending', ready: released && !claimed,
  }, {
    id: 'test', subject: '验证结果', description: '核对导出的日期范围、字段顺序和只读账号的下载限制。',
    blockedBy: ['export', 'download'], ownerId: testing ? 'qa' : undefined,
    status: stage === 'done' ? 'completed' : testing ? 'in_progress' : 'pending', ready: false,
  }, {
    id: 'data', subject: '测试数据', description: '独立准备正常、空结果和跨月三组报表样本。',
    blockedBy: [], ownerId: 'qa', status: stage === 'work' ? 'in_progress' : 'completed',
  }]
}
