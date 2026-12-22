import { useCallback, useEffect, useRef, useState } from 'react'
import {
  workspaceSnapshotSchema,
  type BusinessCommand,
  type WorkspaceSnapshot,
} from '@linepin/agent-team-kernel/protocol'
import { workflow } from './desktop-api'
import { sendCommand } from './command-sender'
import { secretSubmissions } from './secret-submissions'
import { useSubmission } from './use-submission'
import { parseCommandResult } from '../../../packages/kernel-client/command-result'

const useWorkspaceSnapshot = () => {
  const [state, setState] = useState<WorkspaceSnapshot>()
  const [snapshotAvailable, setSnapshotAvailable] = useState(false)
  const [error, setError] = useState('')
  const querying = useRef(false)
  const refresh = useCallback(async () => {
    if (querying.current) return
    querying.current = true
    try {
      const incoming = workspaceSnapshotSchema.parse(await workflow().snapshot())
      setState((current) => (current && current.cursor > incoming.cursor ? current : incoming))
      setSnapshotAvailable(true)
    } catch (reason) {
      setSnapshotAvailable(false)
      if (reason instanceof Error && reason.message.includes('MAINTENANCE_BUSY')) return
      setError(reason instanceof Error ? reason.message : '连接中断，状态待确认')
    } finally {
      querying.current = false
    }
  }, [])
  useEffect(() => {
    void refresh()
    const timer = setInterval(() => {
      void refresh()
    }, 1500)
    return () => clearInterval(timer)
  }, [refresh])
  return { state, snapshotAvailable, error, setError, refresh }
}

export const useWorkspace = () => {
  const { state, snapshotAvailable, error, setError, refresh } = useWorkspaceSnapshot()
  const { perform, busy } = useSubmission({ refresh, setError })
  const execute = (command: BusinessCommand) =>
    perform(JSON.stringify(command), async (key) =>
      parseCommandResult(await sendCommand(command, key)),
    )
  /** 后台推进专用：由调用方持有命令键并处理结果，不改变共享的忙碌状态与错误提示。 */
  const advance = async (command: BusinessCommand, key: string) => {
    const receipt = parseCommandResult(await sendCommand(command, key))
    await refresh()
    return receipt
  }
  const createProject = (
    input: Parameters<ReturnType<typeof workflow>['createProject']>[0]['input'],
  ) =>
    perform(JSON.stringify({ type: 'project.create', ...input }), (key) =>
      workflow().createProject({ key, input }).then(parseCommandResult),
    )
  const { saveModel, saveFeishu, saveRole } = secretSubmissions(perform)
  return {
    state,
    snapshotAvailable,
    error,
    clearError: () => setError(''),
    reportError: setError,
    busy,
    refresh,
    execute,
    advance,
    createProject,
    saveModel,
    saveFeishu,
    saveRole,
  }
}

export type WorkspaceActions = ReturnType<typeof useWorkspace>
