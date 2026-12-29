import type { Run, WorkspaceSnapshot } from '@linepin/agent-team-kernel/protocol'

export const usagePeriods = ['今天', '近 7 天', '本月', '全部时间'] as const
export type UsagePeriod = (typeof usagePeriods)[number]

export interface UsageSummary {
  total: number
  /** 已回报用量的执行次数。 */
  runs: number
  /** CLI 没有回报，或无法从累计值中分出本次用量的执行次数。 */
  unknown: number
  clis: [string, number][]
  projects: [string, number][]
}

type State = Pick<WorkspaceSnapshot, 'runs'>

/**
 * Codex 续接时回报整段会话的累计值，要减去同一会话里上一次的数字；
 * 接着历史会话的首次执行分不出之前的部分，返回 undefined，不猜测。
 */
const runTokens = (run: Run, runs: Map<string, Run>): number | undefined => {
  const total = run.usage?.totalTokens
  if (total === undefined || run.roleSnapshot.cli !== 'codex') return total
  const before = tokensBefore(run, runs)
  if (before === undefined) return undefined
  // 会话被 CLI 重建时累计值会变小，此时数字就是本次的。
  return total >= before ? total - before : total
}

/** 沿同一会话往前找最近一次有数字的执行；会话从这里开始时为 0。 */
const tokensBefore = (run: Run, runs: Map<string, Run>): number | undefined => {
  if (!run.resume?.sessionId) return run.historySessionId ? undefined : 0
  const source = runs.get(run.resume.sourceRunId)
  return source && (source.usage?.totalTokens ?? tokensBefore(source, runs))
}

/** 日期按本机时区计算，与用户看到的日历一致。 */
export const periodStart = (period: UsagePeriod, now: Date): Date => {
  const [year, month, day] = [now.getFullYear(), now.getMonth(), now.getDate()]
  if (period === '今天') return new Date(year, month, day)
  if (period === '近 7 天') return new Date(year, month, day - 6)
  return period === '本月' ? new Date(year, month, 1) : new Date(0)
}

export const usageSummary = (state: State, period: UsagePeriod, now: Date): UsageSummary => {
  const start = periodStart(period, now).getTime()
  const all = new Map(state.runs.map((run) => [run.id, run]))
  const clis = new Map<string, number>()
  const projects = new Map<string, number>()
  const summary = { total: 0, runs: 0, unknown: 0 }
  for (const run of state.runs) {
    if (!run.startedAt || new Date(run.startedAt).getTime() < start) continue
    const tokens = runTokens(run, all)
    if (tokens === undefined) {
      if (run.endedAt) summary.unknown++
      continue
    }
    summary.total += tokens
    summary.runs++
    clis.set(run.roleSnapshot.cli, (clis.get(run.roleSnapshot.cli) ?? 0) + tokens)
    projects.set(run.projectId, (projects.get(run.projectId) ?? 0) + tokens)
  }
  return { ...summary, clis: descending(clis), projects: descending(projects) }
}

const descending = (values: Map<string, number>) =>
  [...values].sort((left, right) => right[1] - left[1])
