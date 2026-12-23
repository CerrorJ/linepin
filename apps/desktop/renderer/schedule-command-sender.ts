import type { BusinessCommand } from '@linepin/agent-team-kernel/protocol'
import { workflow } from './desktop-api'

type ScheduleCommand = Extract<
  BusinessCommand,
  { type: 'schedule.save' | 'schedule.setStatus' | 'schedule.run' | 'schedule.delete' }
>

export const isScheduleCommand = (command: BusinessCommand): command is ScheduleCommand =>
  command.type.startsWith('schedule.')

export const sendScheduleCommand = (command: ScheduleCommand, key: string): Promise<unknown> => {
  const api = workflow()
  switch (command.type) {
    case 'schedule.save':
      return api.saveSchedule({ key, input: command })
    case 'schedule.setStatus':
      return api.setScheduleStatus({ key, input: command })
    case 'schedule.run':
      return api.runSchedule({ key, input: command })
    case 'schedule.delete':
      return api.deleteSchedule({ key, input: command })
  }
}
