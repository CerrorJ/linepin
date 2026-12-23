import type { Task, WorkspaceSnapshot } from '@linepin/agent-team-kernel/protocol'
import { deliveryReviewView, taskRuns } from './task-run-history'
import { isAutonomousTeam, isFixedPlanTeam } from './team-progress'

/** 输入框的稳定 ID；“要求修改”只把焦点交给输入框，由输入框提交退回理由并重新执行。 */
export const composerInputId = (taskId: string) => `task-composer-${taskId}`

/**
 * 输入框在不同任务阶段的含义：
 * - revise：交付待决定，明确点击“要求修改并继续”并按退回理由新建 Run；
 * - continue：上次执行已结束，发送即在同一会话和工作目录里接着做，已完成的对话也一样；
 * - team：团队正在协作，消息先保存，负责人下次接手时带上；
 * - queue：执行中或未开始，发送只保存给下次执行（CLI 不支持中途插入输入）。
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
  queue: { placeholder: '补充要求，下次执行时带上', submit: '保存给下次' },
}
