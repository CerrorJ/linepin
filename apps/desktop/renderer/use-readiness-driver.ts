import { useEffect, useRef } from 'react'
import type { RoleVersion } from '@linepin/agent-team-kernel/protocol'
import type { WorkspaceActions } from './use-workspace'
import { readinessStep } from './default-executors'

/**
 * 按快照推进“试运行→启用”。每个角色版本的每一步只提交一次；
 * 失败停在原处由所有者决定，不自动重试，也不替所有者停用或改写配置。
 */
export const useReadinessDriver = (
  actions: WorkspaceActions,
  roles: RoleVersion[],
  projectId: string,
) => {
  const submitted = useRef(new Set<string>())
  const state = actions.state
  useEffect(() => {
    if (!state || !projectId) return
    for (const role of roles) {
      const step = readinessStep(state, role)
      const key = `${role.id}@${role.version}:${step}`
      if ((step !== 'trial' && step !== 'enable') || submitted.current.has(key)) continue
      submitted.current.add(key)
      void actions.execute(stepCommand(role, step, projectId, state))
    }
  })
}

const stepCommand = (
  role: RoleVersion,
  step: 'trial' | 'enable',
  projectId: string,
  state: NonNullable<WorkspaceActions['state']>,
) => {
  if (step === 'trial')
    return {
      type: 'role.trial' as const,
      roleId: role.id,
      expectedRoleVersion: role.version,
      projectId,
    }
  const readiness = state.roleReadiness.find(
    (item) => item.roleId === role.id && item.roleVersion === role.version,
  )
  return {
    type: 'role.setEnabled' as const,
    roleId: role.id,
    expectedRoleVersion: role.version,
    expectedReadinessVersion: readiness?.version ?? 0,
    enabled: true,
  }
}
