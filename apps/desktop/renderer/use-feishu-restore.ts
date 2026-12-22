import { useCallback, useEffect, useState } from 'react'
import type { FeishuRestoreStatus, FeishuRestoreTarget } from '@linepin/agent-team-kernel/protocol'
import { workflow } from './desktop-api'

const changed = 'linepin-feishu-restore-changed'

/** 恢复自备份的飞书关联逐项确认；状态只在打开和确认后读取，不轮询。 */
export const useFeishuRestore = () => {
  const [status, setStatus] = useState<FeishuRestoreStatus>()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const read = useCallback(async () => {
    try {
      setStatus(await workflow().feishuRestore({ action: 'status' }))
    } catch (reason) {
      setError(message(reason))
    }
  }, [])
  useEffect(() => {
    void read()
    const refresh = () => void read()
    window.addEventListener(changed, refresh)
    return () => window.removeEventListener(changed, refresh)
  }, [read])
  const confirm = async (targets: FeishuRestoreTarget[]) => {
    if (busy || !status?.restoreId || !targets.length) return
    setBusy(true)
    setError('')
    try {
      const { restoreId } = status
      setStatus(await workflow().feishuRestore({ action: 'confirm', restoreId, targets }))
      window.dispatchEvent(new Event(changed))
    } catch (reason) {
      setError(message(reason))
    } finally {
      setBusy(false)
    }
  }
  return { status, error, busy, confirm }
}

const message = (reason: unknown) => (reason instanceof Error ? reason.message : '操作未完成')
