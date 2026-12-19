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

/** 已启用、试运行失败或角色已有新版本时移除登记，避免长期堆积。 */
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
