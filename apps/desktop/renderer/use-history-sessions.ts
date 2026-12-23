import { useEffect, useState } from 'react'
import { cliSessionsSchema, type CliSessions } from '@linepin/agent-team-kernel/protocol'
import type { ExecutorCli } from './default-executors'
import { workflow } from './desktop-api'

export type HistorySessionsState =
  { status: 'loading' } | { status: 'ready'; sessions: CliSessions } | { status: 'error' }

/** 每次打开都重新读取；关闭或更换 CLI 后到达的旧结果不再采用。 */
export const useHistorySessions = (projectId: string, cli: ExecutorCli) => {
  const [state, setState] = useState<HistorySessionsState>({ status: 'loading' })
  const [visit, setVisit] = useState(0)
  useEffect(() => {
    let current = true
    setState({ status: 'loading' })
    workflow()
      .cliSessions({ projectId, cli })
      .then((result) => {
        const sessions = cliSessionsSchema.parse(result)
        if (current) setState({ status: 'ready', sessions })
      })
      .catch(() => {
        if (current) setState({ status: 'error' })
      })
    return () => {
      current = false
    }
  }, [projectId, cli, visit])
  return { state, retry: () => setVisit((count) => count + 1) }
}
