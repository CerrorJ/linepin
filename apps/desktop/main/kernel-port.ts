import type { KernelTransport } from '../../../packages/kernel-client/client'

export interface KernelProcessPort {
  postMessage(message: unknown): void
  on(event: 'message', listener: (message: unknown) => void): unknown
}

/**
 * 内核确认停止后关闭发送。工具进程退出到 exit 事件送达之间，Electron 42 的
 * UtilityProcess.postMessage 会访问已经释放的通道，使整个应用崩溃（SIGSEGV），
 * 页面启动后的 CLI 检查就会落进这几毫秒，命令、轮询和凭据回复也可能，所以统一在这里拦住。
 */
export class KernelPort implements KernelTransport {
  private sealed = false

  constructor(private readonly process: KernelProcessPort) {}

  /** 已经确认停止；再次请求退出时只需等待进程结束，不能重新发送停机请求。 */
  get closed(): boolean {
    return this.sealed
  }

  send(message: unknown): void {
    if (this.sealed) throw new Error('内核连接已中断，状态待确认')
    this.process.postMessage(message)
  }

  onMessage(listener: (message: unknown) => void): void {
    this.process.on('message', listener)
  }

  acknowledgeShutdown(requestId: string): void {
    this.send({ kind: 'shutdown-ack', protocolVersion: 1, requestId })
    this.sealed = true
  }
}
