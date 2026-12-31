import type {
  BusinessCommand,
  PreflightInput,
  TaskTimelineInput,
  CliCheckInput,
  CliSessionsInput,
  SkillLocateInput,
  SkillSearchInput,
  FeishuRestoreInput,
  FeishuRestoreStatus,
  ProjectFeishuInput,
  ProjectFeishuStatus,
  AttachmentAddInput,
} from '@linepin/agent-team-kernel/protocol'
import type { ProjectGitCopyInput } from './project-clipboard'
import type { ChangedFileInput } from '../system-bridge/editor-contract'

type Input<T extends BusinessCommand['type']> = Omit<Extract<BusinessCommand, { type: T }>, 'type'>
export type ModelSubmission = Input<'model.save'> & { secret?: string }
export type FeishuSubmission = Input<'feishu.save'> & { secret?: string }
export type RoleSubmission = Input<'role.save'> & {
  feishuSecret?: string
  feishuPairingId?: string
}
interface Submission<T> {
  key: string
  input: T
}

/** 页面只接触命名业务操作；项目目录来自系统对话框，不接受任意文件路径。 */
export interface WorkflowBridge {
  health(): Promise<unknown>
  localSkills(): Promise<unknown>
  searchSkills(input: SkillSearchInput): Promise<unknown>
  locateSkill(input: SkillLocateInput): Promise<unknown>
  createBackup(input: { key: string; language: 'zh-CN' | 'en' }): Promise<unknown>
  selectBackup(language: 'zh-CN' | 'en'): Promise<unknown>
  restoreBackup(ticket: string): Promise<unknown>
  maintenanceStatus(): Promise<unknown>
  snapshot(): Promise<unknown>
  runPreview(id: string): Promise<unknown>
  inspectProject(input: { projectId: string }): Promise<unknown>
  copyProjectGitAddress(input: ProjectGitCopyInput): Promise<unknown>
  openProjectFolder(input: { projectId: string }): Promise<unknown>
  preflight(input: PreflightInput): Promise<unknown>
  taskTimeline(input: TaskTimelineInput): Promise<unknown>
  checkCli(input: CliCheckInput): Promise<unknown>
  cliSessions(input: CliSessionsInput): Promise<unknown>
  selectProjectFolder(language: 'zh-CN' | 'en'): Promise<unknown>
  createProject(
    input: Submission<Omit<Input<'project.create'>, 'repositoryPath'> & { ticket: string }>,
  ): Promise<unknown>
  saveRole(input: Submission<RoleSubmission>): Promise<unknown>
  configureProject(input: Submission<Input<'project.configure'>>): Promise<unknown>
  copyRole(input: Submission<Input<'role.copy'>>): Promise<unknown>
  saveSkillSource(input: Submission<Input<'skill.source.save'>>): Promise<unknown>
  importSkill(input: Submission<Input<'skill.import'>>): Promise<unknown>
  activateSkill(input: Submission<Input<'skill.activate'>>): Promise<unknown>
  uninstallSkill(input: Submission<Input<'skill.uninstall'>>): Promise<unknown>
  saveModel(input: Submission<ModelSubmission>): Promise<unknown>
  saveRequirement(input: Submission<Input<'requirement.save'>>): Promise<unknown>
  saveTeam(input: Submission<Input<'team.save'>>): Promise<unknown>
  ensureDefaultProject(input: Submission<Input<'project.ensureDefault'>>): Promise<unknown>
  ensureBuiltinRole(input: Submission<Input<'role.ensureBuiltin'>>): Promise<unknown>
  archiveRole(input: Submission<Input<'role.archive'>>): Promise<unknown>
  setRoleEnabled(input: Submission<Input<'role.setEnabled'>>): Promise<unknown>
  createTeamTask(input: Submission<Input<'team.createTask'>>): Promise<unknown>
  startTeam(input: Submission<Input<'team.start'>>): Promise<unknown>
  createTask(input: Submission<Input<'task.create'>>): Promise<unknown>
  mergeDelivery(input: Submission<Input<'delivery.merge'>>): Promise<unknown>
  releaseWorkspace(input: Submission<Input<'task.releaseWorkspace'>>): Promise<unknown>
  renameTask(input: Submission<Input<'task.rename'>>): Promise<unknown>
  storage(): Promise<unknown>
  addAttachment(input: AttachmentAddInput): Promise<unknown>
  editors(): Promise<unknown>
  openChangedFile(input: ChangedFileInput): Promise<unknown>
  archiveTask(input: Submission<Input<'task.archive'>>): Promise<unknown>
  compactTask(input: Submission<Input<'task.compact'>>): Promise<unknown>
  updateTaskRunInput(input: Submission<Input<'task.updateRunInput'>>): Promise<unknown>
  startRun(input: Submission<Input<'run.start'>>): Promise<unknown>
  stopRun(input: Submission<Input<'run.stop'>>): Promise<unknown>
  steerRun(input: Submission<Input<'run.steer'>>): Promise<unknown>
  resolveNative(input: Submission<Input<'run.native.resolve'>>): Promise<unknown>
  retryRun(input: Submission<Input<'run.retry'>>): Promise<unknown>
  reconcileRun(input: Submission<Input<'run.reconcile'>>): Promise<unknown>
  confirmProjectDirectory(input: Submission<Input<'project.confirmDirectory'>>): Promise<unknown>
  acceptDelivery(input: Submission<Input<'delivery.accept'>>): Promise<unknown>
  resolveHuman(input: Submission<Input<'human.resolve'>>): Promise<unknown>
  saveSchedule(input: Submission<Input<'schedule.save'>>): Promise<unknown>
  setScheduleStatus(input: Submission<Input<'schedule.setStatus'>>): Promise<unknown>
  runSchedule(input: Submission<Input<'schedule.run'>>): Promise<unknown>
  deleteSchedule(input: Submission<Input<'schedule.delete'>>): Promise<unknown>
  saveFeishu(input: Submission<FeishuSubmission>): Promise<unknown>
  connectFeishu(): Promise<unknown>
  disconnectFeishu(): Promise<unknown>
  feishuStatus(): Promise<unknown>
  feishuRestore(input: FeishuRestoreInput): Promise<FeishuRestoreStatus>
  projectFeishu(input: ProjectFeishuInput): Promise<ProjectFeishuStatus>
  openProjectTopic(input: { projectId: string; taskId: string }): Promise<void>
  connectRoleFeishu(input: { roleId: string; expectedRoleVersion: number }): Promise<unknown>
  disconnectRoleFeishu(input: { roleId: string }): Promise<unknown>
  roleFeishuStatus(input: { roleId: string }): Promise<unknown>
  startRoleFeishuPair(name: string): Promise<unknown>
  roleFeishuPairStatus(id: string): Promise<unknown>
  cancelRoleFeishuPair(id: string): Promise<unknown>
  openFeishuConsole(): Promise<void>
  mergePreview(id: string): Promise<unknown>
  projectFiles(id: string): Promise<unknown>
  pullStatus(id: string): Promise<unknown>
  delivery(id: string): Promise<unknown>
  run(id: string): Promise<unknown>
  activity(id: string): Promise<unknown>
}
