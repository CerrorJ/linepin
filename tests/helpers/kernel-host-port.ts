import type { HostedKernel } from '../../apps/desktop/main/kernel-controller'
import { KernelClient } from '../../packages/kernel-client/client'
import {
  KERNEL_VERSION,
  DATA_SCHEMA_VERSION,
  type KernelRequest,
} from '@linepin/agent-team-kernel/protocol'

export const sourceCommit = 'a'.repeat(40)

interface HostPortOptions {
  name: string
  sequence: string[]
  silent: boolean
  wrongCommit?: boolean
  /** 前几次停止失败；之后视为已经退出。 */
  stopFailures?: number
  /** 指定方法以给定错误码拒绝。 */
  reject?: Partial<Record<KernelRequest['method'], string>>
  /** 恢复请求报错，但候选目录里的回执证明准备已经完成。 */
  preparedDespiteError?: boolean
  handshakeGate?: Promise<void>
}

/** 仅替换进程边界，用于确定性注入握手/停止/激活失败；真实工具进程另做E2E。 */
export const hostPort = (options: HostPortOptions): HostedKernel => {
  let listener: (value: unknown) => void = () => undefined
  let stopFailures = options.stopFailures ?? 0
  const result = resultPort(options)
  const client = new KernelClient({
    onMessage: (value) => {
      listener = value
    },
    send: (request) => {
      options.sequence.push(`${options.name}:${request.method}`)
      const completed = result(request)
      const code = options.reject?.[request.method]
      const outcome = code
        ? { status: 'rejected', error: { code, message: 'synthetic', retryable: false } }
        : { status: 'completed', result: completed }
      queueMicrotask(async () => {
        if (request.method === 'kernel.handshake') await options.handshakeGate
        listener({
          kind: 'response',
          response: { protocolVersion: 1, requestId: request.requestId, ...outcome },
        })
      })
    },
  })
  return {
    client,
    stop: async () => {
      options.sequence.push(`${options.name}:stop`)
      if (stopFailures-- > 0) throw new Error('synthetic stop uncertain')
    },
  }
}

const resultPort = (options: HostPortOptions) => {
  let restoreId: string | undefined
  return (request: KernelRequest): unknown => {
    switch (request.method) {
      case 'kernel.handshake':
        return handshake(options)
      case 'workspace.restore':
        if (options.preparedDespiteError) restoreId = request.restoreId
        return {}
      case 'workspace.restore.abort':
        return { released: true, frozen: false, candidate: 'absent' }
      case 'workspace.restore.status':
        return {
          frozen: Boolean(restoreId),
          preparation: restoreId
            ? {
                restoreId,
                backupId: restoreId,
                targetDirectory: request.targetDirectory,
                preparedAt: new Date().toISOString(),
              }
            : null,
        }
      default:
        return {}
    }
  }
}

const handshake = ({ wrongCommit, silent }: HostPortOptions) => ({
  kernelVersion: KERNEL_VERSION,
  protocolVersion: 1,
  dataSchemaVersion: DATA_SCHEMA_VERSION,
  sourceCommit: wrongCommit ? 'b'.repeat(40) : sourceCommit,
  activation: silent ? 'silent' : 'active',
  capabilities: [],
  unavailable: [],
  runtime: { node: process.versions.node, platform: process.platform, arch: process.arch },
})
