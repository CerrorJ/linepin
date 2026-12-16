import { useEffect, useRef, useState } from 'react'
import type { Project, Run, Task } from '@linepin/agent-team-kernel/protocol'
import type { WorkspaceActions } from './use-workspace'
import { useI18n } from './preferences'
import { useTaskPreflight } from './use-task-preflight'
import { SubmissionError } from './submission-error'
import { PreflightSummary, PreflightChecks } from './task-preflight-summary'
import { launchIntent } from './preflight-command'
import { RoleReadinessBlocker } from './role-readiness-blocker'
import './task-preflight.css'

interface LaunchContext {
  task: Task
  run: Run | undefined
  project: Project | undefined
  actions: WorkspaceActions
  settle: () => void
}

/**
 * 发送即执行：自动做执行前检查，通过即按检查指纹启动，只有不通过时才在对话里原位打断。
 * 每次检查结果只自动确认一次；确认失败后改由用户重新检查，避免与内核状态竞争时反复提交。
 */
export const InlineLaunch = (context: LaunchContext) => {
  const [intent] = useState(() => launchIntent(context.task, context.run))
  const query = useTaskPreflight(intent, context.actions)
  const [attempted, setAttempted] = useState(false)
  const confirmedResult = useRef<unknown>(undefined)
  const { result, querying, needsRefresh } = query
  const ready = Boolean(result?.canStart && result.configurationFingerprint)
  useEffect(() => {
    if (!ready || querying || needsRefresh || context.actions.busy) return
    if (confirmedResult.current === result) return
    confirmedResult.current = result
    setAttempted(true)
    // 成功后保留意图，直到内核快照出现新 Run 再由 RunControls 清除，避免闪回“开始”按钮。
    void query.confirm(() => undefined)
  })
  if (querying || (ready && !needsRefresh))
    return <LaunchProgress checking={querying || !attempted} />
  return <LaunchBlocked {...context} query={query} />
}

const LaunchProgress = ({ checking }: { checking: boolean }) => {
  const { t } = useI18n()
  return (
    <p className="inline-launch-progress" role="status">
      <span className="inline-launch-spinner" aria-hidden="true" />
      {t(checking ? '正在检查执行条件…' : '正在启动…')}
    </p>
  )
}

type PreflightQuery = ReturnType<typeof useTaskPreflight>

const LaunchBlocked = ({
  task,
  project,
  actions,
  settle,
  query,
}: LaunchContext & { query: PreflightQuery }) => {
  const { t } = useI18n()
  const blocker = query.result?.checks.find((check) => check.state === 'blocked')
  // 执行者未就绪时其余检查明细都与下一步无关，只给出“试运行并启用”。
  if (blocker?.code === 'ROLE_NOT_READY' && !query.needsRefresh)
    return (
      <section className="inline-launch-blocked" aria-label={t('暂时无法开始')}>
        <h3>{t('执行者还没准备好')}</h3>
        <RoleReadinessBlocker
          task={task}
          actions={actions}
          recheck={() => void query.refresh()}
          settle={settle}
        />
      </section>
    )
  return (
    <section className="inline-launch-blocked" aria-label={t('暂时无法开始')}>
      <h3>{t('暂时无法开始')}</h3>
      {blocker && <p role="alert">{t(blockerMessage(blocker.code))}</p>}
      {query.needsRefresh && <p role="status">{t('执行条件已变化，请重新检查。')}</p>}
      <SubmissionError message={query.error || actions.error} />
      <details className="inline-launch-details">
        <summary>{t('查看检查明细')}</summary>
        <PreflightSummary result={query.result} project={project} />
        <PreflightChecks result={query.result} querying={query.querying} />
      </details>
      <div className="inline-launch-actions">
        <button type="button" onClick={settle} disabled={actions.busy}>
          {t('取消')}
        </button>
        <button
          type="button"
          className="primary"
          disabled={query.querying || actions.busy}
          onClick={() => void query.refresh()}
        >
          {t('重新检查')}
        </button>
      </div>
    </section>
  )
}

const blockerMessage = (code: string) =>
  code === 'CLI_DISCOVERY' ? '未找到所选 CLI，请先安装并重启应用' : code
