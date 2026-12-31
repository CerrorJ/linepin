import { randomUUID } from 'node:crypto'
import {
  eventSchema,
  handshakeSchema,
  responseSchema,
  type KernelHandshake,
  requestSchema,
  type KernelRequest,
  type KernelResponse,
  type BusinessCommand,
  type PreflightInput,
  type TaskTimelineInput,
  type CliCheckInput,
  type CliSessionsInput,
  type SkillLocateInput,
  type SkillSearchInput,
  type AttachmentAddInput,
  type ProjectFeishuInput,
  type FeishuRestoreInput,
  type FeishuRestoreStatus,
  type WorkspaceRestoreAbort,
  type WorkspaceRestoreStatus,
  feishuRestoreStatusSchema,
  projectFeishuStatusSchema,
  workspaceRestoreAbortSchema,
  workspaceRestoreStatusSchema,
} from '@linepin/agent-team-kernel/protocol'

export interface KernelTransport {
  send(message: KernelRequest): void
  onMessage(listener: (message: unknown) => void): void
  acknowledgeShutdown?(requestId: string): void
}

type MaintenanceMethod = 'workspace.backup' | 'workspace.backup.inspect' | 'workspace.restore'
type MaintenanceInput = {
  [Method in MaintenanceMethod]: Omit<
    Extract<KernelRequest, { method: Method }>,
    'requestId' | 'protocolVersion'
  >
}[MaintenanceMethod]

type RoleFeishuMethod = 'feishu.role.connect' | 'feishu.role.disconnect' | 'feishu.role.status'
type RoleFeishuInput = {
  [Method in RoleFeishuMethod]: Omit<
    Extract<KernelRequest, { method: Method }>,
    'requestId' | 'protocolVersion'
  >
}[RoleFeishuMethod]

interface PendingRequest {
  resolve(value: unknown): void
  reject(reason: Error): void
  timer: ReturnType<typeof setTimeout>
}

/** 仅处理契约与连接；业务结果始终由 Agent-Team 裁决。 */
export class KernelClient {
  private readonly pending = new Map<string, PendingRequest>()
  private disconnected = false

  constructor(private readonly transport: KernelTransport) {
    transport.onMessage((message) => this.receive(message))
  }

  async handshake(): Promise<KernelHandshake> {
    return handshakeSchema.parse(await this.request('kernel.handshake'))
  }

  /** 先验证停机结果，再通知私有传输端退出；仍由宿主另行核对 OS 退出。 */
  async shutdown(): Promise<void> {
    const requestId = randomUUID()
    const result = await this.sendRequest({
      protocolVersion: 1,
      requestId,
      method: 'kernel.shutdown',
      ...(this.transport.acknowledgeShutdown ? { acknowledgeExit: true as const } : {}),
    })
    if (
      typeof result !== 'object' ||
      result === null ||
      !('state' in result) ||
      result.state !== 'stopped'
    )
      throw new Error('内核未确认安全停止')
    this.transport.acknowledgeShutdown?.(requestId)
  }

  request(
    method:
      | 'kernel.handshake'
      | 'kernel.health'
      | 'kernel.activate'
      | 'kernel.diagnostics'
      | 'kernel.shutdown'
      | 'workspace.snapshot'
      | 'workspace.localSkills'
      | 'feishu.connect'
      | 'feishu.disconnect'
      | 'feishu.status',
  ): Promise<unknown> {
    return this.sendRequest({ protocolVersion: 1, requestId: randomUUID(), method })
  }

  command(command: BusinessCommand, key: string): Promise<unknown> {
    // 合并与清理要检出或删除整个工作目录，大仓库可能超过普通命令的时限。
    const slow = command.type === 'delivery.merge' || command.type === 'task.releaseWorkspace'
    return this.sendRequest(
      { protocolVersion: 1, requestId: randomUUID(), method: 'workspace.command', command, key },
      slow ? 300_000 : 30_000,
    )
  }

  /** 逐个统计隔离目录的文件，依赖较多时需要更久。 */
  storage(): Promise<unknown> {
    return this.sendRequest(
      { protocolVersion: 1, requestId: randomUUID(), method: 'workspace.storage' },
      120_000,
    )
  }

  addAttachment(input: AttachmentAddInput): Promise<unknown> {
    return this.sendRequest({
      protocolVersion: 1,
      requestId: randomUUID(),
      method: 'workspace.attachment.add',
      input,
    })
  }

  preflight(input: PreflightInput): Promise<unknown> {
    return this.sendRequest({
      protocolVersion: 1,
      requestId: randomUUID(),
      method: 'workspace.preflight',
      input,
    })
  }

  checkCli(input: CliCheckInput): Promise<unknown> {
    return this.sendRequest({
      protocolVersion: 1,
      requestId: randomUUID(),
      method: 'kernel.cliCheck',
      input,
    })
  }

  /** 首次读取需要启动 CLI 自带的服务，沿用较长时限。 */
  cliSessions(input: CliSessionsInput): Promise<unknown> {
    return this.sendRequest(
      { protocolVersion: 1, requestId: randomUUID(), method: 'workspace.cliSessions', input },
      60_000,
    )
  }

  searchSkills(input: SkillSearchInput): Promise<unknown> {
    return this.sendRequest({
      protocolVersion: 1,
      requestId: randomUUID(),
      method: 'workspace.skillSearch',
      input,
    })
  }

