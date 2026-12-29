import { randomUUID } from 'node:crypto'
import type { KernelClient } from '../../../packages/kernel-client/client'
import { KernelRecovery } from './kernel-recovery'
import { DataLocation, type RestoreOperation } from './data-location'

export interface HostedKernel {
  client: KernelClient
  stop(): Promise<void>
  onCrash?(listener: () => void): void
}
interface ControllerOptions {
  userData: string
  sourceCommit: string
  createHost: (directory: string, silent: boolean) => HostedKernel
  location?: Pick<DataLocation, 'slot' | 'directory' | 'activate' | 'record' | 'operation'>
}

/** 数据位置是宿主配置，业务库仍只由工具进程中的Agent-Team访问。 */
export class KernelController {
  private readonly location: NonNullable<ControllerOptions['location']>
  private current: HostedKernel
  private switching: Promise<{ restored: true }> | undefined
  /** 只有当前正在使用的内核意外退出才需要恢复。 */
  readonly recovery = new KernelRecovery(() => this.reopen())

  constructor(private readonly options: ControllerOptions) {
    this.location = options.location ?? new DataLocation(options.userData)
    this.current = this.openCurrent()
  }

  private openCurrent(): HostedKernel {
    const host = this.options.createHost(this.location.directory(), false)
    this.watch(host)
    return host
  }

  /** 切换数据期间的退出由恢复流程处理，不在这里另起一个内核。 */
  private watch(host: HostedKernel): void {
    host.onCrash?.(() => {
      if (host === this.current && !this.switching) void this.recovery.crashed()
    })
  }

  /** 重新打开同一份数据；遗留的执行由内核启动时核对，不会自动重跑。 */
  private async reopen(): Promise<void> {
    const host = this.openCurrent()
    this.current = host
    await this.verify(host, 'active')
  }

  get client(): KernelClient {
    if (this.switching) throw new Error('MAINTENANCE_BUSY')
    return this.current.client
  }

  async stop(): Promise<void> {
    if (this.switching) await this.switching.catch(() => undefined)
    await this.current.stop()
  }

  status() {
    const slot = this.location.slot()
    const operation = this.location.operation()
    return {
      slot,
      operation:
        operation && operation.candidateSlot === slot
          ? { ...operation, phase: 'activated' as const }
          : operation,
    }
  }

  /** 位置切换持有同一个Promise互斥门；完全退出排在切换后，不能用模态对话框阻塞握手。 */
  restore(backupDirectory: string, expectedManifestDigest: string): Promise<{ restored: true }> {
    if (this.switching) return Promise.reject(new Error('MAINTENANCE_BUSY'))
    this.switching = this.performRestore(backupDirectory, expectedManifestDigest).finally(() => {
      this.switching = undefined
    })
    return this.switching
  }

  private async performRestore(
    backupDirectory: string,
    expectedManifestDigest: string,
  ): Promise<{ restored: true }> {
    const operation: RestoreOperation = {
      id: randomUUID(),
      previousSlot: this.location.slot(),
      candidateSlot: randomUUID(),
      phase: 'preparing',
      updatedAt: new Date().toISOString(),
    }
    const targetDirectory = this.begin(operation)
    try {
      await this.prepare({ operation, backupDirectory, targetDirectory, expectedManifestDigest })
      this.record(operation, 'prepared')
    } catch (error) {
      await this.release(operation, targetDirectory)
      throw error
    }
    await this.stopCurrent(operation, targetDirectory)
    const candidate = await this.switchTo(operation, targetDirectory)
    await this.activateCandidate(candidate)
    this.recordBestEffort(operation, 'activated')
    return { restored: true }
  }

  /** 内核尚未收到恢复请求，此时失败只说明位置配置不可写。 */
  private begin(operation: RestoreOperation): string {
    try {
      this.location.record(operation)
      return this.location.directory(operation.candidateSlot)
    } catch {
      this.recordBestEffort(operation, 'rolled_back')
      throw new Error('DATA_LOCATION_INVALID')
    }
  }

  /** 响应超时不代表没有完成：以候选目录里的持久回执为准，编号一致才继续。 */
  private async prepare(input: {
    operation: RestoreOperation
    backupDirectory: string
    targetDirectory: string
    expectedManifestDigest: string
  }): Promise<void> {
    const { operation, ...request } = input
    try {
      await this.current.client.maintenance({
        method: 'workspace.restore',
        ...request,
        restoreId: operation.id,
      })
    } catch (error) {
      const status = await this.current.client
        .restoreStatus(input.targetDirectory)
        .catch(() => undefined)
      if (status?.preparation?.restoreId !== operation.id) throw error
    }
  }

