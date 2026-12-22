import { useState, useRef, type FormEvent } from 'react'
import type { Task, Run, RoleVersion } from '@linepin/agent-team-kernel/protocol'
import { activeRoles } from './active-roles'
import { CreateDialog } from './create-dialog'
import { ExecutionScope } from './execution-scope'
import { TaskRoleSelect, suggestedTitle } from './task-create'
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

/** 追问使用项目内新任务。用户核对带入的文字，旧任务及其验收保持原样。 */
export const FollowUp = (props: Context) => (
  <div className="follow-up">
    <CreateDialog
      title={props.task.status === 'done' ? '基于此结果继续' : '单独追问'}
      error={props.actions.error}
      primary={false}
      quiet
    >
      {(close) => <FollowUpForm {...props} close={close} />}
    </CreateDialog>
  </div>
)

interface FollowUpContext extends Context {
  close: () => void
}

const useFollowUp = (props: FollowUpContext) => {
  const { task, run, actions } = props
  const { t } = useI18n()
  const [reference] = useState(() => {
    const answer = actions.state && runDelivery(actions.state, run.id)?.answer
    return [task.goal, run.executionBranch, answer].filter(Boolean).join('\n')
  })
  const [context, setContext] = useState(reference.slice(0, 12000))
  const [question, setQuestion] = useState('')
  const [choice, select] = useState(() => preferredRole(props))
  const roles = actions.state ? activeRoles(actions.state) : []
  const role = roles.find((item) => item.id === choice)
  const project = actions.state?.projects.find((item) => item.id === task.projectId)
  const goal = [question.trim(), context.trim() && t('参考上次交付') + '\n' + context.trim()]
    .filter(Boolean)
    .join('\n\n')
  const submit = useFollowUpSubmit(props, { goal, question, role })
  return {
    question,
    setQuestion,
    context,
    setContext,
    shortened: reference.length > 12000,
    writableQuestion: role?.permission === 'workspace-write' && task.status === 'in_review',
    select,
    role,
    roles,
    project,
    submit,
  }
}

const preferredRole = ({ actions, run }: Context) => {
  const roles = actions.state ? activeRoles(actions.state) : []
  const original = roles.find((role) => role.id === run.roleSnapshot.id)
  return original?.id ?? ''
}

interface Input {
  goal: string
  question: string
  role: RoleVersion | undefined
}

const useFollowUpSubmit = (
  { task, actions, openTask, close }: FollowUpContext,
  { goal, question, role }: Input,
) => {
  const launches = useLaunchRequests()
  const pending = useRef(false)
  return async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!role || !question.trim() || pending.current || actions.busy) return
    pending.current = true
    const form = event.currentTarget
    try {
      const result = await actions.execute({
        type: 'task.create',
        title: suggestedTitle(question.trim()),
        projectId: task.projectId,
        goal,
        acceptanceCriteria: question.trim(),
        roleId: role.id,
        requirementRef: null,
      })
      if (!result || !form.isConnected) return
      close()
      launches.request(result.id)
      openTask(result.id)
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
      <TaskRoleSelect roles={input.roles} choice={input.role?.id ?? ''} select={input.select} />
      {input.writableQuestion && (
        <p className="field-note">{t('此执行者可改文件。只想提问时，请选择只读角色。')}</p>
      )}
      <ExecutionScope project={input.project} roles={input.role ? [input.role] : []} />
      <button
        className="primary"
        disabled={props.actions.busy || !input.role || !input.question.trim()}
      >
        {t('新建对话并执行')}
      </button>
    </form>
  )
}
