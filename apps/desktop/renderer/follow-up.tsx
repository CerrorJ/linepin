import { useState, useRef, type FormEvent } from 'react'
import type { Task, Run, WorkspaceSnapshot } from '@linepin/agent-team-kernel/protocol'
import { CreateDialog } from './create-dialog'
import { ExecutionScope } from './execution-scope'
import { emptyExecutorDraft, resolveExecutor, type ExecutorDraft } from './executor-choice'
import { ExecutorFields } from './executor-fields'
import { startConversation, suggestedTitle } from './conversation-submission'
import { useLaunchRequests } from './launch-requests'
import { useI18n } from './preferences'
import { runDelivery } from './task-run-history'
import type { WorkspaceActions } from './use-workspace'

interface Context {
  task: Task
  run: Run
  actions: WorkspaceActions
  openTask: (id: string) => void
}

/** 已有交付且没有执行在进行时才能另开；成员的子任务由负责人安排。 */
export const canFollowUp = (task: Task, run: Run | undefined, state: WorkspaceSnapshot) =>
  Boolean(run && runDelivery(state, run.id)) &&
  !task.dispatch &&
  (task.status === 'done' || task.status === 'in_review')

/** 接着做直接在原对话发消息；这里用于换 CLI 或角色另开对话，原对话及其验收保持不变。 */
export const FollowUp = ({ closed, ...props }: Context & { closed: () => void }) => (
  <CreateDialog
    title="换 CLI 或角色另开对话"
    error={props.actions.error}
    autoOpen
    hideTrigger
    onClosed={closed}
  >
    {(close) =>
      props.actions.state && <FollowUpForm {...props} state={props.actions.state} close={close} />
    }
  </CreateDialog>
)

interface FollowUpContext extends Context {
  state: WorkspaceSnapshot
  close: () => void
}

const useFollowUp = (props: FollowUpContext) => {
  const { task, run } = props
  const { t } = useI18n()
  const [reference] = useState(() => {
    const answer = runDelivery(props.state, run.id)?.answer
    return [task.goal, run.executionBranch, answer].filter(Boolean).join('\n')
  })
  const [context, setContext] = useState(reference.slice(0, 12000))
  const [question, setQuestion] = useState('')
  const [draft, setDraft] = useState<ExecutorDraft>(() => originalExecutor(task, run))
  const choice = resolveExecutor(props.state, draft)
  const project = props.state.projects.find((item) => item.id === task.projectId)
  const goal = [question.trim(), context.trim() && t('参考上次交付') + '\n' + context.trim()]
    .filter(Boolean)
    .join('\n\n')
  const submit = useFollowUpSubmit(props, { goal, question, draft })
  return {
    question,
    setQuestion,
    context,
    setContext,
    shortened: reference.length > 12000,
    choice,
    change: (patch: Partial<ExecutorDraft>) => setDraft((current) => ({ ...current, ...patch })),
    project,
    submit,
  }
}

/** 从原对话的角色或团队以及 CLI 开始改选；内置角色等同“不指定角色”。 */
const originalExecutor = (task: Task, { roleSnapshot }: Run): ExecutorDraft => ({
  ...emptyExecutorDraft,
  executor: originalRole(task, roleSnapshot),
  cli: roleSnapshot.cli,
})

const originalRole = (task: Task, role: Run['roleSnapshot']): string => {
  if (task.teamSnapshot) return `team:${task.teamSnapshot.id}`
  return role.builtin ? '' : role.id
}

interface Input {
  goal: string
  question: string
  draft: ExecutorDraft
}

const useFollowUpSubmit = (
  { task, state, actions, openTask, close }: FollowUpContext,
  { goal, question, draft }: Input,
) => {
  const launches = useLaunchRequests()
  const pending = useRef(false)
  return async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const project = state.projects.find((item) => item.id === task.projectId)
    if (!project || !question.trim() || pending.current || actions.busy) return
    pending.current = true
    const form = event.currentTarget
    try {
      const id = await startConversation(actions, {
        project,
        choice: resolveExecutor(state, draft),
        title: suggestedTitle(question.trim()),
        goal,
        acceptanceCriteria: question.trim(),
      })
      if (!id || !form.isConnected) return
      close()
      launches.request(id)
      openTask(id)
    } finally {
      pending.current = false
    }
  }
}

const FollowUpForm = (props: FollowUpContext) => {
  const { t } = useI18n()
  const input = useFollowUp(props)
  if (!input.project) return <p role="alert">{t('请先添加项目')}</p>
  return (
    <form onSubmit={(event) => void input.submit(event)}>
      <p>{t('在同一项目新建对话，仅带入下方文字，不继承工作目录，不改变原验收。')}</p>
      <label>
        {t('新的问题或要求')}
        <textarea
          required
          rows={3}
          maxLength={7800}
          value={input.question}
          onChange={(event) => input.setQuestion(event.target.value)}
        />
      </label>
      <label>
        {t('参考上次交付')}
        <textarea
          rows={4}
          maxLength={12000}
          value={input.context}
          onChange={(event) => input.setContext(event.target.value)}
        />
      </label>
      {input.shortened && <small>{t('内容较长，已截取前 12000 字符，请核对。')}</small>}
      <ExecutorFields
        state={props.state}
        choice={input.choice}
        change={input.change}
        disabled={props.actions.busy}
      />
      <ExecutionScope project={input.project} writable={input.choice.writable} />
      <button className="primary" disabled={props.actions.busy || !input.question.trim()}>
        {t('新建对话并执行')}
      </button>
    </form>
  )
}
