import { useEffect, useRef, useState } from 'react'
import type { RoleVersion } from '@linepin/agent-team-kernel/protocol'
import type { WorkspaceActions } from './use-workspace'
import { latestVersions } from './object-versions'
import {
  defaultExecutorInput,
  missingExecutors,
  readinessStep,
  type ExecutorCli,
} from './default-executors'

/**
 * 首次使用：为可用CLI创建默认执行者，并在指定项目里自动试运行、通过后启用。
 * 每个角色版本的每一步只提交一次；失败停在原处由所有者决定，不自动重试。
 */
export const useDefaultExecutors = (actions: WorkspaceActions, projectId: string) => {
  const [roleIds, setRoleIds] = useState<string[]>([])
  const [creating, setCreating] = useState(false)
  const submitted = useRef(new Set<string>())
  const state = actions.state
  const roles = latestVersions(state?.roles ?? []).filter((role) => roleIds.includes(role.id))
  useEffect(() => {
    if (!state || !projectId) return
    for (const role of roles) advance(role, readinessStep(state, role))
  })
  const advance = (role: RoleVersion, step: ReturnType<typeof readinessStep>) => {
    const key = `${role.id}@${role.version}:${step}`
    if ((step !== 'trial' && step !== 'enable') || submitted.current.has(key)) return
    submitted.current.add(key)
    void actions.execute(stepCommand(role, step, projectId, state))
  }
  const prepare = async (clis: ExecutorCli[]) => {
    if (!state || creating) return
    setCreating(true)
    const created: string[] = []
    for (const cli of missingExecutors(state, clis)) {
      const result = await actions.saveRole(defaultExecutorInput(cli))
      if (result) created.push(result.id)
    }
    setRoleIds((current) => [...current, ...created])
    setCreating(false)
  }
  return { roles, creating, prepare }
}

const stepCommand = (
  role: RoleVersion,
  step: 'trial' | 'enable',
  projectId: string,
  state: WorkspaceActions['state'],
) => {
  if (step === 'trial')
    return {
      type: 'role.trial' as const,
      roleId: role.id,
      expectedRoleVersion: role.version,
      projectId,
    }
  const readiness = state?.roleReadiness.find(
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
