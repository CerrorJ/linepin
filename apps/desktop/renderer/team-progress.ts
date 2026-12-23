import type { Delivery, Run, Task, WorkspaceSnapshot } from '@linepin/agent-team-kernel/protocol'

/** 升级前的团队任务按固定步骤执行、逐步人工验收；新团队由主理人自主协作，没有这套规则。 */
export const isFixedPlanTeam = (task: Pick<Task, 'purpose' | 'collaboration'>): boolean =>
  task.purpose === 'team_parent' && !task.collaboration

export const isAutonomousTeam = (task: Pick<Task, 'purpose' | 'collaboration'>): boolean =>
  task.purpose === 'team_parent' && Boolean(task.collaboration)

export interface TeamStep {
  task: Task
  run: Run | undefined
  delivery: Delivery | undefined
}

type TeamState = Pick<WorkspaceSnapshot, 'tasks' | 'runs' | 'deliveries'>

/** 主理人派出的每次子任务，按派活顺序排列；同一成员可以出现多次。 */
export const teamSteps = (state: TeamState, taskId: string): TeamStep[] =>
  state.tasks
    .filter((task) => task.parentTaskId === taskId)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    .map((task) => {
      const run = latestRun(state.runs, task.id)
      const delivery = run && state.deliveries.filter((item) => item.runId === run.id).at(-1)
      return { task, run, delivery }
    })

const latestRun = (runs: Run[], taskId: string): Run | undefined =>
  runs
    .filter((run) => run.taskId === taskId)
    .reduce<Run | undefined>(
      (latest, run) => (!latest || latest.attempt < run.attempt ? run : latest),
      undefined,
    )

export type TeamReview = 'reviewed' | 'outdated' | 'none'

/**
 * 团队内部是否真的有人复核过最终内容，只依据派活记录判断，不推断质量。
 * 复核之后又有可写成员执行过，就不能再称为“已复核”。
 */
export const teamReview = (steps: TeamStep[], leadRunId: string): TeamReview => {
  const current = steps.filter((step) => step.task.dispatch?.leadRunId === leadRunId)
  const reviewed = current
    .map((step) => Boolean(step.task.dispatch?.review) && step.task.status === 'done')
    .lastIndexOf(true)
  if (reviewed < 0) return 'none'
  const changedAfter = current
    .slice(reviewed + 1)
    .some(
      (step) =>
        !step.task.dispatch?.review && step.run?.roleSnapshot.permission === 'workspace-write',
    )
  return changedAfter ? 'outdated' : 'reviewed'
}

export const teamReviewLabels: Record<TeamReview, string> = {
  reviewed: '已复核',
  outdated: '复核后又有改动',
  none: '未安排复核',
}
