import type { SafeStorage } from 'electron'
import type { SecretEncryption } from './model-vault'

type Storage = Pick<
  SafeStorage,
  'encryptString' | 'decryptString' | 'isEncryptionAvailable' | 'isAsyncEncryptionAvailable'
>

/**
 * Electron 42 首次加载 safeStorage 时也会异步访问 macOS 钥匙串。
 * 等后台初始化结束再做首次同步检查，避免两个后端同时创建同一条目。
 * 不向尚未就绪的后端提交加密操作，用户凭据沿用原同步格式。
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
          initialized ??= waitForInitialization(backend).finally(() => {
            initialized = undefined
          })
          if (!(await initialized)) return false
        }
        return backend.isEncryptionAvailable()
      } catch {
        return false
      }
    },
    encrypt: (value) => storage().encryptString(value),
    decrypt: (value) => storage().decryptString(value),
  }
}

// 在内核 10 秒请求期限内留出读盘和回执时间。超时后停止轮询，下一次请求可重新检查。
const waitForInitialization = async (backend: Storage) => {
  let poll: ReturnType<typeof setTimeout> | undefined
  let stopped = false
  const ready = new Promise<boolean>((resolve) => {
    const check = async () => {
      try {
        if (await backend.isAsyncEncryptionAvailable()) resolve(true)
        else if (!stopped) poll = setTimeout(check, 50)
      } catch {
        resolve(false)
      }
    }
    void check()
  })
  let timer: ReturnType<typeof setTimeout> | undefined
  const timeout = new Promise<boolean>((resolve) => {
    timer = setTimeout(() => resolve(false), 8_000)
  })
  try {
    return await Promise.race([ready, timeout])
  } finally {
    stopped = true
    clearTimeout(poll)
    clearTimeout(timer)
  }
}
