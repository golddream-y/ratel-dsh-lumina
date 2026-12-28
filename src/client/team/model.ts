// Structural, read-only subset of the DSH 0.3 session, catalog and task projections.
// The host owns the data. No client packages are loaded from the plugin factory.
export interface TeamMember {
  id: string
  parentId?: string
  name: string
  status: 'running' | 'idle' | 'done' | 'unknown' | 'failed' | 'approval' | 'question' | 'review' | 'continued'
  description?: string
  external?: boolean
}

export interface TeamTask {
  id: string
  subject: string
  description?: string
  status: 'pending' | 'completed' | 'in_progress'
  ownerId?: string
  ownerName?: string
  blockedBy: readonly string[]
  ready?: boolean
}

export interface TeamProjection {
  enabled: boolean
  tasks: readonly (TeamTask | { status: 'deleted' })[]
  failure?: string
}

export interface Child {
  id: string
  mode: 'one-shot' | 'continuable' | 'unknown' | 'external'
  name?: string
  label?: string
}
export interface SessionList {
  phase: string
  byId: Readonly<Record<string, {
    parentId?: string
    origin?: string
    title?: string
    displayTitle?: string
    running?: boolean
    formatStatus?: string
    projectionValues?: { subagentTiming?: { lastTurnCompleted?: boolean } }
  }>>
  projectionsBySession: Readonly<Record<string, {
    state: string
    values: { subagentCatalog?: readonly Child[]; agentTeam?: TeamProjection }
  }>>
}
export interface Request {
  kind: string
  key?: string
  sessionId?: string
  answerable?: boolean
  review?: unknown
  getSnapshot?(): { state: string; closed: boolean; channel: string }
  subscribe?(listener: () => void): () => void
}
export interface SessionStatus {
  running?: boolean
  pendingInteraction?: Request
  completionFailed?: boolean
}
export type Statuses = ReadonlyMap<string, SessionStatus>
export type Address = { childSessionId: string; parentSessionId: string; mode: Exclude<Child['mode'], 'external'> }

export function visibleTasks(team: TeamProjection): TeamTask[] {
  return team.tasks.filter((task): task is TeamTask => task.status !== 'deleted')
}

export function requestStatus(request?: Request): TeamMember['status'] | undefined {
  if (!request || request.review !== undefined) return
  if (request.kind === 'approval') return request.answerable ? 'approval' : undefined
  if (request.kind !== 'plan-review' && request.kind !== 'question') return
  const card = request.getSnapshot?.()
  if (!card || card.closed) return
  if (card.state === 'continued' && card.channel === 'rpc') return 'continued'
  if (card.state === 'open' && card.channel === 'waterfall') return request.kind === 'question' ? 'question' : 'review'
}

function statusOf(id: string, list: SessionList, statuses: Statuses): TeamMember['status'] {
  const status = statuses.get(id)
  const summary = list.byId[id]
  const running = status?.running ?? summary?.running
  if (running) return 'running'
  if (status?.completionFailed) return 'failed'
  if (summary?.projectionValues?.subagentTiming?.lastTurnCompleted) return 'done'
  return running === false ? 'idle' : 'unknown'
}

export function roster(
  root: string, direct: readonly Child[] | undefined, list: SessionList, statuses: Statuses,
  request: TeamMember['status'] | undefined, zh: boolean,
) {
  const members: TeamMember[] = [{
    id: root, name: zh ? '主 Agent' : 'Lead agent', status: request ?? statusOf(root, list, statuses),
  }]
  const addresses = new Map<string, Address>()
  const visited = new Set([root])
  const missing: string[] = []
  const failed: string[] = []
  let partial = direct === undefined
  // Iterate without recursion. Only descendants reachable from this root are eligible.
  for (const parent of members) {
    if (parent.external || (parent.id !== root && !addresses.has(parent.id))) continue
    const catalog = parent.id === root ? direct : list.projectionsBySession[parent.id]?.values.subagentCatalog
    for (const child of catalog ?? []) {
      if (!child.id || visited.has(child.id)) continue
      visited.add(child.id)
      const external = child.mode === 'external'
      const summary = external ? undefined : list.byId[child.id]
      const snapshot = list.projectionsBySession[child.id]
      const parentConflict = summary?.parentId !== undefined && summary.parentId !== parent.id
      const inaccessible = summary?.formatStatus === 'migration-required' || snapshot?.state === 'migration-required'
        || parentConflict
      const unavailable = inaccessible || snapshot?.state === 'error'
      const name = child.name || child.label || summary?.title || (external ? (zh ? '外部任务' : 'External task') : 'Agent')
      members.push({
        id: child.id, name, parentId: parentConflict ? undefined : parent.id, external: external || unavailable,
        status: external || unavailable ? 'unknown' : statusOf(child.id, list, statuses),
        description: child.label !== name ? child.label : undefined,
      })
      if (child.mode === 'external') continue
      if (!inaccessible && snapshot?.state === 'error') failed.push(child.id)
      if (unavailable) { partial = true; continue }
      addresses.set(child.id, { parentSessionId: parent.id, childSessionId: child.id, mode: child.mode })
      if (!snapshot?.values.subagentCatalog) {
        partial = true
        if (!snapshot || snapshot.state === 'idle') missing.push(child.id)
      }
    }
  }
  return { members, addresses, partial, missing, failed }
}

export function resourceAddress(address: Address): string {
  const query = new URLSearchParams({ parent: address.parentSessionId, mode: address.mode })
  return 'dsh-resource://subagentchat/session/' + encodeURIComponent(address.childSessionId) + '?' + query
}
