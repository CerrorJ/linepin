/**
 * 方案A：角色新版本保存后自动试运行、通过即启用。
 * 开关只是界面偏好（默认开启）；登记表只在本次窗口内有效，重启后不会补跑历史版本。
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

const requested = new Set<string>()
const listeners = new Set<() => void>()
let snapshot: readonly string[] = []

export const requestAutoReadiness = (roleId: string, version: number) => {
  if (!autoTrialEnabled()) return
  requested.add(`${roleId}@${version}`)
  snapshot = [...requested]
  for (const listener of listeners) listener()
}

export const autoReadinessKeys = () => snapshot

export const subscribeAutoReadiness = (listener: () => void) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}
