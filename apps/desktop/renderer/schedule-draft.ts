import type {
  BusinessCommand,
  Schedule,
  WorkspaceSnapshot,
} from '@linepin/agent-team-kernel/protocol'
import { projectChoice, resolveProject } from './direct-workspace'
import { roleDefaultModel, savedModelChoice } from './conversation-engine'
import { builtinRole, suggestedTitle } from './conversation-submission'
import {
  emptyExecutorDraft,
  resolveExecutor,
  taskEngine,
  type ExecutorChoice,
  type ExecutorDraft,
} from './executor-choice'
import { latestVersions } from './object-versions'
import { emptyTiming, scheduleRule, timingDraft, type TimingDraft } from './schedule-timing'
import type { WorkspaceActions } from './use-workspace'

export interface ScheduleDraft extends ExecutorDraft {
  /** 项目 ID，或不选项目时的占位。 */
  projectId: string
  prompt: string
  timing: TimingDraft
}

export const newScheduleDraft = (projectId: string): ScheduleDraft => ({
  ...emptyExecutorDraft,
  projectId,
  prompt: '',
  timing: emptyTiming(),
})

/** 内置角色在界面上就是“不指定角色”；模型与角色默认一致时显示为默认。 */
export const savedScheduleDraft = (state: WorkspaceSnapshot, schedule: Schedule): ScheduleDraft => {
  const { target, engine } = schedule
  const roleId =
    target.type === 'role'
      ? target.roleId
      : latestVersions(state.teams).find((team) => team.id === target.teamId)?.coordinatorRoleId
  const role = latestVersions(state.roles).find((item) => item.id === roleId)
  const cli = engine?.cli ?? role?.cli ?? ''
  return {
    executor: executorValue(schedule, Boolean(role?.builtin)),
    cli,
    ...savedModelChoice(engine ? { engine } : {}, cli ? roleDefaultModel(role, cli) : undefined),
    projectId: projectChoice(state, schedule.projectId),
    prompt: schedule.prompt,
    timing: timingDraft(schedule.rule),
  }
}

const executorValue = ({ target }: Schedule, builtin: boolean): string => {
  if (target.type === 'team') return `team:${target.teamId}`
  return builtin ? '' : target.roleId
}

/** 不指定角色时使用该 CLI 的内置角色，与新对话一致；项目或角色准备失败时不提交。 */
export const scheduleCommand = async (
  actions: WorkspaceActions,
  draft: ScheduleDraft,
  current: Schedule | undefined,
): Promise<BusinessCommand | undefined> => {
  const choice = resolveExecutor(actions.state!, draft)
  const target = await scheduleTarget(actions, choice)
  const project = target && (await resolveProject(actions, draft.projectId))
  if (!project) return undefined
  const prompt = draft.prompt.trim()
  return {
    type: 'schedule.save',
    ...(current ? { id: current.id } : {}),
    expectedVersion: current?.version ?? 0,
    projectId: project.id,
    target,
    engine: taskEngine(choice),
    title: suggestedTitle(prompt),
    prompt,
    rule: savedRule(draft, current),
  }
}

const scheduleTarget = async (
  actions: WorkspaceActions,
  choice: ExecutorChoice,
): Promise<Schedule['target'] | undefined> => {
  if (choice.team) return { type: 'team', teamId: choice.team.id }
  const roleId = choice.role?.id ?? (await builtinRole(actions, choice.cli))
  return roleId ? { type: 'role', roleId } : undefined
}

/** 时间没改就原样提交，避免丢掉秒数后被内核当成新的计划重新计时。 */
const savedRule = (draft: ScheduleDraft, current: Schedule | undefined): Schedule['rule'] => {
  if (current && JSON.stringify(draft.timing) === JSON.stringify(timingDraft(current.rule)))
    return current.rule
  return scheduleRule(draft.timing)
}
