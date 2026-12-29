import type { Run } from '@linepin/agent-team-kernel/protocol'

export interface SleepBlocker {
  start(): number
  stop(id: number): void
}

/** 仅在有执行进行时阻止系统自动睡眠；屏幕照常关闭，合盖仍会睡眠。 */
export class KeepAwake {
  private id: number | undefined

  constructor(
    private readonly blocker: SleepBlocker,
    private readonly enabled: () => boolean,
  ) {}

  /** 读不到状态时传 undefined：保持现状，短暂断线不反复切换。 */
  observe(runs: Pick<Run, 'processState'>[] | undefined): void {
    if (!runs) return
    const needed = this.enabled() && runs.some((run) => run.processState === 'active')
    if (needed && this.id === undefined) this.id = this.blocker.start()
    if (!needed) this.release()
  }

  release(): void {
    if (this.id !== undefined) this.blocker.stop(this.id)
    this.id = undefined
  }
}
