import type { SafeStorage } from 'electron'
import type { SecretEncryption } from './model-vault'

type Storage = Pick<
  SafeStorage,
  'encryptString' | 'decryptString' | 'isEncryptionAvailable' | 'encryptStringAsync'
>

/**
 * Electron 42 首次加载 safeStorage 时也会异步访问 macOS 钥匙串。
 * 等异步初始化结束再做首次同步检查，避免两个后端同时创建同一条目。
 * 探针只使用常量，不存储结果。用户凭据继续沿用现有同步格式。
 */
export const systemEncryption = (
  storage: () => Storage,
  platform: NodeJS.Platform,
): SecretEncryption => {
  let initialized: Promise<boolean> | undefined
  return {
    async available() {
      try {
        const backend = storage()
        if (platform === 'darwin') {
          initialized ??= backend.encryptStringAsync('Linepin readiness').then(() => true)
          if (!(await waitForInitialization(initialized))) return false
        }
        return backend.isEncryptionAvailable()
      } catch {
        initialized = undefined
        return false
      }
    },
    encrypt: (value) => storage().encryptString(value),
    decrypt: (value) => storage().decryptString(value),
  }
}

// 钥匙串可能等待系统交互。在内核 10 秒请求期限内留出读盘和回执时间，超时后仍共用同一次初始化。
const waitForInitialization = async (ready: Promise<boolean>) => {
  let timer: ReturnType<typeof setTimeout> | undefined
  const timeout = new Promise<boolean>((resolve) => {
    timer = setTimeout(() => resolve(false), 8_000)
  })
  try {
    return await Promise.race([ready, timeout])
  } finally {
    clearTimeout(timer)
  }
}
