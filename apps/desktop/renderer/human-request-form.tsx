import { useState } from 'react'
import type { HumanRequest, HumanDecision } from '@linepin/agent-team-kernel/protocol'
import type { WorkspaceActions } from './use-workspace'
import { useI18n } from './preferences'
import { ClarificationForm } from './human-clarification-form'
import { RejectionForm } from './human-rejection-form'

interface Context {
  request: HumanRequest
  actions: WorkspaceActions
}

/** 同意是一次点击；拒绝会结束执行，要求修改方案会让角色接着改，两者都要先写明原因。 */
export const HumanRequestForm = ({ request, actions }: Context) => {
  const [rejecting, setRejecting] = useState(false)
  const resolve = (response: HumanDecision) =>
    actions.execute({
      type: 'human.resolve',
      requestId: request.id,
      expectedVersion: request.version,
      expectedDigest: request.digest,
      response,
    })
  if (rejecting)
    return (
      <div className="human-request-form">
        <RejectionForm
          revising={request.payload.kind === 'spec'}
          busy={actions.busy}
          resolve={resolve}
          cancel={() => setRejecting(false)}
        />
      </div>
    )
  const decline = (
    <DeclineButton
      label={request.payload.kind === 'spec' ? '要求修改…' : '拒绝…'}
      busy={actions.busy}
      open={() => setRejecting(true)}
    />
  )
  return (
    <div className="human-request-form">
      {request.payload.kind === 'clarification' ? (
        <ClarificationForm request={request.payload.request} busy={actions.busy} resolve={resolve}>
          {decline}
        </ClarificationForm>
      ) : (
        <ApproveActions request={request} actions={actions} resolve={resolve}>
          {decline}
        </ApproveActions>
      )}
      <RequestNote request={request} />
    </div>
  )
}

const DeclineButton = ({
  label,
  busy,
  open,
}: {
  label: string
  busy: boolean
  open: () => void
}) => {
  const { t } = useI18n()
  return (
    <button type="button" disabled={busy} onClick={open}>
      {t(label)}
    </button>
  )
}

const approveLabels: Record<HumanRequest['payload']['kind'], string> = {
  clarification: '',
  plan: '确认方案并继续',
  spec: '确认方案',
  operation: '批准本次操作并继续',
}

const ApproveActions = ({
  request,
  actions,
  resolve,
  children,
}: Context & {
  resolve: (response: HumanDecision) => Promise<unknown>
  children: React.ReactNode
}) => {
  const { t } = useI18n()
  return (
    <div className="human-request-actions">
      <button
        type="button"
        className="primary"
        data-shortcut="accept"
        disabled={actions.busy}
        onClick={() => void resolve({ decision: 'approved' })}
      >
        {t(approveLabels[request.payload.kind])}
      </button>
      {children}
    </div>
  )
}

/** 说明授权边界与期限；批准只对这一次请求有效，不提供“总是允许”。 */
const RequestNote = ({ request }: { request: HumanRequest }) => {
  const { t, language } = useI18n()
  const expires = new Date(request.expiresAt).toLocaleString(language, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
  return (
    <p className="field-note">
      {request.payload.kind === 'operation' && (
        <>{t('批准仅针对本次请求，不扩大角色的工具权限。')} </>
      )}
      {t('有效至：')}
      {expires}
    </p>
  )
}
