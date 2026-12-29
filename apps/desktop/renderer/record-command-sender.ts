import type { BusinessCommand } from '@linepin/agent-team-kernel/protocol'
import { workflow } from './desktop-api'

type RecordCommand = Extract<
  BusinessCommand,
  { type: 'delivery.merge' | 'task.releaseWorkspace' | 'task.rename' }
>

export const isRecordCommand = (command: BusinessCommand): command is RecordCommand =>
  ['delivery.merge', 'task.releaseWorkspace', 'task.rename'].includes(command.type)

export const sendRecordCommand = (command: RecordCommand, key: string): Promise<unknown> => {
  const api = workflow()
  switch (command.type) {
    case 'delivery.merge':
      return api.mergeDelivery({ key, input: command })
    case 'task.releaseWorkspace':
      return api.releaseWorkspace({ key, input: command })
    case 'task.rename':
      return api.renameTask({ key, input: command })
  }
}
