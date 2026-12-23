import type {
  Delivery,
  Run,
  Task,
  TaskSupplement,
  WorkspaceSnapshot,
} from '@linepin/agent-team-kernel/protocol'
import { runDelivery, taskRuns } from './task-run-history'

export interface ConversationTurn {
  run: Run
  /** 这次执行首次带上的消息；续接时内核快照会累积，这里只取新增部分。 */
  notes: TaskSupplement[]
  /** 本次执行依据的退回理由；连续重试沿用同一理由时只显示一次。 */
  feedback: string
  delivery: Delivery | undefined
}

/** 按执行顺序还原整段对话；只投影权威快照，不推断未保存的内容。 */
export const conversationTurns = (
  state: Pick<WorkspaceSnapshot, 'runs' | 'deliveries'>,
  task: Pick<Task, 'id' | 'supplements'>,
): { turns: ConversationTurn[]; pending: TaskSupplement[] } => {
  const shown = new Set<string>()
  let previousFeedback = ''
  const turns = taskRuns(state, task.id).map((run) => {
    const notes = (run.supplementSnapshot ?? []).filter((note) => !shown.has(note.id))
    for (const note of notes) shown.add(note.id)
    const feedback = run.feedbackSnapshot ?? ''
    const turn = {
      run,
      notes,
      feedback: feedback === previousFeedback ? '' : feedback,
      delivery: runDelivery(state, run.id),
    }
    previousFeedback = feedback
    return turn
  })
  return { turns, pending: (task.supplements ?? []).filter((note) => !shown.has(note.id)) }
}
