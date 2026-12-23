import { useEffect, useRef, useState } from 'react'
import type { Project, Run, Task } from '@linepin/agent-team-kernel/protocol'
import type { WorkspaceActions } from './use-workspace'
import { useI18n } from './preferences'
import { useTaskPreflight } from './use-task-preflight'
import { SubmissionError } from './submission-error'
import { PreflightSummary, PreflightChecks } from './task-preflight-summary'
import { launchIntent } from './preflight-command'
import { DirectoryBlocker } from './project-directory-check'
import { roleReadinessVersion } from './role-card-view'
import { latestVersions } from './object-versions'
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
  const query = useTaskPreflight(launchIntent(context.task, context.run), context.actions)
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

type BlockedContext = LaunchContext & { query: PreflightQuery }

/** 有专属下一步的阻断直接给出对应操作，其余显示通用说明与检查明细。 */
const LaunchBlocked = (context: BlockedContext) => {
  const { task, project, actions, settle, query } = context
  const code = query.result?.checks.find((check) => check.state === 'blocked')?.code
  const recheck = () => void query.refresh()
  if (query.needsRefresh) return <LaunchBlockedDetails {...context} code={code} />
  // 角色被停用时其余检查明细都与下一步无关，直接给出恢复入口。
  if (code === 'ROLE_DISABLED')
    return <DisabledRole task={task} actions={actions} recheck={recheck} settle={settle} />
  // 目录变化须由所有者看过实际位置后确认，再重新检查；确认本身不启动执行。
  if (code === 'PROJECT_DIRECTORY_CHANGED' && project)
    return <DirectoryBlocker project={project} actions={actions} confirmed={recheck} />
  return <LaunchBlockedDetails {...context} code={code} />
}

const DisabledRole = ({
  task,
  actions,
  recheck,
  settle,
}: Pick<LaunchContext, 'task' | 'actions' | 'settle'> & { recheck: () => void }) => {
  const { t } = useI18n()
  const state = actions.state
  const role = latestVersions(state?.roles ?? []).find((item) => item.id === task.roleId)
  const enable = async () => {
    if (!state || !role) return
    const receipt = await actions.execute({
      type: 'role.setEnabled',
      roleId: role.id,
      expectedRoleVersion: role.version,
      expectedReadinessVersion: roleReadinessVersion(state, role),
      enabled: true,
    })
    if (receipt) recheck()
  }
  return (
    <section className="inline-launch-blocked" aria-label={t('暂时无法开始')}>
      <h3>{t('角色「N」已停用').replace('N', role?.name ?? '')}</h3>
      <SubmissionError message={actions.error} />
      <div className="inline-launch-actions">
        <button type="button" onClick={settle} disabled={actions.busy}>
          {t('取消')}
        </button>
        <button
          type="button"
          className="primary"
          onClick={() => void enable()}
          disabled={actions.busy || !role}
        >
          {t('恢复使用并继续')}
        </button>
      </div>
    </section>
  )
}

const LaunchBlockedDetails = ({
  project,
  actions,
  settle,
  query,
  code,
}: BlockedContext & { code: string | undefined }) => {
  const { t } = useI18n()
  return (
    <section className="inline-launch-blocked" aria-label={t('暂时无法开始')}>
      <h3>{t('暂时无法开始')}</h3>
      {code && <p role="alert">{t(blockerMessage(code))}</p>}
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
