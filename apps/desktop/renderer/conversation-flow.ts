import type { Run, WorkspaceSnapshot } from '@linepin/agent-team-kernel/protocol'
import { taskRuns } from './task-run-history'
import { teamSteps, type TeamStep } from './team-progress'

/** 同一个 CLI 连续执行的一段；切换 CLI 即开始下一段，与对话里的交接分隔线一致。 */
export interface FlowSegment {
  first: Run
  last: Run
  /** 这一段里派给成员的子任务，按派活顺序排列。 */
  steps: TeamStep[]
}

export interface ConversationFlow {
  segments: FlowSegment[]
  /** 升级前的固定分工没有负责人自己的执行，子任务直接列在对话下面。 */
  steps: TeamStep[]
}

type FlowState = Pick<WorkspaceSnapshot, 'tasks' | 'runs' | 'deliveries'>

/** 一段对话的交接流程：CLI 之间的换手与派给成员的子任务。从未交接时返回 undefined。 */
export const conversationFlow = (
  state: FlowState,
  taskId: string,
): ConversationFlow | undefined => {
  const steps = teamSteps(state, taskId)
  const runs = taskRuns(state, taskId)
  const groups = groupByCli(runs)
  if (groups.length < 2 && !steps.length) return undefined
  const leads = new Set(runs.map((run) => run.id))
  const leadOf = ({ task }: TeamStep) => task.dispatch?.leadRunId ?? ''
  return {
    segments: groups.map((group) => ({
      first: group[0]!,
      last: group.at(-1)!,
      steps: steps.filter((step) => group.some((run) => run.id === leadOf(step))),
    })),
    steps: steps.filter((step) => !leads.has(leadOf(step))),
  }
}

const groupByCli = (runs: Run[]): Run[][] => {
  const groups: Run[][] = []
  for (const run of runs) {
    const current = groups.at(-1)
    if (current && current[0]!.roleSnapshot.cli === run.roleSnapshot.cli) current.push(run)
    else groups.push([run])
  }
  return groups
}
