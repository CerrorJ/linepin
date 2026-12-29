import { useEffect, useState } from 'react'
import {
  kernelHealthSchema,
  type KernelHealth,
  type WorkspaceSnapshot,
} from '@linepin/agent-team-kernel/protocol'
import { workflow } from './desktop-api'
import { useI18n } from './preferences'
import { UsageNotice } from './usage-notice'
import { useFeishuRestore } from './use-feishu-restore'
import './owner-confirmation.css'

/** 跨页面都需要知道的内核状态；没有异常时不占位置。 */
export const WorkspaceNotices = ({ state }: { state: WorkspaceSnapshot | undefined }) => {
  const { t } = useI18n()
  const health = useKernelHealth()
  const restored = useFeishuRestore().status?.pending.length ?? 0
  return (
    <>
      <UsageNotice state={state} />
      {health?.state === 'degraded' && (
        <div className="workspace-notice" role="alert">
          <p>
            {t(
              '保存执行状态时出错，已暂停新的执行。正在运行的任务仍可停止；请检查磁盘空间，然后完全退出并重新打开应用。',
            )}
          </p>
        </div>
      )}
      {restored > 0 && (
        <div className="workspace-notice" role="status">
          <p>{t('从备份恢复的飞书关联尚未确认，目前不会同步。请到“设置 › 数据与备份”确认。')}</p>
        </div>
      )}
    </>
  )
}

/** 读取失败时保留上次结果；连接中断由工作台快照提示，不在这里重复报错。 */
const useKernelHealth = () => {
  const [health, setHealth] = useState<KernelHealth>()
  useEffect(() => {
    let active = true
    const read = async () => {
      try {
        const value = kernelHealthSchema.parse(await workflow().health())
        if (active) setHealth(value)
      } catch {
        // 维护切换或断线期间没有可信的健康状态。
      }
    }
    void read()
    const timer = setInterval(() => void read(), 5000)
    return () => {
      active = false
      clearInterval(timer)
    }
  }, [])
  return health
}
