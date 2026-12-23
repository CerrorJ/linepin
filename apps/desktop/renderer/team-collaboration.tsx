import type { Run, Task, WorkspaceSnapshot } from '@linepin/agent-team-kernel/protocol'
import { CliGlyph } from './cli-glyph'
import { DiffStat } from './changed-files'
import { diffTotals } from './diff-rows'
import { parseUnifiedDiff } from './diff-summary'
import { Icon } from './icon'
import { latestVersions } from './object-versions'
import { useI18n } from './preferences'
import { latestTaskRun, taskStatusText } from './task-display'
import { runDelivery } from './task-run-history'
import {
  isAutonomousTeam,
  teamReview,
  teamReviewLabels,
  teamSteps,
  type TeamStep,
} from './team-progress'
import './team-collaboration.css'

interface CollaborationContext {
  task: Task
  state: WorkspaceSnapshot
  openTask: (id: string) => void
  railOpen: boolean
  openRail: () => void
}

/** 输入框上方的团队进展：谁在做、做到哪、有没有复核。具体回复仍在对话里，交接细节在右侧。 */
export const TeamCollaboration = (context: CollaborationContext) => {
  const { task, state, openTask } = context
  const { t } = useI18n()
  const run = latestTaskRun(state.runs, task.id)
  if (!isAutonomousTeam(task) || !run) return null
  const steps = teamSteps(state, task.id)
  return (
    <section className="team-collaboration" aria-label={t('团队协作')}>
      <CollaborationHeader {...context} run={run} steps={steps} />
      {steps.length > 0 ? (
        <ul>
          {steps.map((step) => (
            <li key={step.task.id}>
              <StepRow step={step} state={state} open={() => openTask(step.task.id)} />
            </li>
          ))}
        </ul>
      ) : (
        <p className="muted">
          {t(run.endedAt ? '负责人独立完成，没有派给成员。' : '负责人正在处理，还没有派给成员。')}
        </p>
      )}
    </section>
  )
}

const CollaborationHeader = ({
  task,
  state,
  run,
  steps,
  railOpen,
  openRail,
}: CollaborationContext & { run: Run; steps: TeamStep[] }) => {
  const { t } = useI18n()
  const done = steps.filter((step) => step.task.status === 'done').length
  return (
    <header>
      <Icon name="team" />
      <strong>{task.teamSnapshot?.name}</strong>
      {steps.length > 0 && (
        <span className="muted">
          {t('子任务')} {done}/{steps.length}
        </span>
      )}
      {run.status === 'succeeded' && steps.length > 0 && (
        <span className="badge">{t(teamReviewLabels[teamReview(steps, run.id)])}</span>
      )}
      <TeamChanges run={run} state={state} />
      {!railOpen && steps.length > 0 && (
        <button type="button" className="quiet" onClick={openRail}>
          {t('在右侧展开交接')}
        </button>
      )}
    </header>
  )
}

/** 差异在交付时才生成，执行中不显示估算的增删行数。 */
const TeamChanges = ({ run, state }: { run: Run; state: WorkspaceSnapshot }) => {
  const { t } = useI18n()
  const delivery = runDelivery(state, run.id)
  const totals = diffTotals(parseUnifiedDiff(delivery?.contributionDiff ?? delivery?.diff ?? ''))
  if (!totals.files) return null
  return (
    <span className="team-changes">
      <DiffStat added={totals.added} removed={totals.removed} />
      <button
        type="button"
        className="quiet"
        onClick={() => document.querySelector('.change-card')?.scrollIntoView({ block: 'start' })}
      >
        {t('查看改动')}
      </button>
    </span>
  )
}

const StepRow = ({
  step,
  state,
  open,
}: {
  step: TeamStep
  state: WorkspaceSnapshot
  open: () => void
}) => {
  const { t } = useI18n()
  const { task, run } = step
  const role = run?.roleSnapshot ?? latestVersions(state.roles).find((r) => r.id === task.roleId)
  const cli = run?.roleSnapshot.cli ?? task.engine?.cli
  return (
    <button type="button" className="surface-button team-step" onClick={open} title={task.title}>
      {cli && <CliGlyph cli={cli} size={14} />}
      <span className="team-step-title">
        {role?.name} · {task.title}
      </span>
      {task.dispatch?.review && <span className="badge">{t('复核')}</span>}
      <span className="team-step-status" data-tone={stepTone(step, state)}>
        {t(taskStatusText(task, run))}
      </span>
    </button>
  )
}

const stepTone = ({ task, run }: TeamStep, state: WorkspaceSnapshot) => {
  const asked = state.humanRequests.some(
    (request) => request.runId === run?.id && request.status === 'pending',
  )
  if (asked || run?.processState === 'uncertain') return 'attention'
  if (task.status === 'done') return 'done'
  return run?.status === 'failed' || run?.status === 'interrupted' ? 'failed' : undefined
}
