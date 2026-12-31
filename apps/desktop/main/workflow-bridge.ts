import { ipcMain, type BrowserWindow, type IpcMainInvokeEvent } from 'electron'
import { z } from 'zod'
import {
  businessCommandSchema,
  preflightInputSchema,
  taskTimelineInputSchema,
  cliCheckInputSchema,
  cliSessionsInputSchema,
  skillLocateInputSchema,
  skillSearchInputSchema,
  projectInspectionInputSchema,
  attachmentAddInputSchema,
} from '@linepin/agent-team-kernel/protocol'
import type { KernelClient } from '../../../packages/kernel-client/client'
import type { ModelVault } from './model-vault'
import { prepareModelSubmission } from './model-submission'
import type { FeishuVault } from './feishu-vault'
import { registerFeishuBridge } from './feishu-bridge'
import { registerRoleFeishuBridge } from './role-feishu-bridge'
import { registerMaintenanceBridge } from './maintenance-bridge'
import type { KernelController } from './kernel-controller'
import { parseInput } from './input-validation'
import { registerProjectPickerBridge } from './project-picker-bridge'
import { registerProjectClipboardBridge } from './project-clipboard-bridge'
import { registerProjectFolderBridge } from './project-folder-bridge'
import { registerChangedFileBridge } from './changed-file-bridge'

const submissionSchema = z
  .object({ key: z.string().uuid(), input: z.record(z.string(), z.unknown()) })
  .strict()
const commandTypes = {
  configureProject: 'project.configure',
  copyRole: 'role.copy',
  saveSkillSource: 'skill.source.save',
  importSkill: 'skill.import',
  activateSkill: 'skill.activate',
  uninstallSkill: 'skill.uninstall',
  saveRequirement: 'requirement.save',
  saveTeam: 'team.save',
  ensureBuiltinRole: 'role.ensureBuiltin',
  ensureDefaultProject: 'project.ensureDefault',
  archiveRole: 'role.archive',
  setRoleEnabled: 'role.setEnabled',
  createTeamTask: 'team.createTask',
  startTeam: 'team.start',
  createTask: 'task.create',
  archiveTask: 'task.archive',
  mergeDelivery: 'delivery.merge',
  releaseWorkspace: 'task.releaseWorkspace',
  renameTask: 'task.rename',
  updateTaskRunInput: 'task.updateRunInput',
  compactTask: 'task.compact',
  startRun: 'run.start',
  stopRun: 'run.stop',
  steerRun: 'run.steer',
  resolveNative: 'run.native.resolve',
  retryRun: 'run.retry',
  reconcileRun: 'run.reconcile',
  confirmProjectDirectory: 'project.confirmDirectory',
  acceptDelivery: 'delivery.accept',
  resolveHuman: 'human.resolve',
  saveSchedule: 'schedule.save',
  setScheduleStatus: 'schedule.setStatus',
  runSchedule: 'schedule.run',
  deleteSchedule: 'schedule.delete',
} as const

