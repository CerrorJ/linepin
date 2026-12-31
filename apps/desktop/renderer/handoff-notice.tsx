import type { HumanRequest, Task, WorkspaceSnapshot } from '@linepin/agent-team-kernel/protocol'
import { cliDisplayName } from './default-executors'
import { latestTaskRun } from './task-display'
import { useI18n } from './preferences'
import type { useTaskRunInput } from './use-task-run-input'
import './handoff.css'

export const canSwitchCli = (task: Task, state: WorkspaceSnapshot) =>
  !task.parentTaskId &&
  task.status !== 'in_progress' &&
  latestTaskRun(state.runs, task.id)?.processState === 'confirmed_ended'

export const HandoffNotice = ({
  task,
  state,
  input,
}: {
  task: Task
  state: WorkspaceSnapshot
  input: ReturnType<typeof useTaskRunInput>
}) => {
  const { t } = useI18n()
  if (!input.switching || !input.current || !input.cli) return null
  const run = latestTaskRun(state.runs, task.id)
  return (
    <section className="handoff-notice" aria-label={t('交接预览')}>
      <strong>
        {cliDisplayName[input.current]} → {cliDisplayName[input.cli]}
      </strong>
      <span>{t('沿用当前工作目录')}</span>
      <button type="button" className="quiet" onClick={() => input.changeCli()}>
        {t('取消切换')}
      </button>
      <p>{t('发送后将把目标、补充和历史回复交给所选服务。旧审批失效，附件请重新选择。')}</p>
      <details>
        <summary>{t('核对交接内容')}</summary>
        <p>{run?.executionBranch}</p>
        <p>{run?.workDirectory}</p>
        <p>{t('项目与角色说明、验收条件也会随任务发送。')}</p>
        <p>{task.goal}</p>
        {task.supplements?.map((note) => (
          <p key={note.id}>{note.text}</p>
        ))}
        <HandoffHistory state={state} task={task} />
        <p>{t('同时保留退回意见和澄清答复。较早的长记录可供新 CLI 按需读取。')}</p>
      </details>
    </section>
  )
}

const HandoffHistory = ({ state, task }: { state: WorkspaceSnapshot; task: Task }) => {
  const feedback = new Map(state.acceptances.map((a) => [a.deliveryId, a.reason]))
  return (
    <>
      {state.deliveries
        .filter((d) => d.taskId === task.id)
        .map((item) => (
          <div key={item.id}>
            <p>{item.answer}</p>
            <p>{feedback.get(item.id)}</p>
          </div>
        ))}
      {state.humanRequests
        .filter((q) => q.taskId === task.id)
        .map((q) => (
          <HandoffClarification key={q.id} item={q} />
        ))}
    </>
  )
}

const HandoffClarification = ({ item }: { item: HumanRequest }) => {
  const { payload, decision } = item
  if (payload.kind !== 'clarification' || decision?.decision !== 'answered') return null
  return (
    <div>
      <strong>{payload.request.title}</strong>
      <p>{payload.request.intro}</p>
      {payload.request.questions.map((question) => (
        <div key={question.id}>
          <p>{question.prompt}</p>
          <p>{question.options.map((o) => o.label).join(' · ')}</p>
          <p>{decision.answers.find((a) => a.questionId === question.id)?.answer}</p>
        </div>
      ))}
    </div>
  )
}
