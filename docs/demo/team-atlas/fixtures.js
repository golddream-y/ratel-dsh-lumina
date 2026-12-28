// Local, deterministic examples. The optional parent is used only in the nested scene.
const core = [
  ['repo-map', '梳理报表模块与导出入口', 'Map the reporting modules and export entry points'],
  ['vendor-scan', '核对表格写入库的依赖与许可', 'Check spreadsheet dependencies and licenses', 'repo-map'],
  ['docs-index', '整理导出指南与示例索引', 'Index export guides and examples'],
  ['gates-scout', '检查发布门禁与回归结果', 'Check release gates and regression results'],
  ['export-api', '定义异步导出接口', 'Define the asynchronous export API'],
  ['panel-kit', '联调日期选择与下载面板', 'Connect date filters to the download panel', 'repo-map'],
  ['file-cache', '验证临时文件的过期清理', 'Verify cleanup of expired files', 'vendor-scan'],
  ['role-audit', '核查跨工作区的下载权限', 'Audit download access across workspaces', 'gates-scout'],
  ['help-copy', '补充下载失败的排查步骤', 'Document how to troubleshoot failed downloads', 'docs-index'],
  ['queue-watch', '跟踪批量导出队列的重试', 'Trace retries in the batch export queue', 'export-api'],
]

// Ten report owners, each with thirteen distinct checks. Interleave the checks
// so the smaller teams have a mix of assignments rather than a single department.
const reports = [
  ['sales', '销售', 'sales', 'export-api'],
  ['refund', '退款', 'refund', 'gates-scout'],
  ['stock', '库存', 'stock', 'panel-kit'],
  ['invoice', '发票', 'invoice', 'docs-index'],
  ['orders', '订单', 'order', 'queue-watch'],
  ['margin', '毛利', 'margin', 'repo-map'],
  ['freight', '运费', 'freight', 'file-cache'],
  ['returns', '退货', 'returns', 'help-copy'],
  ['payout', '结算', 'payout', 'role-audit'],
  ['promo', '促销', 'promotion', 'vendor-scan'],
]
const checks = [
  ['schema', '核对#表的字段类型', 'Check # column types'],
  ['totals', '对账#表的分组小计', 'Reconcile subtotals in the # report'],
  ['mask', '复查#表的敏感列脱敏', 'Review redaction in the # report'],
  ['range', '验证#表的跨月筛选', 'Test month boundaries in # filters'],
  ['csv', '校验#表的 CSV 转义', 'Check CSV escaping in # rows'],
  ['preview', '比对#预览与下载内容', 'Compare the # preview with its download'],
  ['empty', '检查#表没有数据时的提示', 'Check empty states for # exports'],
  ['locale', '核对#表的双语列名', 'Verify translated # headers'],
  ['batch', '压测#报表的批量导出', 'Load test batch # exports'],
  ['xlsx', '复核#工作簿的数字格式', 'Review number formats in the # workbook'],
  ['retry', '复现#导出中断后的重试', 'Test retries for interrupted # exports'],
  ['sample', '制作#报表的示例数据', 'Prepare sample data for the # report'],
  ['diff', '对比新旧#报表的行数', 'Compare row counts across # report versions'],
]
const entries = [...core]
for (const [key, zh, en, parent] of reports) {
  entries.push([key + '-report', '接入' + zh + '报表导出', 'Integrate the ' + en + ' report export', parent])
}
for (let round = 0; round < checks.length; round++) {
  reports.forEach(([key, zh, en], i) => {
    const [suffix, taskZh, taskEn] = checks[(round + i) % checks.length]
    entries.push([key + '-' + suffix, taskZh.replace('#', zh), taskEn.replace('#', en), key + '-report'])
  })
}

const mixedRunning = new Set([0, 1, 4, 7, 26, 32, 58, 77, 102, 136])
function statusOf(index, scenario, count) {
  if (scenario === 'all') return 'running'
  if (scenario === 'idle') return 'done'
  if (scenario === 'restart') return [1, 2, count < 5 ? 0 : 4].includes(index) ? 'running' : 'done'
  if (index === 6 || index === 43) return 'failed'
  if (mixedRunning.has(index)) return 'running'
  return index % 7 === 5 ? 'idle' : 'done'
}

export function makeMembers(count, scenario = 'mixed', locale = 'zh', nested = scenario === 'nested') {
  const zh = locale !== 'en'
  const lead = {
    id: 'lead',
    name: zh ? '主 Agent' : 'Lead agent',
    description: zh ? '协调报表导出功能的发布' : 'Coordinate the report export release',
    status: scenario === 'idle' || scenario === 'restart' ? 'idle' : 'running',
  }
  const children = entries.slice(0, count).map(([id, taskZh, taskEn, parent], i) => ({
    id,
    parentId: nested && parent ? parent : lead.id,
    name: id === 'sales-report' || id === 'refund-report' ? 'schema-check' : id,
    description: zh ? taskZh : taskEn,
    status: statusOf(i, scenario, count),
  }))
  return [lead, ...children]
}
