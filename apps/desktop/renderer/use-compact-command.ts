import type { FormEvent } from 'react'
import type { Task, WorkspaceSnapshot } from '@linepin/agent-team-kernel/protocol'
import { canCompact, isCompacting, type CompactCommand } from './compaction'
import type { ExecutorCli } from './default-executors'
import type { WorkspaceActions } from './use-workspace'

/** 输入框里的 /compact：不作为消息发送，也不记录退回；整理期间说明为什么暂时不能发送。 */
export const useCompactCommand = ({
  task,
  state,
  actions,
  cli,
}: {
  task: Task
  state: WorkspaceSnapshot
  actions: WorkspaceActions
  cli: ExecutorCli | undefined
}) => {
  const available = cli !== 'agy' && canCompact(task, state)
  const submit = async (
    event: FormEvent<HTMLFormElement>,
    command: CompactCommand,
    done: () => void,
  ) => {
    event.preventDefault()
    if (!available || actions.busy) return
    const receipt = await actions.execute({
      type: 'task.compact',
      taskId: task.id,
      expectedVersion: task.version,
      ...command,
    })
    if (receipt) done()
  }
  const note = (command: CompactCommand | undefined): string => {
    if (isCompacting(task)) return '正在整理上下文，完成后就能继续发送。'
    if (!command) return ''
    if (cli === 'agy') return 'Antigravity 暂不支持整理上下文。'
    if (!available) return '执行结束后才能整理上下文。'
    return command.instructions && cli === 'codex'
      ? 'Codex 按自己的方式整理，不参考这里的要求。'
      : ''
  }
  return { available, submit, note }
}