  /** 旧内核仍在运行：撤销冻结即可继续使用原工作台；撤销无法确认时才标记待核对。 */
  private async release(operation: RestoreOperation, targetDirectory: string): Promise<void> {
    try {
      await this.current.client.abortRestore({ targetDirectory, restoreId: operation.id })
    } catch {
      this.recordBestEffort(operation, 'uncertain')
      throw new Error('BACKUP_ACTIVATION_UNCERTAIN')
    }
    this.recordBestEffort(operation, 'rolled_back')
  }

  /** 停机失败的内核不再受理业务，撤销后须确认它真正退出，才能重新打开原数据。 */
  private async stopCurrent(operation: RestoreOperation, targetDirectory: string): Promise<void> {
    const previous = this.current
    try {
      await previous.stop()
    } catch {
      await this.release(operation, targetDirectory)
      try {
        await previous.stop()
      } catch {
        this.recordBestEffort(operation, 'uncertain')
        throw new Error('BACKUP_ACTIVATION_UNCERTAIN')
      }
      await this.reopenPrevious(operation)
      throw new Error('BACKUP_ACTIVATION_FAILED')
    }
  }

  /** 候选以静默方式核验，位置指针写入之前它不会派发执行，也不会连接飞书。 */
  private async switchTo(
    operation: RestoreOperation,
    targetDirectory: string,
  ): Promise<HostedKernel> {
    let candidate: HostedKernel | undefined
    try {
      this.record(operation, 'old_stopped')
      candidate = this.options.createHost(targetDirectory, true)
      await this.verify(candidate, 'silent')
      this.location.activate(operation.candidateSlot)
      this.current = candidate
      this.watch(candidate)
      return candidate
    } catch {
      await this.stopCandidate(operation, candidate)
      await this.reopenPrevious(operation)
      throw new Error('BACKUP_ACTIVATION_FAILED')
    }
  }

  private async stopCandidate(
    operation: RestoreOperation,
    candidate: HostedKernel | undefined,
  ): Promise<void> {
    try {
      await candidate?.stop()
    } catch {
      this.recordBestEffort(operation, 'uncertain')
      throw new Error('BACKUP_ACTIVATION_UNCERTAIN')
    }
  }

  private async reopenPrevious(operation: RestoreOperation): Promise<void> {
    try {
      const previous = this.options.createHost(
        this.location.directory(operation.previousSlot),
        false,
      )
      this.current = previous
      this.watch(previous)
      await this.verify(previous, 'active')
      this.recordBestEffort(operation, 'rolled_back')
    } catch {
      this.recordBestEffort(operation, 'uncertain')
      throw new Error('BACKUP_ACTIVATION_UNCERTAIN')
    }
  }

  /** 指针已经生效，不再回退；激活无法确认时以普通方式重新打开同一份数据。 */
  private async activateCandidate(candidate: HostedKernel): Promise<void> {
    try {
      await candidate.client.activate()
    } catch {
      try {
        await candidate.stop()
        const reopened = this.options.createHost(this.location.directory(), false)
        this.current = reopened
        this.watch(reopened)
        await this.verify(reopened, 'active')
      } catch {
        throw new Error('BACKUP_ACTIVATION_UNCERTAIN')
      }
    }
  }

  private async verify(host: HostedKernel, activation: 'active' | 'silent'): Promise<void> {
    const handshake = await host.client.handshake()
    if (handshake.sourceCommit !== this.options.sourceCommit || handshake.activation !== activation)
      throw new Error('DATA_LOCATION_INVALID')
  }

  private record(operation: RestoreOperation, phase: RestoreOperation['phase']): void {
    this.location.record({ ...operation, phase, updatedAt: new Date().toISOString() })
  }

  private recordBestEffort(operation: RestoreOperation, phase: RestoreOperation['phase']): void {
    // 激活指针是权威运行配置；辅助诊断记录写入失败不能撤销已生效的位置。
    try {
      this.record(operation, phase)
    } catch {
      /* 重启诊断根据实际位置指针核对候选ID，不能自动重放恢复。 */
    }
  }
}
