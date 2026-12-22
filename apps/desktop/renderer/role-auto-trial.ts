import type { WorkspaceSnapshot } from '@linepin/agent-team-kernel/protocol'
import { activeRoles } from './active-roles'
import { readinessStep } from './default-executors'

/**
 * 方案A：角色新版本保存后自动试运行、通过即启用。
 * 开关只是界面偏好（默认开启）。登记表存在本机，保存时还没有项目的角色版本，
 * 会在添加第一个项目后、或重启后继续补跑；完成或失败后移除，不会补跑未登记的历史版本。
 */
const storageKey = 'linepin.role-auto-trial'

export const autoTrialEnabled = (): boolean => {
  try {
    return localStorage.getItem(storageKey) !== 'off'
  } catch {
    return true
  }
}

export const setAutoTrialEnabled = (enabled: boolean) => {
  try {
    localStorage.setItem(storageKey, enabled ? 'on' : 'off')
  } catch {
    /* 存储不可用时沿用默认开启。 */
  }
}

const pendingKey = 'linepin.role-auto-trial.pending'

const loadPending = (): string[] => {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(pendingKey) ?? '[]')
    return Array.isArray(value) ? value.filter((item) => typeof item === 'string') : []
  } catch {
    return []
  }
}

const requested = new Set<string>(loadPending())
const listeners = new Set<() => void>()
let snapshot: readonly string[] = [...requested]

const publish = () => {
  snapshot = [...requested]
  try {
    localStorage.setItem(pendingKey, JSON.stringify(snapshot))
  } catch {
    /* 存储不可用时只在本次窗口内有效。 */
  }
  for (const listener of listeners) listener()
}

export const requestAutoReadiness = (roleId: string, version: number) => {
  if (!autoTrialEnabled()) return
  requested.add(`${roleId}@${version}`)
  publish()
}

export interface SavedVersion {
  id: string
  version: number
}

/**
 * 回执证明确切版本已提交，自动试运行的登记只取决于它，编辑器关闭或切页后仍要登记。
 * 编辑器自身的收尾（清草稿、显示已保存）则只在原表单仍是本次提交的那一份时进行。
 */
export const settleRoleSave = async (input: {
  submit: () => Promise<{ id: string } | undefined>
  version: number
  editorCurrent: () => boolean
  consume: (saved: SavedVersion) => void
}): Promise<void> => {
  const receipt = await input.submit()
  if (!receipt) return
  const saved = { id: receipt.id, version: input.version }
  requestAutoReadiness(saved.id, saved.version)
  if (input.editorCurrent()) input.consume(saved)
}

/**
 * 找出已了结的登记：已启用、试运行失败、角色已删除或已有更新版本。
 * 回执可能早于包含该版本的快照；快照里还没出现的版本继续保留，不能当作过期清掉。
 */
export const settledReadinessKeys = (
  state: Pick<WorkspaceSnapshot, 'roles' | 'roleReadiness' | 'runs'>,
  keys: readonly string[],
): string[] => {
  const active = activeRoles(state)
  return keys.filter((key) => {
    const [id, version] = key.split('@')
    const role = active.find((item) => item.id === id)
    if (!role) return state.roles.some((item) => item.id === id)
    if (role.version !== Number(version)) return role.version > Number(version)
    return ['ready', 'failed'].includes(readinessStep(state, role))
  })
}

export const settleAutoReadiness = (keys: string[]) => {
  const before = requested.size
  for (const key of keys) requested.delete(key)
  if (requested.size !== before) publish()
}

export const autoReadinessKeys = () => snapshot

export const subscribeAutoReadiness = (listener: () => void) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}
