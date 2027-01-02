import { kernelHealthSchema, type WorkspaceSnapshot } from '@linepin/agent-team-kernel/protocol'
import { workflow } from './desktop-api'
import { useI18n } from './preferences'
import { KernelNotice, NotificationPrompt, UpdateNotice } from './system-notices'
import { usePolled } from './use-polled'
import { UsageNotice } from './usage-notice'
import { useFeishuRestore } from './use-feishu-restore'
import './owner-confirmation.css'

/** 跨页面都需要知道的内核状态；没有异常时不占位置。 */
export const WorkspaceNotices = ({
  state,
  place,
}: {
  state: WorkspaceSnapshot | undefined
  place: string
}) => {
  const { t } = useI18n()
  const health = usePolled(async () => kernelHealthSchema.parse(await workflow().health()), 5000)
  const restored = useFeishuRestore().status?.pending.length ?? 0
  return (
    <>
      <KernelNotice />
      <NotificationPrompt state={state} place={place} />
      <UpdateNotice />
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