/** 系统目录选择与业务命令分开；所有操作验证顶层渲染进程来源。 */
export const registerWorkflowBridge = (options: {
  window: () => BrowserWindow | undefined
  client: () => KernelClient
  rendererUrl: string
  vault: () => ModelVault
  feishuVault: () => FeishuVault
  controller: () => KernelController
}): void => {
  const assertSender = (event: IpcMainInvokeEvent) => {
    const window = options.window()
    if (
      !window ||
      event.sender !== window.webContents ||
      event.senderFrame !== window.webContents.mainFrame ||
      event.senderFrame.url !== options.rendererUrl
    )
      throw new Error('不允许的 IPC 来源')
    return window
  }
  registerQueries({ ...options, assertSender })
  registerProjectClipboardBridge({ client: options.client, assertSender })
  registerProjectFolderBridge({ client: options.client, assertSender })
  registerChangedFileBridge({ client: options.client, assertSender })
  for (const [method, type] of Object.entries(commandTypes)) {
    ipcMain.handle(`workflow:${method}`, (event, raw: unknown) => {
      assertSender(event)
      const input = parseInput(submissionSchema, raw)
      return options
        .client()
        .command(parseInput(businessCommandSchema, { ...input.input, type }), input.key)
    })
  }
  registerProjectPickerBridge({ ...options, assertSender })
  registerMaintenanceBridge({ assertSender, controller: options.controller })
  registerFeishuBridge({ assertSender, client: options.client, vault: options.feishuVault })
  registerRoleFeishuBridge({ assertSender, client: options.client, vault: options.feishuVault })
  ipcMain.handle('workflow:saveModel', async (event, raw: unknown) => {
    assertSender(event)
    const input = parseInput(submissionSchema, raw)
    const command = await prepareModelSubmission({ ...input, vault: options.vault() })
    return options.client().command(command, input.key)
  })
}

interface QueryOptions {
  assertSender: (event: IpcMainInvokeEvent) => BrowserWindow
  client: () => KernelClient
}

const registerSkillQueries = (options: QueryOptions): void => {
  ipcMain.handle('workflow:localSkills', (event) => {
    options.assertSender(event)
    return options.client().request('workspace.localSkills')
  })
  ipcMain.handle('workflow:searchSkills', (event, raw: unknown) => {
    options.assertSender(event)
    return options.client().searchSkills(parseInput(skillSearchInputSchema, raw))
  })
  ipcMain.handle('workflow:locateSkill', (event, raw: unknown) => {
    options.assertSender(event)
    return options.client().locateSkill(parseInput(skillLocateInputSchema, raw))
  })
}

const registerFileQueries = (options: QueryOptions): void => {
  ipcMain.handle('workflow:storage', (event) => {
    options.assertSender(event)
    return options.client().storage()
  })
  ipcMain.handle('workflow:addAttachment', (event, raw: unknown) => {
    options.assertSender(event)
    return options.client().addAttachment(parseInput(attachmentAddInputSchema, raw))
  })
}

const registerQueries = (options: QueryOptions): void => {
  registerSkillQueries(options)
  registerFileQueries(options)
  ipcMain.handle('workflow:snapshot', (event) => {
    options.assertSender(event)
    return options.client().request('workspace.snapshot')
  })
  ipcMain.handle('workflow:health', (event) => {
    options.assertSender(event)
    return options.client().request('kernel.health')
  })
  ipcMain.handle('workflow:preflight', (event, raw: unknown) => {
    options.assertSender(event)
    return options.client().preflight(parseInput(preflightInputSchema, raw))
  })
  ipcMain.handle('workflow:taskTimeline', (event, raw: unknown) => {
    options.assertSender(event)
    return options.client().taskTimeline(parseInput(taskTimelineInputSchema, raw))
  })
  ipcMain.handle('workflow:inspectProject', (event, raw: unknown) => {
    options.assertSender(event)
    const input = parseInput(projectInspectionInputSchema, raw)
    return options.client().inspectProject(input.projectId)
  })
  ipcMain.handle('workflow:checkCli', (event, raw: unknown) => {
    options.assertSender(event)
    return options.client().checkCli(parseInput(cliCheckInputSchema, raw))
  })
  ipcMain.handle('workflow:cliSessions', (event, raw: unknown) => {
    options.assertSender(event)
    return options.client().cliSessions(parseInput(cliSessionsInputSchema, raw))
  })
  for (const method of [
    'mergePreview',
    'projectFiles',
    'pullStatus',
    'delivery',
    'run',
    'activity',
    'runPreview',
  ] as const)
    ipcMain.handle(`workflow:${method}`, (event, raw: unknown) => {
      options.assertSender(event)
      return options.client().detail(`workspace.${method}`, parseInput(z.string().uuid(), raw))
    })
}
