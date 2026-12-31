import type { Task, WorkspaceSnapshot } from '@linepin/agent-team-kernel/protocol'
import { hasComposer } from './composer-mode'
import { taskRuns } from './task-run-history'

export interface CompactCommand {
  instructions?: string
}

/** 与 CLI 相同的写法：`/compact`，后面可以写希望保留的重点。 */
export const compactCommand = (text: string): CompactCommand | undefined => {
  const match = /^\/compact(?:\s+([\s\S]*))?$/.exec(text.trim())
  if (!match) return undefined
  const instructions = match[1]?.trim()
  return instructions ? { instructions } : {}
}

export const isCompacting = (task: Pick<Task, 'compaction'>): boolean =>
  task.compaction?.status === 'running'

/** 只有空闲且执行过的对话才有可整理的 CLI 会话；会话是否真的存在由内核核对。 */
export const canCompact = (task: Task, state: Pick<WorkspaceSnapshot, 'runs'>): boolean =>
  hasComposer(task) &&
  !isCompacting(task) &&
  taskRuns(state, task.id).at(-1)?.roleSnapshot?.cli !== 'agy' &&
  task.status !== 'in_progress' &&
  taskRuns(state, task.id).at(-1)?.processState === 'confirmed_ended'

/** 整理结果只有一句话；失败时说明对话没有受影响。进行中的提示由输入框显示。 */
export const compactionText = ({ compaction }: Pick<Task, 'compaction'>): string => {
  if (!compaction || compaction.status === 'running') return ''
  if (compaction.status === 'succeeded') return '已整理上下文，接着说即可。'
  if (compaction.status === 'skipped') return '内容还不多，不需要整理。'
  return compaction.code === 'COMPACTION_INTERRUPTED'
    ? '应用退出，整理被中断。对话内容没有变化。'
    : '整理没有完成，可以稍后重试。对话内容没有变化。'
}
