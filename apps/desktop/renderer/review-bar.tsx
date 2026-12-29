import { useRef } from 'react'
import type { Run, Task, WorkspaceSnapshot } from '@linepin/agent-team-kernel/protocol'
import type { WorkspaceActions } from './use-workspace'
import { composerInputId } from './composer-mode'
import { FollowUp } from './follow-up'
import { useI18n } from './preferences'
import { runWorkspaceMode } from './run-workspace-mode'
import { deliveryReviewView } from './task-run-history'

interface ReviewContext {
  openTask: (id: string) => void
  task: Task
  run: Run | undefined
  state: WorkspaceSnapshot
  actions: WorkspaceActions
  /** 缺省时聚焦当前对话的输入框；不在对话里时由页面决定去哪里写修改意见。 */
  revise?: () => void
}

/**
 * 待验收的决定固定在输入框上方，回复再长也不用滚动去找。
 * 是否可决定由 deliveryReviewView 判断，界面不自行推断；验收只提交内核命令，不合并代码。
 */
export const ReviewBar = ({ task, run, state, actions, openTask, revise }: ReviewContext) => {
  const { t } = useI18n()
  const view = run && deliveryReviewView(state, run)
  if (!run || !view?.offerDecision || !view.delivery) return null
  return (
    <section className="review-bar" aria-label={t('验收决定')}>
      <p>
        <strong>{t('结果等你验收')}</strong>
        <span>
          {t(
            runWorkspaceMode(run) === 'shared'
              ? '文件已直接写入，要求修改不会撤销。'
              : '验收后可以再决定是否合并到项目。',
          )}
        </span>
      </p>
      <div className="review-bar-actions">
        <FollowUp task={task} run={run} actions={actions} openTask={openTask} />
        <button
          type="button"
          onClick={revise ?? (() => focusComposer(task.id))}
          disabled={actions.busy}
        >
          {t('要求修改')}
        </button>
        <AcceptButton task={task} deliveryId={view.delivery.id} actions={actions} />
      </div>
    </section>
  )
}

const AcceptButton = ({
  task,
  deliveryId,
  actions,
}: {
  task: Task
  deliveryId: string
  actions: WorkspaceActions
}) => {
  const { t } = useI18n()
  const pending = useRef(false)
  const accept = async () => {
    if (pending.current || actions.busy) return
    pending.current = true
    try {
      await actions.execute({
        type: 'delivery.accept',
        deliveryId,
        expectedTaskVersion: task.version,
        decision: 'accepted',
        reason: '',
      })
    } finally {
      pending.current = false
    }
  }
  return (
    <button
      type="button"
      className="primary"
      data-shortcut="accept"
      onClick={() => void accept()}
      disabled={actions.busy}
    >
      {t('验收通过')}
    </button>
  )
}

const focusComposer = (taskId: string) => document.getElementById(composerInputId(taskId))?.focus()
