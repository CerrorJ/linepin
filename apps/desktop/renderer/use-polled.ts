import { useEffect, useRef, useState } from 'react'

/** 定时读取一项只读状态；读取失败时保留上次结果，由工作台快照提示断线。 */
export const usePolled = <T>(read: () => Promise<T>, interval: number): T | undefined => {
  const [value, setValue] = useState<T>()
  const latest = useRef(read)
  useEffect(() => {
    latest.current = read
  })
  useEffect(() => {
    let active = true
    const refresh = async () => {
      try {
        const next = await latest.current()
        if (active) setValue(next)
      } catch {
        // 维护切换或断线期间没有可信的状态。
      }
    }
    void refresh()
    const timer = setInterval(() => void refresh(), interval)
    return () => {
      active = false
      clearInterval(timer)
    }
  }, [interval])
  return value
}
