import type { KernelStatus } from '../../../packages/system-bridge/desktop-contract'

const crashPeriod = 10 * 60_000
const limit = 3

/**
 * 内核意外退出后自动重新启动。短时间内反复退出说明问题不会自行消失，
 * 此时停下来交给用户，避免不断重启占用资源或反复写入数据。
 */
export class KernelRecovery {
  private exits: number[] = []
  private state: KernelStatus['state'] = 'running'
  private restarts = 0

  constructor(
    private readonly restart: () => Promise<void>,
    private readonly delay: (milliseconds: number) => Promise<void> = wait,
  ) {}

  status(): KernelStatus {
    return { state: this.state, restarts: this.restarts }
  }

  async crashed(now = Date.now()): Promise<void> {
    if (this.state === 'restarting') return
    this.exits = [...this.exits.filter((time) => now - time < crashPeriod), now]
    if (this.exits.length > limit) {
      this.state = 'failed'
      return
    }
    this.state = 'restarting'
    await this.delay(this.exits.length * 1000)
    await this.attempt()
  }

  /** 用户要求重试时重新计数。 */
  async retry(): Promise<void> {
    if (this.state !== 'failed') return
    this.exits = []
    this.state = 'restarting'
    await this.attempt()
  }

  private async attempt(): Promise<void> {
    try {
      await this.restart()
      this.restarts++
      this.state = 'running'
    } catch {
      this.state = 'failed'
    }
  }
}

const wait = (milliseconds: number) =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, milliseconds)
  })
