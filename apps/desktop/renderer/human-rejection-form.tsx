import { useState } from 'react'
import type { HumanDecision } from '@linepin/agent-team-kernel/protocol'
import { useI18n } from './preferences'

/** 拒绝会结束执行；产品方案则是带着意见回到原会话继续修改。 */
export const RejectionForm = ({
  revising = false,
  busy,
  resolve,
  cancel,
}: {
  revising?: boolean
  busy: boolean
  cancel: () => void
  resolve: (response: HumanDecision) => Promise<unknown>
}) => {
  const { t } = useI18n()
  const [reason, setReason] = useState('')
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        void resolve({ decision: 'rejected', reason: reason.trim() })
      }}
    >
      <label>
        {t(revising ? '要修改什么' : '拒绝原因')}
        <textarea
          value={reason}
          maxLength={20000}
          rows={2}
          required
          autoFocus
          onChange={(event) => setReason(event.target.value)}
        />
      </label>
      <div className="human-request-actions">
        <button className={revising ? 'primary' : 'danger'} disabled={busy || !reason.trim()}>
          {t(revising ? '提交修改意见' : '拒绝并结束本次执行')}
        </button>
        <button type="button" onClick={cancel}>
          {t('返回')}
        </button>
      </div>
    </form>
  )
}
