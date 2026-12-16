import { useEffect, useState } from 'react'
import {
  runPreviewSchema,
  type Run,
  type RunPreview,
  type WorkspaceSnapshot,
} from '@linepin/agent-team-kernel/protocol'
import { CliIdentity } from './cli-identity'
import { workflow } from './desktop-api'
import { useI18n } from './preferences'
import { RunSteps } from './run-steps'

export const TaskRunPreview = ({ run, taskTitle }: { run: Run; taskTitle?: string }) => {
  const { t } = useI18n()
  const preview = useRunPreview(run.id)
  const cli = run.roleSnapshot.cli
  return (
    <section className="task-agent-message task-run-preview" aria-label={t('本次执行回复')}>
      {taskTitle && <p className="muted task-run-preview-title">{taskTitle}</p>}
      <h3>
        {/* 内置执行者的名称就是 CLI 名称，只显示一次。 */}
        {!run.roleSnapshot.builtin && <>{run.roleSnapshot.name} · </>}
        <CliIdentity cli={cli} />
        <small role="status">{t(previewStatus(preview, cli))}</small>
      </h3>
      {preview && <RunSteps steps={preview.steps} omitted={preview.omittedSteps} />}
      {preview?.text.trim() && <p className="preserve-text">{preview.text}</p>}
      {preview?.truncated && <small>{t('预览已达长度上限')}</small>}
    </section>
  )
}

/** 只有工具步骤、还没有文字时，状态说明 CLI 正在工作，而不是“等待回复”。 */
const previewStatus = (preview: RunPreview | null, cli: Run['roleSnapshot']['cli']) => {
  if (!preview) return '等待 CLI 回复'
  if (!preview.text.trim()) return '正在执行'
  return cli === 'claude' ? '实时回复' : '随消息更新'
}

export const TeamRunPreviews = ({
  taskId,
  state,
}: {
  taskId: string
  state: WorkspaceSnapshot
}) => {
  const children = new Map(
    state.tasks.filter((task) => task.parentTaskId === taskId).map((task) => [task.id, task.title]),
  )
  return state.runs
    .filter(
      (run) =>
        children.has(run.taskId) && run.status === 'running' && run.processState === 'active',
    )
    .map((run) => (
      <TaskRunPreview key={run.id} run={run} taskTitle={children.get(run.taskId) ?? ''} />
    ))
}

const useRunPreview = (id: string) => {
  const [preview, setPreview] = useState<RunPreview | null>(null)
  useEffect(() => {
    let active = true
    let timer: ReturnType<typeof setTimeout> | undefined
    const refresh = async () => {
      try {
        const latest = runPreviewSchema.parse(await workflow().runPreview(id))
        if (active) setPreview(latest)
      } catch {
        // Keep the last visible response through a temporary transport failure.
      }
      if (active) timer = setTimeout(() => void refresh(), 450)
    }
    void refresh()
    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [id])
  return preview
}
