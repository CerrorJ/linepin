import type { Task, WorkspaceSnapshot } from '@linepin/agent-team-kernel/protocol'
import { latestVersions } from './object-versions'
import { useI18n } from './preferences'
import { latestTaskRun, taskStatusText } from './task-display'
import { teamSteps, type TeamStep } from './team-progress'

/** 负责人与成员之间的真实交接：派了什么要求、成员交回了什么，均为原文。 */
export const TeamHandoffs = ({
  task,
  state,
  openTask,
}: {
  task: Task
  state: WorkspaceSnapshot
  openTask: (id: string) => void
}) => {
  const { t } = useI18n()
  const steps = teamSteps(state, task.id)
  const run = latestTaskRun(state.runs, task.id)
  const limit = task.collaboration?.maxRounds
  return (
    <section>
      <h3>{t('交接记录')}</h3>
      {/* 一次派活或一次交回各计一轮；到上限会停下来由用户决定。 */}
      {run?.teamRound !== undefined && limit !== undefined && (
        <p className="muted">
          {t('协作轮次')} {run.teamRound} / {limit}
        </p>
      )}
      {steps.length ? (
        <ol className="team-handoffs">
          {steps.map((step) => (
            <Handoff key={step.task.id} step={step} state={state} openTask={openTask} />
          ))}
        </ol>
      ) : (
        <p className="muted">{t('还没有交接。')}</p>
      )}
    </section>
  )
}

const Handoff = ({
  step,
  state,
  openTask,
}: {
  step: TeamStep
  state: WorkspaceSnapshot
  openTask: (id: string) => void
}) => {
  const { t } = useI18n()
  const { task, run, delivery } = step
  const roles = latestVersions(state.roles)
  const name = (id: string | undefined) => roles.find((role) => role.id === id)?.name
  const replaced = name(task.dispatch?.replacedRoleId)
  const member = run?.roleSnapshot.name ?? name(task.roleId)
  return (
    <li>
      <strong>
        {t('负责人')} → {member}
      </strong>
      <span>
        {t(taskStatusText(task, run))}
        {task.dispatch?.returned && ` · ${t('已交回负责人')}`}
      </span>
      {replaced && <span className="muted">{`${t('接替')} ${replaced}`}</span>}
      <button type="button" className="link-button" onClick={() => openTask(task.id)}>
        {task.title}
      </button>
      <details>
        <summary>{t('派活要求')}</summary>
        <p className="preserve-text">{task.goal}</p>
      </details>
      {delivery?.answer && (
        <details>
          <summary>{t('成员交回的结果')}</summary>
          <p className="preserve-text">{delivery.answer}</p>
        </details>
      )}
    </li>
  )
}
