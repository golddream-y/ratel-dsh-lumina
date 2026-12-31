// Both team views follow the same story. A reply can change a member's state
// without finishing a task, and a released task can remain unclaimed.
export function milestones(t) {
  return [
    [t('准备', 'Setup'), 'empty'],
    [t('委派', 'Assign'), 'first'],
    [t('执行', 'Build'), 'work'],
    [t('待处理', 'Review'), 'question'],
    [t('联调', 'Link'), 'ready'],
    [t('解除阻塞', 'Test'), 'testing'],
    [t('回传', 'Report'), 'done'],
  ]
}

// Each transition has a shared set of owners and states across languages.
// The localized entries supply the next action, headline and activity detail.
const moments = {
  empty: {
    chapter: 0, next: 'first', target: 'lead', activity: 'idle idle idle idle idle',
    zh: ['首项任务到达', '暂无共享任务', '团队已就绪，等待第一项分工。'],
    en: ['Add first task', 'No shared tasks yet', 'The team is ready for its first assignment.'],
  },
  first: {
    chapter: 1, next: 'work', target: 'api', activity: 'running running idle idle idle',
    zh: ['派发更多任务', '接口开发已接手', '先约定报表字段、日期范围和权限规则。'],
    en: ['Assign more tasks', 'API work has started', 'The developer is defining report fields, date ranges and access rules.'],
  },
  work: {
    chapter: 2, next: 'question', target: 'api', activity: 'running running idle running running',
    zh: ['查看待处理', '接口和数据并行准备', '测试数据可以独立准备。下载入口要等导出接口完成。'],
    en: ['Review question', 'API and test data in progress', 'QA can prepare test data in parallel. The download button needs the export API first.'],
  },
  question: {
    chapter: 3, next: 'answered', target: 'auth', activity: 'running running idle question idle',
    zh: ['模拟回应', '权限核对需要你的回应', '只读账号能否导出报表？确认规则后，接口开发还要完成校验。'],
    en: ['Simulate reply', 'Can read-only users export reports?', 'Confirm who can download the CSV so the developer can finish the access check.'],
  },
  answered: {
    chapter: 4, next: 'ready', target: 'api', activity: 'running running idle done idle',
    zh: ['接口完成', '已确认只读账号不可导出', '接口仍在开发，下载入口和导出验证仍需等待。'],
    en: ['Finish API', 'Read-only users cannot export', 'The API is still in development. Both the download button and export tests are waiting.'],
  },
  ready: {
    chapter: 4, next: 'claimed', target: 'ui', activity: 'running done idle done idle',
    zh: ['前端认领', '下载入口可认领', '接口已完成。下载入口尚未分配，导出验证还要等联调完成。'],
    en: ['Assign to UI', 'Download task ready to claim', 'The API is complete. The download button still needs an owner. QA can start once it works.'],
  },
  claimed: {
    chapter: 4, next: 'testing', target: 'ui', activity: 'running done running done idle',
    zh: ['联调完成', '下载入口正在联调', '已认领下载入口。联调完成后，回归测试才能验证导出结果。'],
    en: ['Finish integration', 'Connecting the download button', 'A developer has claimed the task. QA can check the CSV once the button is connected.'],
  },
  reopened: {
    chapter: 4, next: 'claimed', target: 'ui', activity: 'running idle running done idle',
    zh: ['重新完成接口', '接口已重开', '接口重新开放认领。下载入口仍在联调，负责人保持不变。'],
    en: ['Finish API again', 'API task reopened', 'The API task is available again. The same developer is still working on the download button.'],
  },
  testing: {
    chapter: 5, next: 'done', target: 'qa', activity: 'running done done done running',
    zh: ['验证通过', '回归测试已启动', '接口和入口均已完成。测试成员正在验证只读账号无法下载。'],
    en: ['Pass tests', 'Regression tests started', 'The API and button are ready. QA is checking that read-only users cannot download the file.'],
  },
  done: {
    chapter: 6, next: 'empty', target: 'qa', activity: 'running done done done done',
    zh: ['重新演示', '主 Agent 已收到测试结果', '回归测试通过。结果沿原分支返回，主 Agent 开始汇总。'],
    en: ['Restart', 'The lead has the test results', 'Regression tests passed. The results went back up the same branch for the lead to summarize.'],
  },
}

export function reportAt(stage, count, zh) {
  const moment = moments[stage]
  const { chapter, next, target, activity } = moment
  const [action, headline, summary] = zh ? moment.zh : moment.en
  const combined = count === 3
  const states = activity.split(' ')
  if (combined && states[2] === 'running') states[1] = 'running'
  return {
    stage, chapter, next, headline, summary, states,
    action: combined && stage === 'ready' ? (zh ? '认领下载入口' : 'Claim download') : action,
    target: combined && target === 'ui' ? 'api' : target,
    developer: combined ? 'api' : 'ui',
  }
}

export function sharedTasks({stage, developer}, t) {
  if (stage === 'empty') return []
  const released = ['ready', 'claimed', 'testing', 'done'].includes(stage)
  const claimed = ['claimed', 'reopened', 'testing', 'done'].includes(stage)
  const testing = stage === 'testing' || stage === 'done'
  const api = {
    id: 'export', subject: t('导出接口', 'Export API'),
    description: t('定义导出接口，约定日期范围、CSV 字段和权限校验规则。', 'Define the export API, including date ranges, CSV columns and access checks.'),
    blockedBy: [], ownerId: stage === 'reopened' ? undefined : 'api',
    status: stage === 'reopened' ? 'pending' : released ? 'completed' : 'in_progress',
    ready: stage === 'reopened',
  }
  if (stage === 'first') return [api]
  return [api, {
    id: 'download', subject: t('下载入口', 'Download'),
    description: t('联调报表页的下载按钮，处理加载和导出失败状态。', 'Connect the download button on the reports page and handle loading and export errors.'),
    blockedBy: ['export'], ownerId: claimed ? developer : undefined,
    status: testing ? 'completed' : claimed ? 'in_progress' : 'pending', ready: released && !claimed,
  }, {
    id: 'test', subject: t('验证结果', 'Verify CSV'),
    description: t('核对导出的日期范围、字段顺序和只读账号的下载限制。', 'Check the date range and column order, and confirm that read-only accounts cannot download files.'),
    blockedBy: ['export', 'download'], ownerId: testing ? 'qa' : undefined,
    status: stage === 'done' ? 'completed' : testing ? 'in_progress' : 'pending', ready: false,
  }, {
    id: 'data', subject: t('测试数据', 'Test data'),
    description: t('独立准备正常、空结果和跨月三组报表样本。', 'Prepare three independent samples covering normal results, empty results and a date range spanning two months.'),
    blockedBy: [], ownerId: 'qa', status: stage === 'work' ? 'in_progress' : 'completed',
  }]
}
