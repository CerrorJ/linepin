import { TaskStatusBadge } from './task-status-badge'
import type { HumanRequest } from '@linepin/agent-team-kernel/protocol'
import type { WorkspaceActions } from './use-workspace'
import { projectLabel } from './direct-workspace'
import { useI18n } from './preferences'
import { HumanRequestForm } from './human-request-form'
import { Icon, type IconName } from './icon'
import { Markdown } from './markdown'
import { SpecDocuments } from './spec-documents'
import './human-requests.css'

export const RunHumanRequests = ({
  runId,
  actions,
}: {
  runId: string
  actions: WorkspaceActions
}) => (
  <>
    {actions.state?.humanRequests
      .filter((request) => request.runId === runId)
      .map((request) => (
        <HumanRequestCard
          key={`${request.id}:${request.version}`}
          request={request}
          actions={actions}
        />
      ))}
  </>
)

const kinds: Record<HumanRequest['payload']['kind'], { label: string; icon: IconName }> = {
  clarification: { label: '澄清问题', icon: 'spark' },
  plan: { label: '方案确认', icon: 'file' },
  spec: { label: '产品方案', icon: 'file' },
  operation: { label: '单次操作审批', icon: 'shield' },
}
const requestStatusLabels = {
  pending: '待处理',
  approved: '已确认',
  answered: '已回答',
  rejected: '已拒绝',
  expired: '已过期',
  cancelled: '已撤销',
}

export const HumanRequestCard = ({
  openTask,
  request,
  actions,
}: {
  request: HumanRequest
  openTask?: (id: string) => void
  actions: WorkspaceActions
}) => {
  const { t } = useI18n()
  const kind = kinds[request.payload.kind]
  const pending = request.status === 'pending'
  return (
    <article
      className="human-request"
      aria-label={t(kind.label)}
      data-status={request.status}
      data-conversation-focus={pending ? '' : undefined}
    >
      <header>
        <span className="human-request-icon">
          <Icon name={kind.icon} />
        </span>
        <div>
          <span className="human-request-kind">{t(kind.label)}</span>
          <h3>{requestTitle(request)}</h3>
        </div>
        {!pending && <span className="badge">{t(requestStatus(request))}</span>}
      </header>
      {openTask && <RequestSource request={request} actions={actions} openTask={openTask} />}
      <HumanRequestContent request={request} />
      {pending ? (
        <HumanRequestForm key={request.id} request={request} actions={actions} />
      ) : (
        <RequestResolution request={request} />
      )}
    </article>
  )
}

/** 方案被退回后角色会接着改，不是拒绝执行。 */
export const requestStatus = ({ payload, status }: HumanRequest) =>
  payload.kind === 'spec' && status === 'rejected' ? '已要求修改' : requestStatusLabels[status]

const requestTitle = ({ payload }: HumanRequest) => {
  if (payload.kind === 'plan' || payload.kind === 'spec') return payload.title
  return payload.kind === 'clarification' ? payload.request.title : payload.request.operation
}

/** 跨项目列表里说明请求来自哪条对话；在对话内部不重复显示。 */
const RequestSource = ({
  request,
  actions,
  openTask,
}: {
  request: HumanRequest
  actions: WorkspaceActions
  openTask: (id: string) => void
}) => {
  const { t } = useI18n()
  const task = actions.state?.tasks.find((item) => item.id === request.taskId)
  const project = actions.state?.projects.find((item) => item.id === request.projectId)
  if (!task) return null
  if (request.status !== 'pending')
    return (
      <p className="human-request-source">
        {projectLabel(project, t)} · {task.title}
      </p>
    )
  return (
    <p className="human-request-source">
      <span>{projectLabel(project, t)}</span>
      <button
        type="button"
        className="link-button"
        data-task-id={task.id}
        onClick={() => openTask(task.id)}
      >
        {task.title}
      </button>
      <TaskStatusBadge
        task={task}
        run={actions.state?.runs.find((run) => run.id === request.runId)}
      />
    </p>
  )
}

const HumanRequestContent = ({ request }: { request: HumanRequest }) => {
  const { t } = useI18n()
  const payload = request.payload
  if (payload.kind === 'clarification')
    return payload.request.intro ? <Markdown text={payload.request.intro} /> : null
  if (payload.kind === 'plan') return <Markdown text={payload.summary} />
  if (payload.kind === 'spec') return <SpecDocuments payload={payload} />
  return (
    <>
      <p className="preserve-text human-request-detail">{payload.request.detail}</p>
      <dl className="human-request-facts">
        <div>
          <dt>{t('影响范围')}</dt>
          <dd>{payload.request.impact}</dd>
        </div>
        <div>
          <dt>{t('回退方式')}</dt>
          <dd>{payload.request.rollback}</dd>
        </div>
      </dl>
    </>
  )
}

const RequestResolution = ({ request }: { request: HumanRequest }) => {
  const { t } = useI18n()
  const decision = request.decision
  return (
    <div className="request-resolution">
      {decision?.decision === 'answered' &&
        decision.answers.map((answer) => (
          <p key={answer.questionId} className="preserve-text">
            {answer.answer}
          </p>
        ))}
      {request.resolutionReason && (
        <p className="preserve-text">
          {request.actor?.channel === 'kernel'
            ? t(request.resolutionReason)
            : request.resolutionReason}
        </p>
      )}
      {request.actor && (
        <p className="field-note">
          {t('处理来源：')}
          {t(
            request.actor.channel === 'kernel'
              ? '系统'
              : request.actor.channel === 'feishu'
                ? '飞书'
                : '桌面',
          )}
        </p>
      )}
    </div>
  )
}
