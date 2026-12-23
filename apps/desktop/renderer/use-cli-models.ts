import { useSyncExternalStore } from 'react'
import { cliCheckResultSchema, type CliCheckResult } from '@linepin/agent-team-kernel/protocol'
import type { ExecutorCli } from './default-executors'

export type CliModel = NonNullable<CliCheckResult['models']>[number]

export interface CliModels {
  state: 'idle' | 'reading' | 'ready' | 'failed'
  models: CliModel[]
}

const idle: CliModels = { state: 'idle', models: [] }
const lists = new Map<ExecutorCli, CliModels>()
const listeners = new Set<() => void>()

const update = (cli: ExecutorCli, value: CliModels) => {
  lists.set(cli, value)
  for (const notify of listeners) notify()
}

const subscribe = (notify: () => void) => {
  listeners.add(notify)
  return () => listeners.delete(notify)
}

/** 读取模型列表会启动一次 CLI，因此只在用户选择读取后进行；结果在本窗口内各对话共用。 */
export const readCliModels = async (cli: ExecutorCli): Promise<void> => {
  const current = lists.get(cli) ?? idle
  if (current.state === 'reading') return
  update(cli, { ...current, state: 'reading' })
  try {
    const result = cliCheckResultSchema.parse(
      await window.weftpilot!.workflow.checkCli({ cli, check: 'models' }),
    )
    const models = result.cli === cli ? (result.models ?? []) : []
    update(cli, { state: models.length ? 'ready' : 'failed', models })
  } catch {
    update(cli, { state: 'failed', models: current.models })
  }
}

export const useCliModels = (cli: ExecutorCli): CliModels =>
  useSyncExternalStore(subscribe, () => lists.get(cli) ?? idle)
