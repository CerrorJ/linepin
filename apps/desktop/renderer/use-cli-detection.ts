import { useState } from 'react'
import { cliCheckResultSchema, type CliCheckResult } from '@linepin/agent-team-kernel/protocol'
import { executorClis, type ExecutorCli } from './default-executors'

export type CliAvailability = 'unknown' | 'checking' | 'ready' | 'missing' | 'signed-out' | 'error'

/** 依次读取版本与默认账户登录状态；探针只运行内核内置的只读命令。 */
const probe = async (cli: ExecutorCli, check: 'version' | 'sign-in'): Promise<CliCheckResult> => {
  const result = cliCheckResultSchema.parse(
    await window.weftpilot!.workflow.checkCli({ cli, check }),
  )
  if (result.cli !== cli || result.check !== check) throw new Error('CLI_CHECK_RESPONSE_INVALID')
  return result
}

const detect = async (cli: ExecutorCli): Promise<CliAvailability> => {
  try {
    const version = await probe(cli, 'version')
    if (version.state === 'unavailable') return 'missing'
    if (version.state !== 'passed') return 'error'
    const signIn = await probe(cli, 'sign-in')
    return signIn.state === 'passed' ? 'ready' : 'signed-out'
  } catch {
    return 'error'
  }
}

export const useCliDetection = () => {
  const [status, setStatus] = useState<Record<ExecutorCli, CliAvailability>>({
    claude: 'unknown',
    codex: 'unknown',
  })
  const run = async (): Promise<ExecutorCli[]> => {
    setStatus({ claude: 'checking', codex: 'checking' })
    const ready: ExecutorCli[] = []
    for (const cli of executorClis) {
      const result = await detect(cli)
      setStatus((current) => ({ ...current, [cli]: result }))
      if (result === 'ready') ready.push(cli)
    }
    return ready
  }
  const checking = Object.values(status).includes('checking')
  return { status, checking, run }
}
