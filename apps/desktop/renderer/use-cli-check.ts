import { useCallback, useEffect, useRef, useState } from 'react'
import {
  cliCheckResultSchema,
  type CliCheckInput,
  type CliCheckResult,
} from '@linepin/agent-team-kernel/protocol'

export const useCliCheck = (cli: CliCheckInput['cli']) => {
  const [results, setResults] = useState<Partial<Record<CliCheckInput['check'], CliCheckResult>>>(
    {},
  )
  const [checking, setChecking] = useState<CliCheckInput['check']>()
  const [failureResult, setFailureResult] = useState<{
    kind: CliCheckInput['check']
    message: string
  }>()
  const mounted = useRef(true)
  const pending = useRef(false)
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])
  const check = useCallback(
    async (kind: CliCheckInput['check']) => {
      if (pending.current) return
      pending.current = true
      setChecking(kind)
      setFailureResult(undefined)
      setResults((current) => ({ ...current, [kind]: undefined }))
      try {
        const result = cliCheckResultSchema.parse(
          await window.weftpilot!.workflow.checkCli({ cli, check: kind }),
        )
        if (result.cli !== cli || result.check !== kind)
          throw new Error('CLI_CHECK_RESPONSE_INVALID')
        if (mounted.current) setResults((current) => ({ ...current, [kind]: result }))
      } catch (failure) {
        if (mounted.current) setFailureResult({ kind, message: checkErrorMessage(failure) })
      } finally {
        pending.current = false
        if (mounted.current) setChecking(undefined)
      }
    },
    [cli],
  )
  return {
    cli,
    results,
    busy: checking !== undefined,
    checking,
    error: failureResult?.message ?? '',
    errorCheck: failureResult?.kind,
    check,
  }
}

const checkErrorMessage = (failure: unknown): string =>
  failure instanceof Error && /\bCLI_CHECK_BUSY\b/.test(failure.message)
    ? 'CLI_CHECK_BUSY'
    : 'CLI检查未完成，请稍后重试；若有未确认进程，请保留现场并查看诊断。'
