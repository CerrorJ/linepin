import { useState } from 'react'
import type { HumanDecision, HumanRequest } from '@linepin/agent-team-kernel/protocol'
import { useI18n } from './preferences'

const submitLabels: Record<HumanRequest['payload']['kind'], string> = {
  spec: '提交修改意见',
  operation: '拒绝并让它收尾',
  plan: '拒绝并结束本次执行',
  clarification: '拒绝并结束本次执行',
}

/** 方案带着意见回到原会话修改，单次操作不执行并让 CLI 收尾汇报；其余拒绝会结束执行。 */
export const RejectionForm = ({
  kind,
  busy,
  resolve,
  cancel,
}: {
  kind: HumanRequest['payload']['kind']
  busy: boolean
  cancel: () => void
  resolve: (response: HumanDecision) => Promise<unknown>
}) => {
  const { t } = useI18n()
  const [reason, setReason] = useState('')
  const revising = kind === 'spec'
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
          {t(submitLabels[kind])}
        </button>
        <button type="button" onClick={cancel}>
          {t('返回')}
        </button>
      </div>
    </form>
  )
}
