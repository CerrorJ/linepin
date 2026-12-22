import { useEffect } from 'react'
import type { RoleVersion } from '@linepin/agent-team-kernel/protocol'
import type { WorkspaceActions } from './use-workspace'
import { ReadinessAttempts, submitReadiness } from './readiness-attempts'

/** 整个窗口共用一份提交记录；切换页面或同时打开对话不会让同一版本重复试运行。 */
export const readinessAttempts = new ReadinessAttempts()

/**
 * 按快照推进“试运行→启用”。临时阻断解除后继续；结果不明先对账；
 * 内核明确拒绝或试运行失败则停在原处由所有者决定，也不替所有者停用或改写配置。
 */
export const useReadinessDriver = (
  actions: WorkspaceActions,
  roles: RoleVersion[],
  projectId: string,
) => {
  const state = actions.state
  useEffect(() => {
    if (!state || !projectId) return
    for (const role of roles) {
      const attempt = readinessAttempts.next(state, role, projectId)
      if (attempt)
        void submitReadiness(readinessAttempts, attempt, {
          send: actions.advance,
          report: actions.reportError,
        })
    }
  })
}
