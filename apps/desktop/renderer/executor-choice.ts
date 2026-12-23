import type {
  RoleVersion,
  Task,
  TeamVersion,
  WorkspaceSnapshot,
} from '@linepin/agent-team-kernel/protocol'
import { activeRoles, selectableRoles } from './active-roles'
import {
  defaultModelChoice,
  engineModel,
  roleDefaultModel,
  type ModelChoice,
} from './conversation-engine'
import type { ExecutorCli } from './default-executors'
import { latestVersions } from './object-versions'

/** 用户在输入框里明确做过的选择；空值表示沿用角色或最近一次对话。 */
export interface ExecutorDraft extends ModelChoice {
  /** 角色 ID、`team:<团队 ID>`，或空字符串表示不指定角色。 */
  executor: string
  cli: ExecutorCli | ''
}

export const emptyExecutorDraft: ExecutorDraft = { executor: '', cli: '', ...defaultModelChoice }

export interface ExecutorChoice {
  value: string
  roles: RoleVersion[]
  teams: TeamVersion[]
  team: TeamVersion | undefined
  /** 团队时为负责人；不指定角色时为空。 */
  role: RoleVersion | undefined
  cli: ExecutorCli
  model: ModelChoice
  writable: boolean
}

type ExecutorState = Pick<
  WorkspaceSnapshot,
  'roles' | 'roleReadiness' | 'teams' | 'tasks' | 'models'
>

/** 把草稿解析成这次真正会用的角色、团队和引擎；已删除或停用的角色回到“不指定角色”。 */
export const resolveExecutor = (state: ExecutorState, draft: ExecutorDraft): ExecutorChoice => {
  const roles = selectableRoles(state)
  const teams = latestVersions(state.teams)
  const team = teams.find((item) => `team:${item.id}` === draft.executor)
  const role = team
    ? activeRoles(state).find((item) => item.id === team.coordinatorRoleId)
    : roles.find((item) => item.id === draft.executor)
  return {
    value: team || role ? draft.executor : '',
    roles,
    teams,
    team,
    role,
    cli: draft.cli || role?.cli || recentCli(state),
    model: { model: draft.model, effort: draft.effort },
    writable: writesFiles(state, team, role),
  }
}

/** 没有默认 CLI 时沿用最近一次对话的选择，其次是本机已找到的 CLI。 */
const recentCli = (state: Pick<ExecutorState, 'roles' | 'tasks'>): ExecutorCli =>
  state.tasks.filter((task) => task.engine && !task.parentTaskId).at(-1)?.engine?.cli ??
  state.roles.find((role) => role.builtin)?.builtin ??
  'claude'

/** 直接使用 CLI 时允许修改文件；角色和团队按各自保存的权限说明。 */
const writesFiles = (
  state: ExecutorState,
  team: TeamVersion | undefined,
  role: RoleVersion | undefined,
): boolean => {
  if (!team) return role?.permission !== 'read-only'
  return activeRoles(state).some(
    (item) => team.roleIds.includes(item.id) && item.permission === 'workspace-write',
  )
}

/** 自定义模型服务：可能是这次改选的，也可能来自角色的默认模型。 */
export const usesModelProfile = ({ model, role, cli }: ExecutorChoice): boolean => {
  const fallback = roleDefaultModel(role, cli)
  const selection = engineModel(model, fallback)
  return Boolean(selection ? selection.modelProfileRef : fallback?.modelProfileSnapshot)
}

/** 提交的引擎与界面显示一致：CLI 总是写明，模型仅在用户改选后写明。 */
export const taskEngine = (choice: ExecutorChoice): NonNullable<Task['engine']> => {
  const selection = engineModel(choice.model, roleDefaultModel(choice.role, choice.cli))
  return { cli: choice.cli, ...(selection ? { selection } : {}) }
}
