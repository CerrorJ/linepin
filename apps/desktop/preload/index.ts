import { contextBridge, ipcRenderer } from 'electron'
import type { WorkflowBridge } from '../../../packages/kernel-client/bridge-contract'
import {
  menuActionSchema,
  type DesktopBridge,
  type MenuAction,
} from '../../../packages/system-bridge/desktop-contract'
import { createNotificationTaskInbox } from '../../../packages/system-bridge/notification-task-inbox'

const notificationInbox = createNotificationTaskInbox()
ipcRenderer.on('weftpilot:openTask', (_event, input: unknown) => notificationInbox.receive(input))

const workflow: WorkflowBridge = {
  createBackup: (input) => ipcRenderer.invoke('workflow:createBackup', input),
  selectBackup: (language) => ipcRenderer.invoke('workflow:selectBackup', language),
  restoreBackup: (ticket) => ipcRenderer.invoke('workflow:restoreBackup', ticket),
  maintenanceStatus: () => ipcRenderer.invoke('workflow:maintenanceStatus'),
  snapshot: () => ipcRenderer.invoke('workflow:snapshot'),
  health: () => ipcRenderer.invoke('workflow:health'),
  localSkills: () => ipcRenderer.invoke('workflow:localSkills'),
  searchSkills: (input) => ipcRenderer.invoke('workflow:searchSkills', input),
  locateSkill: (input) => ipcRenderer.invoke('workflow:locateSkill', input),
  runPreview: (id) => ipcRenderer.invoke('workflow:runPreview', id),
  inspectProject: (input) => ipcRenderer.invoke('workflow:inspectProject', input),
  copyProjectGitAddress: (input) => ipcRenderer.invoke('workflow:copyProjectGitAddress', input),
  openProjectFolder: (input) => ipcRenderer.invoke('workflow:openProjectFolder', input),
  preflight: (input) => ipcRenderer.invoke('workflow:preflight', input),
  taskTimeline: (input) => ipcRenderer.invoke('workflow:taskTimeline', input),
  checkCli: (input) => ipcRenderer.invoke('workflow:checkCli', input),
  cliSessions: (input) => ipcRenderer.invoke('workflow:cliSessions', input),
  selectProjectFolder: (language) => ipcRenderer.invoke('workflow:selectProjectFolder', language),
  createProject: (input) => ipcRenderer.invoke('workflow:createProject', input),
  configureProject: (input) => ipcRenderer.invoke('workflow:configureProject', input),
  saveRole: (input) => ipcRenderer.invoke('workflow:saveRole', input),
  copyRole: (input) => ipcRenderer.invoke('workflow:copyRole', input),
  saveSkillSource: (input) => ipcRenderer.invoke('workflow:saveSkillSource', input),
  importSkill: (input) => ipcRenderer.invoke('workflow:importSkill', input),
  activateSkill: (input) => ipcRenderer.invoke('workflow:activateSkill', input),
  uninstallSkill: (input) => ipcRenderer.invoke('workflow:uninstallSkill', input),
  saveModel: (input) => ipcRenderer.invoke('workflow:saveModel', input),
  saveRequirement: (input) => ipcRenderer.invoke('workflow:saveRequirement', input),
  saveTeam: (input) => ipcRenderer.invoke('workflow:saveTeam', input),
  ensureDefaultProject: (input) => ipcRenderer.invoke('workflow:ensureDefaultProject', input),
  ensureBuiltinRole: (input) => ipcRenderer.invoke('workflow:ensureBuiltinRole', input),
  archiveRole: (input) => ipcRenderer.invoke('workflow:archiveRole', input),
  setRoleEnabled: (input) => ipcRenderer.invoke('workflow:setRoleEnabled', input),
  createTeamTask: (input) => ipcRenderer.invoke('workflow:createTeamTask', input),
  startTeam: (input) => ipcRenderer.invoke('workflow:startTeam', input),
  createTask: (input) => ipcRenderer.invoke('workflow:createTask', input),
  mergeDelivery: (input) => ipcRenderer.invoke('workflow:mergeDelivery', input),
  releaseWorkspace: (input) => ipcRenderer.invoke('workflow:releaseWorkspace', input),
  renameTask: (input) => ipcRenderer.invoke('workflow:renameTask', input),
  storage: () => ipcRenderer.invoke('workflow:storage'),
  addAttachment: (input) => ipcRenderer.invoke('workflow:addAttachment', input),
  editors: () => ipcRenderer.invoke('workflow:editors'),
  openChangedFile: (input) => ipcRenderer.invoke('workflow:openChangedFile', input),
  archiveTask: (input) => ipcRenderer.invoke('workflow:archiveTask', input),
  saveSchedule: (input) => ipcRenderer.invoke('workflow:saveSchedule', input),
  setScheduleStatus: (input) => ipcRenderer.invoke('workflow:setScheduleStatus', input),
  runSchedule: (input) => ipcRenderer.invoke('workflow:runSchedule', input),
  deleteSchedule: (input) => ipcRenderer.invoke('workflow:deleteSchedule', input),
  updateTaskRunInput: (input) => ipcRenderer.invoke('workflow:updateTaskRunInput', input),
  compactTask: (input) => ipcRenderer.invoke('workflow:compactTask', input),
  startRun: (input) => ipcRenderer.invoke('workflow:startRun', input),
  stopRun: (input) => ipcRenderer.invoke('workflow:stopRun', input),
  steerRun: (input) => ipcRenderer.invoke('workflow:steerRun', input),
  resolveNative: (input) => ipcRenderer.invoke('workflow:resolveNative', input),
  retryRun: (input) => ipcRenderer.invoke('workflow:retryRun', input),
  reconcileRun: (input) => ipcRenderer.invoke('workflow:reconcileRun', input),
  confirmProjectDirectory: (input) => ipcRenderer.invoke('workflow:confirmProjectDirectory', input),
  acceptDelivery: (input) => ipcRenderer.invoke('workflow:acceptDelivery', input),
  resolveHuman: (input) => ipcRenderer.invoke('workflow:resolveHuman', input),
  saveFeishu: (input) => ipcRenderer.invoke('workflow:saveFeishu', input),
  connectFeishu: () => ipcRenderer.invoke('workflow:connectFeishu'),
  disconnectFeishu: () => ipcRenderer.invoke('workflow:disconnectFeishu'),
  feishuStatus: () => ipcRenderer.invoke('workflow:feishuStatus'),
  feishuRestore: (input) => ipcRenderer.invoke('workflow:feishuRestore', input),
  projectFeishu: (input) => ipcRenderer.invoke('workflow:projectFeishu', input),
  openProjectTopic: (input) => ipcRenderer.invoke('workflow:openProjectTopic', input),
  connectRoleFeishu: (input) => ipcRenderer.invoke('workflow:connectRoleFeishu', input),
  disconnectRoleFeishu: (input) => ipcRenderer.invoke('workflow:disconnectRoleFeishu', input),
  roleFeishuStatus: (input) => ipcRenderer.invoke('workflow:roleFeishuStatus', input),
  startRoleFeishuPair: (name) => ipcRenderer.invoke('workflow:startRoleFeishuPair', name),
  roleFeishuPairStatus: (id) => ipcRenderer.invoke('workflow:roleFeishuPairStatus', id),
  cancelRoleFeishuPair: (id) => ipcRenderer.invoke('workflow:cancelRoleFeishuPair', id),
  openFeishuConsole: () => ipcRenderer.invoke('workflow:openFeishuConsole'),
  mergePreview: (id) => ipcRenderer.invoke('workflow:mergePreview', id),
  projectFiles: (id) => ipcRenderer.invoke('workflow:projectFiles', id),
  pullStatus: (id) => ipcRenderer.invoke('workflow:pullStatus', id),
  delivery: (id) => ipcRenderer.invoke('workflow:delivery', id),
  run: (id) => ipcRenderer.invoke('workflow:run', id),
  activity: (id) => ipcRenderer.invoke('workflow:activity', id),
}

