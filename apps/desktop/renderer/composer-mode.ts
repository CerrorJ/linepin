import type { Task, WorkspaceSnapshot } from '@linepin/agent-team-kernel/protocol'
import { deliveryReviewView, taskRuns } from './task-run-history'

/** 输入框的稳定 ID；“要求修改”只把焦点交给输入框，由输入框提交退回理由并重新执行。 */
export const composerInputId = (taskId: string) => `task-composer-${taskId}`

/**
 * 输入框在不同任务阶段的含义：
 * - revise：交付待决定，明确点击“要求修改并重新执行”并按退回理由新建 Run；
 * - retry：上次执行已结束且可再次执行，发送即保存补充并重新执行；
 * - queue：执行中或未开始，发送只保存给下次执行（CLI 不支持中途插入输入）。
 */
export type ComposerMode = 'revise' | 'retry' | 'queue'

export const composerMode = (task: Task, state: WorkspaceSnapshot): ComposerMode => {
  const run = taskRuns(state, task.id).at(-1)
  if (run && deliveryReviewView(state, run).offerDecision) return 'revise'
  if (run && task.status === 'ready' && run.processState === 'confirmed_ended') return 'retry'
  return 'queue'
}

export const composerCopy: Record<ComposerMode, { placeholder: string; submit: string }> = {
  revise: { placeholder: '说明要修改什么', submit: '要求修改并重新执行' },
  retry: { placeholder: '补充说明后重新执行', submit: '发送并重新执行' },
  queue: { placeholder: '补充要求，下次执行时带上', submit: '保存给下次' },
}
