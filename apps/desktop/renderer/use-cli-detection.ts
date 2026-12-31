import { useState } from 'react'
import { cliCheckResultSchema, type CliCheckResult } from '@linepin/agent-team-kernel/protocol'
import { executorClis, type ExecutorCli } from './default-executors'

export type CliAvailability =
  'unknown' | 'checking' | 'ready' | 'missing' | 'signed-out' | 'installed' | 'error'

/** 依次读取版本与默认账户登录状态；探针只运行内核内置的只读命令。 */
const probe = async (cli: ExecutorCli, check: 'version' | 'sign-in'): Promise<CliCheckResult> => {
  const result = cliCheckResultSchema.parse(
    await window.weftpilot!.workflow.checkCli({ cli, check }),
  )
  if (result.cli !== cli || result.check !== check) throw new Error('CLI_CHECK_RESPONSE_INVALID')
  return result
}

/** 只看版本探针：能读到版本即视为已安装，登录状态另行检测。 */
export const cliInstalled = async (cli: ExecutorCli): Promise<boolean> => {
  try {
    const version = await probe(cli, 'version')
    return version.state === 'passed' && version.execution?.writable !== 'unsupported'
  } catch {
    return false
  }
}

const detect = async (cli: ExecutorCli): Promise<CliAvailability> => {
  try {
    const version = await probe(cli, 'version')
    if (version.state === 'unavailable') return 'missing'
    if (version.state !== 'passed') return 'error'
    if (cli === 'agy') return version.execution?.writable === 'acp' ? 'installed' : 'error'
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
    agy: 'unknown',
  })
  /** 返回已安装的 CLI（含未登录）：内置执行者只要求 CLI 存在，登录状态照常显示给所有者。 */
  const run = async (): Promise<ExecutorCli[]> => {
    setStatus({ claude: 'checking', codex: 'checking', agy: 'checking' })
    const installed: ExecutorCli[] = []
    for (const cli of executorClis) {
      const result = await detect(cli)
      setStatus((current) => ({ ...current, [cli]: result }))
      if (result === 'ready' || result === 'signed-out' || result === 'installed')
        installed.push(cli)
    }
    return installed
  }
  const checking = Object.values(status).includes('checking')
  return { status, checking, run }
}
