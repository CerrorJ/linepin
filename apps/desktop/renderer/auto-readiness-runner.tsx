import { activeRoles } from './active-roles'
import { useEffect, useSyncExternalStore } from 'react'
import type { WorkspaceActions } from './use-workspace'
import {
  autoReadinessKeys,
  settleAutoReadiness,
  settledReadinessKeys,
  subscribeAutoReadiness,
} from './role-auto-trial'
import { useReadinessDriver } from './use-readiness-driver'

/**
 * 常驻在工作区外壳：离开角色编辑器后，已登记的新版本仍继续“试运行→启用”。
 * 试运行项目取当前项目，没有时取最近创建的项目；没有项目时等待，添加项目后自动补跑。
 */
export const AutoReadinessRunner = ({
  actions,
  projectId,
}: {
  actions: WorkspaceActions
  projectId: string
}) => {
  const keys = useSyncExternalStore(subscribeAutoReadiness, autoReadinessKeys)
  const state = actions.state
  const current = state ? activeRoles(state) : []
  const roles = current.filter((role) => keys.includes(`${role.id}@${role.version}`))
  const latestProject = [...(state?.projects ?? [])].sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt),
  )[0]
  useReadinessDriver(actions, roles, projectId || latestProject?.id || '')
  useEffect(() => {
    if (!state) return
    const settled = settledReadinessKeys(state, keys)
    if (settled.length) settleAutoReadiness(settled)
  })
  return null
}