  /** 依次读取提交和文件清单，两次网络请求各有 15 秒时限。 */
  locateSkill(input: SkillLocateInput): Promise<unknown> {
    return this.sendRequest(
      { protocolVersion: 1, requestId: randomUUID(), method: 'workspace.skillLocate', input },
      45_000,
    )
  }

  taskTimeline(input: TaskTimelineInput): Promise<unknown> {
    return this.sendRequest({
      protocolVersion: 1,
      requestId: randomUUID(),
      method: 'workspace.taskTimeline',
      input,
    })
  }

  detail(
    method:
      | 'workspace.mergePreview'
      | 'workspace.projectFiles'
      | 'workspace.pullStatus'
      | 'workspace.delivery'
      | 'workspace.run'
      | 'workspace.activity'
      | 'workspace.runPreview',
    id: string,
  ): Promise<unknown> {
    return this.sendRequest({ protocolVersion: 1, requestId: randomUUID(), method, id })
  }

  inspectProject(projectId: string): Promise<unknown> {
    return this.sendRequest({
      protocolVersion: 1,
      requestId: randomUUID(),
      method: 'workspace.project.inspect',
      input: { projectId },
    })
  }

  maintenance(input: MaintenanceInput): Promise<unknown> {
    return this.sendRequest({ ...input, protocolVersion: 1, requestId: randomUUID() }, 180_000)
  }

  /** 恢复请求丢失响应后，按候选目录查询准备是否已经完成；内核可能仍在复制，沿用同一时限。 */
  async restoreStatus(targetDirectory: string): Promise<WorkspaceRestoreStatus> {
    return workspaceRestoreStatusSchema.parse(
      await this.sendRequest(
        {
          protocolVersion: 1,
          requestId: randomUUID(),
          method: 'workspace.restore.status',
          targetDirectory,
        },
        180_000,
      ),
    )
  }

  /** 放弃切换并恢复原工作台写入；只清理从未打开过的候选目录。 */
  async abortRestore(input: {
    targetDirectory: string
    restoreId: string
  }): Promise<WorkspaceRestoreAbort> {
    return workspaceRestoreAbortSchema.parse(
      await this.sendRequest({
        ...input,
        protocolVersion: 1,
        requestId: randomUUID(),
        method: 'workspace.restore.abort',
        discardCandidate: true,
      }),
    )
  }

  /** 静默内核只有收到激活才开始派发执行和连接飞书；重复调用无副作用。 */
  async activate(): Promise<void> {
    await this.request('kernel.activate')
  }

  async feishuRestore(input: FeishuRestoreInput): Promise<FeishuRestoreStatus> {
    return feishuRestoreStatusSchema.parse(
      await this.sendRequest({
        protocolVersion: 1,
        requestId: randomUUID(),
        method: 'feishu.restore',
        input,
      }),
    )
  }

  async projectFeishu(input: ProjectFeishuInput) {
    const raw = await this.sendRequest(
      { protocolVersion: 1, requestId: randomUUID(), method: 'feishu.project', input },
      90000,
    )
    return projectFeishuStatusSchema.parse(raw)
  }

  roleFeishu(input: RoleFeishuInput): Promise<unknown> {
    return this.sendRequest({ ...input, protocolVersion: 1, requestId: randomUUID() })
  }

  pairFeishu(
    input:
      | { method: 'feishu.pair.start'; name: string }
      | {
          method: 'feishu.pair.status' | 'feishu.pair.credentials' | 'feishu.pair.cancel'
          id: string
        },
  ): Promise<unknown> {
    const request = requestSchema.parse({ ...input, protocolVersion: 1, requestId: randomUUID() })
    return this.sendRequest(request)
  }

  private sendRequest(request: KernelRequest, timeoutMs = 30_000): Promise<unknown> {
    if (this.disconnected) return Promise.reject(new Error('内核连接已中断，请重启拾线后重新检测'))
    if (this.pending.size >= 100) return Promise.reject(new Error('内核请求过多，请稍后重试'))
    const requestId = request.requestId
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(requestId)
        reject(new Error('内核响应超时，执行状态待确认'))
      }, timeoutMs)
      this.pending.set(requestId, { resolve, reject, timer })
      try {
        this.transport.send(request)
      } catch (error) {
        this.finish(requestId, error instanceof Error ? error : new Error('发送失败'))
      }
    })
  }

  disconnect(): void {
    this.disconnected = true
    for (const id of this.pending.keys()) this.finish(id, new Error('内核连接已中断，状态待确认'))
  }

  private receive(input: unknown): void {
    if (typeof input !== 'object' || input === null || !('kind' in input)) return
    if (input.kind === 'event' && 'event' in input) {
      eventSchema.safeParse(input.event)
      return
    }
    if (input.kind !== 'response' || !('response' in input)) return
    const parsed = responseSchema.safeParse(input.response)
    if (!parsed.success) {
      this.disconnect()
      return
    }
    this.complete(parsed.data)
  }

  private complete(response: KernelResponse): void {
    if (!response.requestId) {
      this.disconnect()
      return
    }
    if (response.status === 'rejected') {
      this.finish(
        response.requestId,
        new Error(`${response.error.code}: ${response.error.message}`),
      )
    } else this.finish(response.requestId, undefined, response.result)
  }

  private finish(id: string, error?: Error, result?: unknown): void {
    const pending = this.pending.get(id)
    if (!pending) return
    clearTimeout(pending.timer)
    this.pending.delete(id)
    if (error) pending.reject(error)
    else pending.resolve(result)
  }
}
