import { useState, type FormEvent } from 'react'
import type { Project, Schedule, WorkspaceSnapshot } from '@linepin/agent-team-kernel/protocol'
import { directWorkspace, ownProjects } from './direct-workspace'
import { CreateDialog } from './create-dialog'
import { resolveExecutor } from './executor-choice'
import { ExecutorFields } from './executor-fields'
import { Icon } from './icon'
import { useI18n } from './preferences'
import {
  newScheduleDraft,
  savedScheduleDraft,
  scheduleCommand,
  type ScheduleDraft,
} from './schedule-draft'
import { ScheduleTimingFields } from './schedule-timing-fields'
import type { WorkspaceActions } from './use-workspace'

interface EditorContext {
  state: WorkspaceSnapshot
  actions: WorkspaceActions
}

export const ScheduleCreate = ({ state, actions }: EditorContext) => (
  <CreateDialog title="新建定时任务" error={actions.error} triggerIcon={<Icon name="plus" />}>
    {(close) => <ScheduleForm state={state} actions={actions} close={close} />}
  </CreateDialog>
)

export const ScheduleEdit = ({
  schedule,
  closed,
  ...context
}: EditorContext & { schedule: Schedule; closed: () => void }) => (
  <CreateDialog
    title="编辑定时任务"
    error={context.actions.error}
    autoOpen
    hideTrigger
    onClosed={closed}
  >
    {(close) => <ScheduleForm {...context} schedule={schedule} close={close} />}
  </CreateDialog>
)

const newestProject = (state: WorkspaceSnapshot) =>
  ownProjects(state).sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0]?.id ??
  directWorkspace

const ScheduleForm = ({
  state,
  actions,
  schedule,
  close,
}: EditorContext & { schedule?: Schedule; close: () => void }) => {
  const { t } = useI18n()
  const [draft, setDraft] = useState<ScheduleDraft>(() =>
    schedule ? savedScheduleDraft(state, schedule) : newScheduleDraft(newestProject(state)),
  )
  const change = (patch: Partial<ScheduleDraft>) =>
    setDraft((current) => ({ ...current, ...patch }))
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (actions.busy) return
    // 编辑依据是打开时看到的版本；期间被改动时由内核拒绝，不覆盖别处的修改。
    const command = await scheduleCommand(actions, draft, schedule)
    if (command && (await actions.execute(command))) close()
  }
  return (
    <form className="schedule-form" onSubmit={(event) => void submit(event)}>
      <PromptField value={draft.prompt} change={change} />
      <ProjectField projects={ownProjects(state)} value={draft.projectId} change={change} />
      <div className="schedule-executor" role="group" aria-label={t('由谁执行')}>
        <span>{t('由谁执行')}</span>
        <ExecutorFields
          state={state}
          choice={resolveExecutor(state, draft)}
          change={change}
          disabled={actions.busy}
        />
      </div>
      <ScheduleTimingFields
        timing={draft.timing}
        change={(patch) => change({ timing: { ...draft.timing, ...patch } })}
      />
      <button type="submit" className="primary" disabled={actions.busy}>
        {t('保存')}
      </button>
    </form>
  )
}

const PromptField = ({
  value,
  change,
}: {
  value: string
  change: (patch: Pick<ScheduleDraft, 'prompt'>) => void
}) => {
  const { t } = useI18n()
  return (
    <label>
      {t('要做什么')}
      <textarea
        name="prompt"
        rows={4}
        maxLength={2000}
        value={value}
        placeholder={t('例如：检查昨天的提交，列出可能的问题')}
        onChange={(event) => change({ prompt: event.target.value })}
        autoFocus
        required
      />
    </label>
  )
}

const ProjectField = ({
  projects,
  value,
  change,
}: {
  projects: Project[]
  value: string
  change: (patch: Pick<ScheduleDraft, 'projectId'>) => void
}) => {
  const { t } = useI18n()
  return (
    <label>
      {t('在哪里执行')}
      <select
        value={value}
        onChange={(event) => change({ projectId: event.target.value })}
        required
      >
        <option value={directWorkspace}>{t('不选项目')}</option>
        {projects.map((project) => (
          <option key={project.id} value={project.id}>
            {project.name}
          </option>
        ))}
      </select>
    </label>
  )
}
