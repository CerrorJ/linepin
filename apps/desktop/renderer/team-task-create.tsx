import { useRef, useState } from 'react'
import type {
  Project,
  WorkspaceSnapshot,
  TeamVersion,
  RoleVersion,
} from '@linepin/agent-team-kernel/protocol'
import type { WorkspaceActions } from './use-workspace'
import { suggestedTitle } from './task-create'
import { activeRoles } from './active-roles'
import { latestVersions } from './object-versions'
import { useI18n } from './preferences'
import { TextField, formText } from './form-fields'
import { TeamPlanSteps } from './team-plan-steps'
import { CreateDialog } from './create-dialog'
import { useLaunchRequests } from './launch-requests'

interface Context {
  state: WorkspaceSnapshot
  actions: WorkspaceActions
  project: Project
  teamId: string
  goal: string
  onCreated?: (id: string) => void
  onClosed?: () => void
}

export const TeamTaskCreate = (props: Context) => {
  const launches = useLaunchRequests()
  return (
    <CreateDialog
      title="创建团队任务"
      error={props.actions.error}
      primary={false}
      autoOpen
      hideTrigger
      onClosed={() => props.onClosed?.()}
    >
      {(close) => (
        <TeamPlanSelection
          {...props}
          saved={(id) => {
            close()
            launches.request(id)
            props.onCreated?.(id)
          }}
        />
      )}
    </CreateDialog>
  )
}

const TeamPlanSelection = ({
  state,
  project,
  teamId,
  goal,
  actions,
  saved,
}: Context & { saved: (id: string) => void }) => {
  const { t } = useI18n()
  // 对话框打开时固定可见版本，后台轮询不得清空草稿或静默换用新团队。
  const [basis] = useState(() => ({
    project,
    team: latestVersions(state.teams).find((item) => item.id === teamId),
    roles: activeRoles(state),
  }))
  const team = basis.team
  if (!team) return <p role="alert">{t('原团队不可用')}</p>
  const members = team.roleIds
    .map((id) => basis.roles.find((role) => role.id === id))
    .filter((role) => role !== undefined)
  if (members.length !== team.roleIds.length || !members.length)
    return <p role="alert">{t('团队成员不可用，请检查团队设置。')}</p>
  return (
    <>
      {goal ? (
        <p className="field-note">
          {basis.project.name} · {team.name}
        </p>
      ) : (
        <PlanIdentity project={basis.project} team={team} />
      )}
      <TeamPlanForm
        team={team}
        project={basis.project}
        roles={members}
        goal={goal}
        actions={actions}
        saved={saved}
      />
    </>
  )
}

interface PlanContext {
  goal: string
  team: TeamVersion
  project: Project
  roles: RoleVersion[]
  actions: WorkspaceActions
  saved: (id: string) => void
}

const TeamPlanForm = ({ team, project, roles, actions, saved, goal }: PlanContext) => {
  const { t } = useI18n()
  const { initial, steps, setSteps } = usePlanSteps(roles, goal)
  const [editing, setEditing] = useState(!goal)
  const submit = usePlanSubmission({ team, project, steps, actions, saved })
  return (
    <form onInvalidCapture={() => setEditing(true)} onSubmit={(event) => void submit(event)}>
      {!editing && <InitialPlan roles={roles.slice(0, initial.length)} goal={goal} />}
      <div hidden={!editing} className="plan-editor">
        <TextField label={t('团队任务名称')} name="title" value={suggestedTitle(goal)} />
        <TextField label={t('团队目标')} name="goal" value={goal} multiline />
        <TextField label={t('团队验收条件')} name="criteria" value={goal} multiline />
        <TeamPlanSteps
          steps={steps}
          roles={roles}
          seed={goal}
          initial={initial}
          remove={(key) => setSteps((current) => current.filter((item) => item !== key))}
        />
        <button
          type="button"
          disabled={steps.length >= 12}
          onClick={() =>
            setSteps((current) => [...current, `step${crypto.randomUUID().slice(0, 8)}`])
          }
        >
          {t('添加子任务')}
        </button>
      </div>
      <p className="field-note">
        {t('有依赖的步骤会在上游验收后继续。请核对分工和权限，确认后开始执行。')}
      </p>
      <div className="run-controls">
        {!editing && (
          <button type="button" onClick={() => setEditing(true)}>
            {t('编辑分工与验收')}
          </button>
        )}
        <button className="primary" disabled={actions.busy}>
          {t('确认分工并执行')}
        </button>
      </div>
    </form>
  )
}

const planCommand = ({
  team,
  project,
  steps,
  form,
}: {
  team: TeamVersion
  project: Project
  steps: string[]
  form: FormData
}) => ({
  type: 'team.createTask' as const,
  teamId: team.id,
  expectedTeamVersion: team.version,
  projectId: project.id,
  expectedProjectVersion: project.version,
  title: formText(form, 'title'),
  goal: formText(form, 'goal'),
  acceptanceCriteria: formText(form, 'criteria'),
  steps: steps.map((key) => ({
    key,
    roleId: formText(form, `role:${key}`),
    title: formText(form, `title:${key}`),
    goal: formText(form, `goal:${key}`),
    acceptanceCriteria: formText(form, `criteria:${key}`),
    dependsOn: form.getAll(`dependencies:${key}`).map(String),
  })),
})

const usePlanSubmission = ({
  team,
  project,
  steps,
  actions,
  saved,
}: Pick<PlanContext, 'team' | 'project' | 'actions' | 'saved'> & { steps: string[] }) => {
  const pending = useRef(false)
  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (pending.current) return
    const element = event.currentTarget
    pending.current = true
    try {
      const result = await actions.execute(
        planCommand({ team, project, steps, form: new FormData(element) }),
      )
      // 已关闭表单的迟到回执不得关闭新弹窗、清空新草稿或改变当前导航。
      if (result && element.isConnected) saved(result.id)
    } finally {
      pending.current = false
    }
  }
  return submit
}

const InitialPlan = ({ roles, goal }: Pick<PlanContext, 'roles' | 'goal'>) => {
  const { t } = useI18n()
  return (
    <section className="team-preview">
      <p className="preserve-text">{goal}</p>
      <ol>
        {roles.map((role, index) => (
          <li key={role.id}>
            <strong>{role.name}</strong> ·{' '}
            {t(role.permission === 'workspace-write' ? '可写入' : '只读分析')}
            <div>{t(index === 0 ? '按职责完成任务' : '复核上游交付并按职责完善')}</div>
          </li>
        ))}
      </ol>
      <p className="field-note">{t('默认沿用以上目标作为验收条件。')}</p>
    </section>
  )
}
const PlanIdentity = ({ project, team }: Pick<PlanContext, 'project' | 'team'>) => {
  const { t } = useI18n()
  return (
    <>
      {' '}
      <label>
        {t('所属项目')}
        <select aria-label={t('所属项目')} disabled value={project.id}>
          <option value={project.id}>{project.name}</option>
        </select>
      </label>
      <label>
        {t('执行团队')}
        <select aria-label={t('执行团队')} disabled value={team.id}>
          <option value={team.id}>
            {team.name} · v{team.version}
          </option>
        </select>
      </label>
    </>
  )
}

const usePlanSteps = (roles: RoleVersion[], goal: string) => {
  const [initial] = useState(() =>
    Array.from(
      { length: goal ? Math.min(roles.length, 12) : 1 },
      () => 'step' + crypto.randomUUID().slice(0, 8),
    ),
  )
  const [steps, setSteps] = useState(initial)
  return { initial, steps, setSteps }
}
