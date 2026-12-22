import { useEffect, useRef, useState } from 'react'
import type { ProjectFeishuInput, ProjectFeishuStatus } from '@linepin/agent-team-kernel/protocol'
import { workflow } from './desktop-api'
import { translateError } from './error-messages'
import { useI18n } from './preferences'

const changed = 'linepin-project-feishu-changed'
type Draft<T> = T extends { version: number } ? Omit<T, 'version' | 'projectId'> : never
type Change = Draft<ProjectFeishuInput>

// 已关联或上次读取失败时轮询；读取成功且未关联则停止，等变更事件再读。刷新不能覆盖更晚的变更回执或清除操作错误。
export const useProjectFeishu = (projectId: string) => {
  const { language, t } = useI18n()
  const { status, setStatus, writing, sequence, offline } = useChannelStatus(projectId)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const change = async (input: Change) => {
    if (!status || writing.current) return false
    writing.current = true
    sequence.current++
    setBusy(true)
    setError('')
    try {
      setStatus(await workflow().projectFeishu({ ...input, projectId, version: status.version }))
      window.dispatchEvent(new Event(changed))
      return true
    } catch (reason) {
      setError(translateError(String(reason), language === 'en') ?? t('飞书操作未完成，请重试。'))
      return false
    } finally {
      writing.current = false
      setBusy(false)
    }
  }
  return { status, busy, error: error || (offline ? t('暂时无法读取飞书状态。') : ''), change }
}
export type ProjectChannel = ReturnType<typeof useProjectFeishu>

const useChannelStatus = (projectId: string) => {
  const [status, setStatus] = useState<ProjectFeishuStatus>()
  const [offline, setOffline] = useState(false)
  const sequence = useRef(0)
  const writing = useRef(false)
  const linked = !!status?.group
  useEffect(() => {
    let reading = false
    const refresh = async () => {
      if (reading || writing.current) return
      reading = true
      const token = ++sequence.current
      try {
        const result = await workflow().projectFeishu({ action: 'status', projectId })
        if (sequence.current !== token) return
        setStatus(result)
        setOffline(false)
      } catch {
        if (sequence.current === token) setOffline(true)
      } finally {
        reading = false
      }
    }
    void refresh()
    window.addEventListener(changed, refresh)
    const timer = linked || offline ? window.setInterval(refresh, 4000) : undefined
    return () => {
      sequence.current++
      window.removeEventListener(changed, refresh)
      window.clearInterval(timer)
    }
  }, [projectId, linked, offline])
  return { status, setStatus, writing, sequence, offline }
}
