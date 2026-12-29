const limitKey = 'weftpilot.usage-limit'
const dismissedKey = 'weftpilot.usage-dismissed'

/** 每月提醒线，单位为百万 tokens；没有设置时返回 undefined。 */
export const readUsageLimit = (): number | undefined => {
  try {
    const value = Number(localStorage.getItem(limitKey))
    return Number.isFinite(value) && value > 0 ? value : undefined
  } catch {
    return undefined
  }
}

export const saveUsageLimit = (value: number | undefined): void => {
  try {
    if (value) localStorage.setItem(limitKey, String(value))
    else localStorage.removeItem(limitKey)
    localStorage.removeItem(dismissedKey)
  } catch {
    /* 存储不可用时不提醒，不影响执行。 */
  }
}

const month = (now: Date) => `${now.getFullYear()}-${now.getMonth() + 1}`

export const reminderDismissed = (now: Date): boolean => {
  try {
    return localStorage.getItem(dismissedKey) === month(now)
  } catch {
    return true
  }
}

export const dismissReminder = (now: Date): void => {
  try {
    localStorage.setItem(dismissedKey, month(now))
  } catch {
    /* 下次打开仍会提醒。 */
  }
}
