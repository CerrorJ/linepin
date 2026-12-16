import { useEffect, useSyncExternalStore } from 'react'
import type { WorkspaceActions } from './use-workspace'
import { autoReadinessKeys, settleAutoReadiness, subscribeAutoReadiness } from './role-auto-trial'
import { useReadinessDriver } from './use-readiness-driver'
import { readinessStep } from './default-executors'
import { latestVersions } from './object-versions'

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
  const current = latestVersions(state?.roles ?? [])
  const roles = current.filter((role) => keys.includes(`${role.id}@${role.version}`))
  const latestProject = [...(state?.projects ?? [])].sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt),
  )[0]
  useReadinessDriver(actions, roles, projectId || latestProject?.id || '')
  useEffect(() => {
    if (!state) return
    const live = new Set(current.map((role) => `${role.id}@${role.version}`))
    const settled = keys.filter((key) => {
      const role = roles.find((item) => `${item.id}@${item.version}` === key)
      if (!role) return !live.has(key)
      const step = readinessStep(state, role)
      return step === 'ready' || step === 'failed'
    })
    if (settled.length) settleAutoReadiness(settled)
  })
  return null
}
