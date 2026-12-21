import { setTimeout as delay } from 'node:timers/promises'

// 恢复一次、安装和升级各一次。仅预检匿名 Git Trees 配额，附件仍由真实应用直接下载。
export const quotaWaitMs = (core, now) => {
  if (!Number.isSafeInteger(core?.remaining) || core.remaining < 0 || core.remaining >= 3) return 0
  if (!Number.isSafeInteger(core.reset)) return 0
  const wait = core.reset * 1000 - now
  return wait > 0 && wait <= 3_600_000 ? wait + 2_000 : 0
}

const readQuota = async () => {
  try {
    const response = await fetch('https://api.github.com/rate_limit', {
      redirect: 'error',
      signal: AbortSignal.timeout(10_000),
      headers: { 'User-Agent': 'Linepin-CI' },
    })
    if (response.ok) return (await response.json()).resources.core
  } catch {
    // 预检不可用不能跳过实际的匿名下载验证。
  }
  return undefined
}

if (import.meta.main) {
  const core = await readQuota()
  const wait = quotaWaitMs(core, Date.now())
  console.log('LINEPIN_PUBLIC_SKILL_QUOTA', {
    remaining: Number.isSafeInteger(core?.remaining) ? core.remaining : 'unknown',
    waitSeconds: Math.ceil(wait / 1000),
  })
  if (wait) await delay(wait)
}
