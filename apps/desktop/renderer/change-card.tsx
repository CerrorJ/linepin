import { useRef } from 'react'
import type { Run, Task, WorkspaceSnapshot } from '@linepin/agent-team-kernel/protocol'
import type { WorkspaceActions } from './use-workspace'
import { useI18n } from './preferences'
import { deliveryReviewView } from './task-run-history'
import { parseUnifiedDiff, visibleDiffLines, type DiffFile } from './diff-summary'
import './change-card.css'

interface ChangeContext {
  task: Task
  run: Run
  state: WorkspaceSnapshot
  actions: WorkspaceActions
}

/** 输入框的稳定 ID；“要求修改”只把焦点交给输入框，由输入框提交退回理由并重新执行。 */
export const composerInputId = (taskId: string) => `task-composer-${taskId}`

/**
 * 改动卡片：本次执行自身贡献的文件改动，加接受 / 要求修改。
 * 接受只提交内核验收命令；是否可决定由 deliveryReviewView 判断，界面不自行推断。
 */
export const ChangeCard = ({ task, run, state, actions }: ChangeContext) => {
  const { t } = useI18n()
  const view = deliveryReviewView(state, run)
  if (!view.delivery) return null
  const files = parseUnifiedDiff(view.delivery.contributionDiff ?? view.delivery.diff)
  return (
    <section className="change-card" aria-label={t('改动')}>
      <header>
        <h3>{t('改动')}</h3>
        <span className="muted">{t('第 N 次执行').replace('N', String(run.attempt))}</span>
      </header>
      <ChangeSummary files={files} shared={run.workspaceMode === 'shared'} />
      <ReviewOutcome view={view} />
      {view.offerDecision && (
        <ReviewActions task={task} deliveryId={view.delivery.id} actions={actions} />
      )}
    </section>
  )
}

/** 普通文件夹直接在项目目录执行，内核不生成 diff；如实说明，不显示成“未修改文件”。 */
const ChangeSummary = ({ files, shared }: { files: DiffFile[]; shared: boolean }) => {
  const { t } = useI18n()
  if (shared)
    return (
      <p className="muted">{t('直接在项目文件夹中执行，没有改动明细，请在文件夹中查看结果。')}</p>
    )
  return files.length ? <ChangedFiles files={files} /> : <p className="muted">{t('未修改文件')}</p>
}

const ChangedFiles = ({ files }: { files: DiffFile[] }) => {
  const { t } = useI18n()
  return (
    <ul className="change-files" aria-label={t('改动的文件')}>
      {files.map((file) => (
        <li key={file.path}>
          <details>
            <summary>
              <span className="change-file-path">{file.path}</span>
              {file.binary ? (
                <span className="muted">{t('二进制文件')}</span>
              ) : (
                <span className="change-file-stat">
                  <span className="added">+{file.added}</span>
                  <span className="removed">−{file.removed}</span>
                </span>
              )}
            </summary>
            <DiffLines file={file} />
          </details>
        </li>
      ))}
    </ul>
  )
}

const DiffLines = ({ file }: { file: DiffFile }) => (
  <pre className="change-diff">
    {visibleDiffLines(file).map((line, index) => (
      <span key={index} data-kind={lineKind(line)}>
        {line || ' '}
        {'\n'}
      </span>
    ))}
  </pre>
)

const lineKind = (line: string) => {
  if (line.startsWith('@@')) return 'hunk'
  if (line.startsWith('+')) return 'added'
  if (line.startsWith('-')) return 'removed'
  return 'context'
}

const ReviewOutcome = ({ view }: { view: ReturnType<typeof deliveryReviewView> }) => {
  const { t } = useI18n()
  const review = view.acceptance
  if (!review) return null
  return (
    <p className="change-outcome" data-decision={review.decision}>
      {t(review.decision === 'accepted' ? '已接受' : '已要求修改')}
      {review.reason && <span className="preserve-text">：{review.reason}</span>}
    </p>
  )
}

const ReviewActions = ({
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
    <div className="change-actions">
      <button type="button" onClick={() => focusComposer(task.id)} disabled={actions.busy}>
        {t('要求修改')}
      </button>
      <button
        type="button"
        className="primary"
        onClick={() => void accept()}
        disabled={actions.busy}
      >
        {t('接受')}
      </button>
    </div>
  )
}

const focusComposer = (taskId: string) => {
  const input = document.getElementById(composerInputId(taskId))
  input?.scrollIntoView({ block: 'nearest' })
  input?.focus()
}
