import { useState } from 'react'
import type { WorkspaceActions } from './use-workspace'
import { latestVersions } from './object-versions'
import { defaultExecutorInput, missingExecutors, type ExecutorCli } from './default-executors'
import { useReadinessDriver } from './use-readiness-driver'

/** 首次使用：为可用CLI创建默认执行者，并在指定项目里自动试运行、通过后启用。 */
export const useDefaultExecutors = (actions: WorkspaceActions, projectId: string) => {
  const [roleIds, setRoleIds] = useState<string[]>([])
  const [creating, setCreating] = useState(false)
  const state = actions.state
  const roles = latestVersions(state?.roles ?? []).filter((role) => roleIds.includes(role.id))
  useReadinessDriver(actions, roles, projectId)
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
