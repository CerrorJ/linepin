import { ReviewEvidence } from './review-evidence'
import { FollowUp } from './follow-up'
import type { Delivery, Run, Task, WorkspaceSnapshot } from '@linepin/agent-team-kernel/protocol'
import type { WorkspaceActions } from './use-workspace'
import { useI18n } from './preferences'
import { deliveryReviewView } from './task-run-history'
import { parseUnifiedDiff, type DiffFile } from './diff-summary'
import { diffTotals } from './diff-rows'
import { ChangedFiles, DiffStat } from './changed-files'
import { Icon } from './icon'
import { MergeDelivery } from './merge-delivery'
import { runWorkspaceMode } from './run-workspace-mode'
import './change-card.css'

interface ChangeContext {
  openTask: (id: string) => void
  task: Task
  run: Run
  state: WorkspaceSnapshot
  actions: WorkspaceActions
}

/** 改动卡片：只展示本次执行自身贡献的文件改动与已有决定；待验收的决定在底部操作栏。 */
export const ChangeCard = (props: ChangeContext) => {
  const { task, run, state } = props
  const { t } = useI18n()
  const view = deliveryReviewView(state, run)
  if (!view.delivery) return null
  const files = parseUnifiedDiff(view.delivery.contributionDiff ?? view.delivery.diff)
  const totals = diffTotals(files)
  const mode = runWorkspaceMode(run)
  return (
    <section className="change-card" aria-label={t('改动')}>
      <header>
        <h3>{t(files.length || mode === 'shared' ? '改动' : '交付结果')}</h3>
        {totals.files > 0 && (
          <>
            <span className="muted">{t('N 个文件').replace('N', String(totals.files))}</span>
            <DiffStat added={totals.added} removed={totals.removed} />
          </>
        )}
      </header>
      <ChangeSummary
        files={files}
        shared={mode === 'shared'}
        runId={run.id}
        reviewing={view.offerDecision || teamCanComment(task)}
      />
      {mode === 'isolated' && files.length > 0 && (
        <BranchNote
          branch={run.executionBranch}
          team={view.summaryKind === 'team'}
          task={task}
          deliveryId={view.delivery.id}
        />
      )}
      {hasEvidence(task, files) && <ReviewEvidence task={task} state={state} run={run} />}
      <ReviewOutcome view={view} />
      <ChangeFooter {...props} delivery={view.delivery} />
    </section>
  )
}

/** 只有整段对话能合并；之后又有新交付时，原来的合并记录不再代表最新内容。 */
const MergeState = ({
  task,
  delivery,
  isolated,
  state,
  actions,
}: {
  task: Task
  delivery: Delivery
  isolated: boolean
  state: WorkspaceSnapshot
  actions: WorkspaceActions
}) => {
  const { t } = useI18n()
  const project = state.projects.find((item) => item.id === task.projectId)
  if (task.integration?.deliveryId === delivery.id)
    return (
      <span className="change-merge" role="status">
        <Icon name="check" />
        {t('已合并到')} <code>{task.integration.branch}</code>
      </span>
    )
  if (!isolated || task.parentTaskId || !delivery.diff.trim() || !project) return null
  return <MergeDelivery task={task} delivery={delivery} project={project} actions={actions} />
}

/** 合并后由卡片底部说明结果，不再提示尚未合并。 */
const BranchNote = ({
  branch,
  team,
  task,
  deliveryId,
}: {
  branch: string
  team: boolean
  task: ChangeContext['task']
  deliveryId: string
}) => {
  const { t } = useI18n()
  if (task.integration?.deliveryId === deliveryId) return null
  return (
    <p className="muted">
      {t(
        team ? '改动保留在隔离分支，不会自动合并到项目。' : '验收仅记录决定，不会自动合并到项目。',
      )}{' '}
      <code>{branch}</code>
    </p>
  )
}

/** 普通文件夹直接在项目目录执行，内核不生成 diff；如实说明，不显示成“未修改文件”。 */
const ChangeSummary = ({
  files,
  shared,
  runId,
  reviewing,
}: {
  files: DiffFile[]
  shared: boolean
  runId: string
  reviewing: boolean
}) => {
  const { t } = useI18n()
  if (shared)
    return (
      <p className="muted">
        {t('直接在原文件夹执行，没有差异记录。要求修改不会撤销已写入的文件。')}
      </p>
    )
  return files.length ? (
    <ChangedFiles files={files} runId={runId} reviewing={reviewing} />
  ) : (
    <p className="muted">{t('没有文件差异，请核对上方回复。')}</p>
  )
}

const ReviewOutcome = ({ view }: { view: ReturnType<typeof deliveryReviewView> }) => {
  const { t } = useI18n()
  const review = view.acceptance
  if (!review) return null
  return (
    <p className="change-outcome" data-decision={review.decision}>
      <Icon name={review.decision === 'accepted' ? 'check' : 'refresh'} />
      <strong>{t(review.decision === 'accepted' ? '已接受' : '已要求修改')}</strong>
      {review.reason && <span className="preserve-text">{review.reason}</span>}
    </p>
  )
}

const teamCanComment = (task: Task) => Boolean(task.collaboration && task.status === 'done')
const ChangeFooter = ({
  task,
  run,
  delivery,
  actions,
  state,
  openTask,
}: ChangeContext & { delivery: Delivery }) => (
  <>
    {task.status === 'done' && !task.dispatch && (
      <footer>
        <MergeState
          task={task}
          delivery={delivery}
          isolated={runWorkspaceMode(run) === 'isolated'}
          state={state}
          actions={actions}
        />
        <FollowUp task={task} run={run} actions={actions} openTask={openTask} />
      </footer>
    )}
  </>
)

const hasEvidence = (task: Task, files: DiffFile[]) => Boolean(task.collaboration || files.length)
