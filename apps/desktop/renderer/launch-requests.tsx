import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'

/**
 * 记录“用户已表达要执行”的任务。发送对话、点击开始或要求修改后登记；
 * 任务页据此原位自动检查并启动，内核回执或用户取消后清除。只存在于本窗口内存，
 * 重启后不会自动重放启动，避免在用户不知情时产生新的 Run。
 */
interface LaunchRequests {
  requested: (taskId: string) => boolean
  request: (taskId: string) => void
  settle: (taskId: string) => void
}

const Context = createContext<LaunchRequests | null>(null)

export const LaunchRequestsProvider = ({ children }: { children: ReactNode }) => {
  const [ids, setIds] = useState<ReadonlySet<string>>(() => new Set())
  const request = useCallback(
    (taskId: string) => setIds((current) => new Set(current).add(taskId)),
    [],
  )
  const settle = useCallback(
    (taskId: string) =>
      setIds((current) => {
        if (!current.has(taskId)) return current
        const next = new Set(current)
        next.delete(taskId)
        return next
      }),
    [],
  )
  const value = useMemo(
    () => ({ requested: (taskId: string) => ids.has(taskId), request, settle }),
    [ids, request, settle],
  )
  return <Context.Provider value={value}>{children}</Context.Provider>
}

export const useLaunchRequests = (): LaunchRequests => {
  const context = useContext(Context)
  if (!context) throw new Error('LAUNCH_REQUESTS_PROVIDER_MISSING')
  return context
}
