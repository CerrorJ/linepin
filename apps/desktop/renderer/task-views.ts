import type { Task, Run, HumanRequest } from '@linepin/agent-team-kernel/protocol'
import { isFixedPlanTeam } from './team-progress'

export type TaskView = 'all' | 'running' | 'pending' | 'done'
type Activity = Pick<Run, 'taskId' | 'attempt' | 'status' | 'processState'>
const active = new Set<Run['status']>([
  'queued',
  'preparing',
  'running',
  'waiting_team',
  'stopping',
])
const recovery = new Set<Run['status']>(['failed', 'interrupted'])

export const runNeedsRecovery = (run: Pick<Run, 'status' | 'processState'> | undefined) =>
  !!run && (run.processState === 'uncertain' || recovery.has(run.status))

/** 只将权威快照投影为筛选分组；等待决定或进程不确定不冒充正在执行。 */
export const taskGroups = (state: {
  tasks: Task[]
  runs: Activity[]
  humanRequests: Pick<HumanRequest, 'taskId' | 'status'>[]
}): Record<TaskView, Task[]> => {
  const groups: Record<TaskView, Task[]> = { all: [], running: [], pending: [], done: [] }
  const runs = latestRuns(state.runs)
  const pending = new Set(
    state.humanRequests.filter((item) => item.status === 'pending').map((item) => item.taskId),
  )
  const tasks = state.tasks.filter((item) => !item.archivedAt && item.purpose !== 'role_trial')
  const views = new Map(tasks.map((task) => [task.id, taskView(task, runs.get(task.id), pending)]))
  for (const task of tasks) {
    groups.all.push(task)
    const own = views.get(task.id)!
    const view =
      isFixedPlanTeam(task) && task.status === 'in_progress' ? teamView(task.id, tasks, views) : own
    // 决定归属于具体成员时只列该成员一条，不再重复列出所属团队。
    if (awaitsMember(task, own, { tasks, views })) continue
    if (view !== 'all') groups[view].push(task)
  }
  return groups
}

/** 协作中的成员提问或审批由该成员承载；主理人自身也需要处理时两条都列。 */
const awaitsMember = (
  task: Task,
  own: TaskView,
  { tasks, views }: { tasks: Task[]; views: Map<string, TaskView> },
): boolean =>
  task.purpose === 'team_parent' &&
  (isFixedPlanTeam(task) || (task.status === 'in_progress' && own !== 'pending')) &&
  tasks.some((child) => child.parentTaskId === task.id && views.get(child.id) === 'pending')

/** 仅用于升级前的固定分工：父任务没有独立Run；人工处理优先于活动子任务，全停止/失败时不谎报正在执行。 */
const teamView = (id: string, tasks: Task[], views: Map<string, TaskView>): TaskView => {
  const children = tasks
    .filter((task) => task.parentTaskId === id)
    .map((task) => views.get(task.id))
  if (children.includes('pending')) return 'pending'
  if (children.includes('running')) return 'running'
  return 'all'
}

/** 成员失败会交回负责人处理，不找用户；提问、审批和状态未知仍要用户处理。 */
const returnsToLead = (task: Task, run: Activity | undefined): boolean =>
  !!task.dispatch && !!run && recovery.has(run.status) && run.processState !== 'uncertain'

const taskView = (task: Task, run: Activity | undefined, pending: Set<string>): TaskView => {
  if (task.status === 'done') return 'done'
  if (returnsToLead(task, run)) return 'all'
  if (task.status === 'in_review' || pending.has(task.id) || runNeedsRecovery(run)) return 'pending'
  if (task.status === 'in_progress' && run && active.has(run.status)) return 'running'
  return 'all'
}

const latestRuns = (runs: Activity[]): Map<string, Activity> => {
  const latest = new Map<string, Activity>()
  for (const run of runs) {
    const previous = latest.get(run.taskId)
    if (!previous || previous.attempt < run.attempt) latest.set(run.taskId, run)
  }
  return latest
}
