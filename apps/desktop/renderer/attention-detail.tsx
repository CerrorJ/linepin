import type { AttentionItem } from './attention-items'
import { AgentHeading } from './agent-heading'
import { ChangeCard } from './change-card'
import { HumanRequestCard } from './human-request-card'
import { Markdown } from './markdown'
import { useI18n } from './preferences'
import { ReviewBar } from './review-bar'
import { runFailureText } from './run-failure-text'
import { runDelivery } from './task-run-history'
import type { WorkspaceActions } from './use-workspace'

interface DetailContext {
  item: AttentionItem
  actions: WorkspaceActions
  openTask: (id: string) => void
}

export const AttentionDetail = ({ item, actions, openTask }: DetailContext) =>
  item.kind === 'request' ? (
    <div className="attention-detail">
      <HumanRequestCard request={item.request} actions={actions} openTask={openTask} />
    </div>
  ) : (
    <TaskAttention item={item} actions={actions} openTask={openTask} />
  )

/** 待验收的结论、改动和决定放在一起；未成功的执行说明原因，继续处理要回到对话。 */
const TaskAttention = ({ item, actions, openTask }: DetailContext) => {
  const { t } = useI18n()
  const { task, run } = item
  const state = actions.state
  if (!state) return null
  const delivery = run && runDelivery(state, run.id)
  const open = () => openTask(task.id)
  return (
    <section className="attention-detail" aria-label={task.title}>
      <header>
        <h2>{task.title}</h2>
        <button type="button" data-task-id={task.id} onClick={open}>
          {t('打开对话')}
        </button>
      </header>
      {run && (
        <div className="task-agent-message">
          <AgentHeading run={run} />
          {delivery?.answer ? (
            <Markdown text={delivery.answer} />
          ) : task.status === 'in_progress' ? (
            <p>{t('打开对话查看进展。')}</p>
          ) : (
            <p>
              {t(run.status === 'failed' ? runFailureText(run.failureCode) : '打开对话查看进展。')}
            </p>
          )}
        </div>
      )}
      {run && (
        <>
          <ChangeCard task={task} run={run} state={state} actions={actions} openTask={openTask} />
          <ReviewBar
            task={task}
            run={run}
            state={state}
            actions={actions}
            openTask={openTask}
            revise={open}
          />
        </>
      )}
    </section>
  )
}
