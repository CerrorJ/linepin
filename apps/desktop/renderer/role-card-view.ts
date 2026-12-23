import type { RoleVersion, Run, WorkspaceSnapshot } from '@linepin/agent-team-kernel/protocol'
import { roleDisabled } from './active-roles'
import { latestVersions } from './object-versions'

/** 升级前留下的试运行；新版本不再产生，只供查看和核对。 */
export const roleTrials = (state: Pick<WorkspaceSnapshot, 'runs'>, roleId: string): Run[] =>
  state.runs.filter((run) => run.purpose === 'role_trial' && run.roleSnapshot.id === roleId)

export const roleHasUnresolvedTrial = (
  state: Pick<WorkspaceSnapshot, 'runs'>,
  roleId: string,
): boolean => roleTrials(state, roleId).some((run) => run.processState === 'uncertain')

export const roleReadinessVersion = (
  state: Pick<WorkspaceSnapshot, 'roleReadiness'>,
  role: Pick<RoleVersion, 'id'>,
): number => state.roleReadiness.find((item) => item.roleId === role.id)?.version ?? 0

export const roleCardStatus = (
  state: Pick<WorkspaceSnapshot, 'roleReadiness'>,
  role: Pick<RoleVersion, 'id'>,
): '可用' | '已停用' => (roleDisabled(state, role) ? '已停用' : '可用')

export const roleCardSkills = (
  state: {
    skills: Pick<
      WorkspaceSnapshot['skills'][number],
      'id' | 'version' | 'digest' | 'name' | 'available'
    >[]
  },
  role: RoleVersion,
) => {
  const skills = latestVersions(state.skills)
  return role.skills.map((ref) => {
    const skill = skills.find((item) => item.id === ref.id && item.digest === ref.digest)
    return {
      id: ref.id,
      name: skill?.name ?? ref.id.slice(0, 8),
      available: skill?.available ?? false,
    }
  })
}
