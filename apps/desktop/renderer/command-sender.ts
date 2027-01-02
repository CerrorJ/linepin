import type { BusinessCommand } from '@linepin/agent-team-kernel/protocol'
import { workflow } from './desktop-api'
import { isScheduleCommand, sendScheduleCommand } from './schedule-command-sender'
import { isRecordCommand, sendRecordCommand } from './record-command-sender'
import { isSkillCommand, sendSkillCommand } from './skill-command-sender'

type ConfigurationOrDecisionCommand = Extract<
  BusinessCommand,
  {
    type:
      | 'role.save'
      | 'role.copy'
      | 'model.save'
      | 'requirement.save'
      | 'team.save'
      | 'project.create'
      | 'project.configure'
      | 'project.confirmDirectory'
      | 'project.ensureDefault'
      | 'task.updateRunInput'
      | 'human.resolve'
      | 'feishu.save'
      | 'skill.source.save'
      | 'skill.import'
      | 'skill.activate'
      | 'skill.uninstall'
      | 'schedule.save'
      | 'schedule.setStatus'
      | 'schedule.run'
      | 'schedule.delete'
      | 'delivery.merge'
      | 'task.releaseWorkspace'
      | 'task.rename'
  }
>
export const sendCommand = (command: BusinessCommand, key: string): Promise<unknown> => {
  if (isSkillCommand(command)) return sendSkillCommand(command, key)
  if (isScheduleCommand(command)) return sendScheduleCommand(command, key)
  if (isRecordCommand(command)) return sendRecordCommand(command, key)
  if (isProductConfiguration(command)) return sendProductConfiguration(command, key)
  const api = workflow()
  switch (command.type) {
    case 'role.save':
      return api.saveRole({ key, input: command })
    case 'role.copy':
      return api.copyRole({ key, input: command })
    case 'human.resolve':
      return api.resolveHuman({ key, input: command })
    case 'task.updateRunInput':
      return api.updateTaskRunInput({ key, input: command })
    case 'feishu.save':
      return api.saveFeishu({ key, input: command })
    default:
      return sendExecution(command, key)
  }
}

type ProductConfiguration = Extract<
  BusinessCommand,
  {
    type:
      | 'model.save'
      | 'requirement.save'
      | 'team.save'
      | 'project.create'
      | 'project.configure'
      | 'project.confirmDirectory'
      | 'project.ensureDefault'
  }
>

const isProductConfiguration = (command: BusinessCommand): command is ProductConfiguration =>
  [
    'model.save',
    'requirement.save',
    'team.save',
    'project.create',
    'project.configure',
    'project.confirmDirectory',
    'project.ensureDefault',
  ].includes(command.type)

const sendProductConfiguration = (command: ProductConfiguration, key: string): Promise<unknown> => {
  const api = workflow()
  switch (command.type) {
    case 'model.save':
      return api.saveModel({ key, input: command })
    case 'requirement.save':
      return api.saveRequirement({ key, input: command })
    case 'team.save':
      return api.saveTeam({ key, input: command })
    case 'project.configure':
      return api.configureProject({ key, input: command })
    case 'project.confirmDirectory':
      return api.confirmProjectDirectory({ key, input: command })
    case 'project.ensureDefault':
      return api.ensureDefaultProject({ key, input: command })
    case 'project.create':
      throw new Error('项目目录须从系统对话框选择')
  }
}

const sendExecution = (
  command: Exclude<BusinessCommand, ConfigurationOrDecisionCommand>,
  key: string,
): Promise<unknown> => {
  if (isRoleLifecycle(command)) return sendRoleLifecycle(command, key)
  if (isRunCommand(command)) return sendRunCommand(command, key)
  const api = workflow()
  switch (command.type) {
    case 'run.native.resolve':
      return api.resolveNative({ key, input: command })
    case 'task.create':
      return api.createTask({ key, input: command })
    case 'task.archive':
      return api.archiveTask({ key, input: command })
    case 'task.compact':
      return api.compactTask({ key, input: command })
    case 'delivery.accept':
      return api.acceptDelivery({ key, input: command })
    case 'team.createTask':
      return api.createTeamTask({ key, input: command })
    case 'team.start':
      return api.startTeam({ key, input: command })
  }
}

type RunCommand = Extract<
  BusinessCommand,
  { type: 'run.start' | 'run.stop' | 'run.steer' | 'run.retry' | 'run.reconcile' }
>

const isRunCommand = (command: BusinessCommand): command is RunCommand =>
  ['run.start', 'run.stop', 'run.steer', 'run.retry', 'run.reconcile'].includes(command.type)

const sendRunCommand = (command: RunCommand, key: string): Promise<unknown> => {
  const api = workflow()
  switch (command.type) {
    case 'run.start':
      return api.startRun({ key, input: command })
    case 'run.steer':
      return api.steerRun({ key, input: command })
    case 'run.stop':
      return api.stopRun({ key, input: command })
    case 'run.retry':
      return api.retryRun({ key, input: command })
    case 'run.reconcile':
      return api.reconcileRun({ key, input: command })
  }
}

type RoleLifecycleCommand = Extract<
  BusinessCommand,
  { type: 'role.ensureBuiltin' | 'role.setEnabled' | 'role.archive' }
>

const isRoleLifecycle = (command: BusinessCommand): command is RoleLifecycleCommand =>
  ['role.ensureBuiltin', 'role.setEnabled', 'role.archive'].includes(command.type)

const sendRoleLifecycle = (command: RoleLifecycleCommand, key: string): Promise<unknown> => {
  const api = workflow()
  switch (command.type) {
    case 'role.ensureBuiltin':
      return api.ensureBuiltinRole({ key, input: command })
    case 'role.setEnabled':
      return api.setRoleEnabled({ key, input: command })
    case 'role.archive':
      return api.archiveRole({ key, input: command })
  }
}
