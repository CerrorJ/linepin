import { useState } from 'react'
import type { WorkspaceSnapshot } from '@linepin/agent-team-kernel/protocol'
import { useI18n } from './preferences'
import { tokenText } from './run-usage-text'
import { dismissReminder, readUsageLimit, reminderDismissed } from './usage-reminder'
import { usageSummary } from './usage-summary'

/** 超过自己设的提醒线时说明一次；只提醒，不会停止或阻止执行。 */
export const UsageNotice = ({ state }: { state: WorkspaceSnapshot | undefined }) => {
  const { t } = useI18n()
  const [, redraw] = useState(0)
  const limit = readUsageLimit()
  const now = new Date()
  if (!state || !limit || reminderDismissed(now)) return null
  const { total } = usageSummary(state, '本月', now)
  if (total < limit * 1_000_000) return null
  return (
    <div className="workspace-notice" role="status">
      <p>{t('本月已用 N tokens，超过了你设的提醒线。').replace('N', tokenText(total))}</p>
      <button
        type="button"
        className="quiet"
        onClick={() => {
          dismissReminder(now)
          redraw((value) => value + 1)
        }}
      >
        {t('本月不再提醒')}
      </button>
    </div>
  )
}