const desktop: DesktopBridge = {
  status: () => ipcRenderer.invoke('weftpilot:desktop:status'),
  save: (input) => ipcRenderer.invoke('weftpilot:desktop:save', input),
  kernel: () => ipcRenderer.invoke('weftpilot:desktop:kernel'),
  restartKernel: () => ipcRenderer.invoke('weftpilot:desktop:restartKernel'),
  update: () => ipcRenderer.invoke('weftpilot:desktop:update'),
  checkUpdate: () => ipcRenderer.invoke('weftpilot:desktop:checkUpdate'),
  openRelease: () => ipcRenderer.invoke('weftpilot:desktop:openRelease'),
  openFeedback: () => ipcRenderer.invoke('weftpilot:desktop:openFeedback'),
  openLink: (input) => ipcRenderer.invoke('weftpilot:desktop:openLink', input),
}

const onMenu = (listener: (action: MenuAction) => void): (() => void) => {
  const receive = (_event: unknown, raw: unknown) => {
    const action = menuActionSchema.safeParse(raw)
    if (action.success) listener(action.data)
  }
  ipcRenderer.on('weftpilot:menu', receive)
  return () => ipcRenderer.removeListener('weftpilot:menu', receive)
}

// 只暴露命名查询，不向页面透传 ipcRenderer、通道名称或文件/命令参数。
contextBridge.exposeInMainWorld(
  'weftpilot',
  Object.freeze({
    // 仅用于标题栏留白和快捷键提示的平台差异。
    platform: process.platform,
    diagnostics: (): Promise<unknown> => ipcRenderer.invoke('weftpilot:diagnostics'),
    exportDiagnostics: (input: unknown): Promise<unknown> =>
      ipcRenderer.invoke('weftpilot:exportDiagnostics', input),
    appearance: (input: unknown): Promise<void> =>
      ipcRenderer.invoke('weftpilot:appearance', input),
    notifications: Object.freeze({
      status: (): Promise<unknown> => ipcRenderer.invoke('weftpilot:notifications:status'),
      save: (input: unknown): Promise<unknown> =>
        ipcRenderer.invoke('weftpilot:notifications:save', input),
      test: (): Promise<unknown> => ipcRenderer.invoke('weftpilot:notifications:test'),
    }),
    onOpenTask: notificationInbox.subscribe,
    onMenu,
    desktop: Object.freeze(desktop),
    workflow: Object.freeze(workflow),
  }),
)
