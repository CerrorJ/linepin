import { useReviewNotes } from './review-notes'
import type { FormEvent } from 'react'
import type { Delivery, Project, Task } from '@linepin/agent-team-kernel/protocol'
import { MergeChanges, useMergePreview } from './merge-preview'
import { CreateDialog } from './create-dialog'
import { useI18n } from './preferences'
import { useProjectInspection } from './use-project-inspection'
import type { WorkspaceActions } from './use-workspace'

interface MergeContext {
  task: Task
  delivery: Delivery
  project: Project
  actions: WorkspaceActions
}

/** 验收与合并分开决定：验收后才出现，合并到哪个分支由用户当面确认。 */
export const MergeDelivery = (props: MergeContext) => {
  const { t } = useI18n()
  const notes = useReviewNotes()
  if (notes.read(props.delivery.runId).length)
    return <p role="status">{t('合并前，请先在对话中发送或移除行评论。')}</p>
  return (
    <CreateDialog title="合并到项目" error={props.actions.error} primary={false}>
      {(close) => <MergeForm {...props} close={close} />}
    </CreateDialog>
  )
}
const MergeForm = ({
  task,
  delivery,
  project,
  actions,
  close,
}: MergeContext & { close: () => void }) => {
  const { t } = useI18n()
  const result = useMergePreview(delivery.id)
  const { preview } = result
  const { state, refresh } = useProjectInspection(project)
  const git = state.status === 'ready' ? state.report.git : undefined
  const branch = git?.state === 'verified' ? git.currentBranch : undefined
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!preview || branch !== preview.branch || actions.busy) return
    const receipt = await actions.execute({
      type: 'delivery.merge',
      deliveryId: delivery.id,
      expectedTaskVersion: task.version,
      branch,
      preview: { head: preview.head, tree: preview.tree },
    })
    if (receipt) close()
    // 失败多半是分支或文件状态变了，重新读取后再让用户判断。
    else void refresh()
  }
  return (
    <form onSubmit={(event) => void submit(event)}>
      <MergeTarget state={state} branch={branch} project={project} />
      <MergeChanges {...result} />
      <p className="field-note">{t('有冲突时不会合并，项目文件保持不变。')}</p>
      <button className="primary" disabled={!preview || branch !== preview.branch || actions.busy}>
        {t('合并')}
      </button>
    </form>
  )
}

const MergeTarget = ({
  state,
  branch,
  project,
}: {
  state: ReturnType<typeof useProjectInspection>['state']
  branch: string | null | undefined
  project: Project
}) => {
  const { t } = useI18n()
  if (state.status === 'loading') return <p role="status">{t('正在检查仓库…')}</p>
  if (state.status === 'error') return <p role="alert">{t(state.message)}</p>
  const { git } = state.report
  if (git.state === 'unavailable') return <p role="alert">{t(git.code)}</p>
  if (!branch) return <p role="alert">{t('项目当前不在任何分支上，请先切换到要合并的分支。')}</p>
  return (
    <>
      <dl className="merge-target">
        <dt>{t('项目')}</dt>
        <dd>{project.name}</dd>
        <dt>{t('合并到当前分支')}</dt>
        <dd>
          <code>{branch}</code>
        </dd>
      </dl>
      {git.dirty && (
        <p>{t('项目里有未提交的改动。它们会保留；如果涉及同一文件，合并不会进行。')}</p>
      )}
    </>
  )
}
