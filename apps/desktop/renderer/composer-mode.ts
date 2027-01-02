import type { Run, Task, WorkspaceSnapshot } from '@linepin/agent-team-kernel/protocol'
import { deliveryReviewView, taskRuns } from './task-run-history'
import { isAutonomousTeam, isFixedPlanTeam } from './team-progress'

/** 输入框的稳定 ID。 */
export const composerInputId = (taskId: string) => `task-composer-${taskId}`

/**
 * 输入框在不同任务阶段的含义：
 * - revise：交付待决定，点发送才提交退回理由并新建 Run，回车只换行；
 * - continue：上次执行已结束，发送即在同一会话和工作目录里接着做，已完成的对话也一样；
 * - team：团队正在协作，消息先保存，负责人下次接手时带上；
 * - queue：执行中或未开始。执行中发送只保存给下次执行（CLI 不支持中途插入输入），未开始时发送即开始。
 */
export type ComposerMode = 'revise' | 'continue' | 'team' | 'queue'

/** 成员子任务由负责人安排，用户在所属团队对话里说话；升级前的固定分工按原方式处理。 */
export const hasComposer = (task: Task): boolean => {
  if (task.purpose === 'role_trial' || task.dispatch || isFixedPlanTeam(task)) return false
  return !(task.status === 'done' && task.parentTaskId)
}

export const composerMode = (task: Task, state: WorkspaceSnapshot): ComposerMode => {
  const run = taskRuns(state, task.id).at(-1)
  if (run && deliveryReviewView(state, run).offerDecision) return 'revise'
  const ended = run?.processState === 'confirmed_ended' && run.status !== 'waiting_team'
  if (ended && (task.status === 'ready' || task.status === 'done')) return 'continue'
  return run && isAutonomousTeam(task) ? 'team' : 'queue'
}

export const composerCopy: Record<ComposerMode, { placeholder: string; submit: string }> = {
  revise: { placeholder: '说明要修改什么', submit: '要求修改并继续' },
  continue: { placeholder: '接着说，会沿用之前的上下文和改动', submit: '发送' },
  team: { placeholder: '补充要求，负责人下次接手时带上', submit: '发送给负责人' },
  queue: { placeholder: '补充要求，下次执行时带上', submit: '发送' },
}

const activeStatuses: Run['status'][] = [
  'queued',
  'preparing',
  'running',
  'waiting_input',
  'waiting_approval',
  'waiting_team',
]

/** 进程状态不明的执行要先由用户核对，不能当作可以停止。 */
export const canStop = (run: Run | undefined): run is Run =>
  Boolean(run) && run!.processState !== 'uncertain' && activeStatuses.includes(run!.status)

/** 开始、重试和带上补充继续是同一个动作；按上次执行的结果说明会发生什么。 */
export const startLabel = (run: Run | undefined) => {
  if (!run) return '开始执行'
  return run.status === 'succeeded' ? '带上补充继续' : '重新执行'
}

/** 不写内容也能直接发送时，说明点下去会做什么。 */
export const startPlaceholder = (run: Run | undefined): string => {
  if (!run) return '点发送开始执行，也可以先补充要求'
  return run.status === 'succeeded'
    ? '点发送带上补充继续，也可以接着说'
    : '点发送重新执行，也可以补充要求'
}
