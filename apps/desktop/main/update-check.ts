import { z } from 'zod'
import {
  updateStatusSchema,
  type UpdateStatus,
} from '../../../packages/system-bridge/desktop-contract'

const repository = 'CerrorJ/linepin'
const day = 24 * 60 * 60_000

const releaseSchema = z.object({
  tag_name: z.string().regex(/^v?\d{1,5}\.\d{1,5}\.\d{1,5}$/),
  draft: z.boolean(),
  prerelease: z.boolean(),
})

const parts = (version: string) => version.replace(/^v/, '').split('.').map(Number)

export const isNewer = (candidate: string, current: string): boolean => {
  const [next, own] = [parts(candidate), parts(current)]
  const index = next.findIndex((value, position) => value !== own[position])
  return index >= 0 && (next[index] ?? 0) > (own[index] ?? 0)
}

/**
 * 只查询公开发布页的版本号，不下载也不安装：安装包需要签名后才能安全地自动替换。
 * 请求不带设备、用户或项目信息。
 */
export class UpdateCheck {
  status: UpdateStatus = { state: 'unknown' }
  private timer: ReturnType<typeof setInterval> | undefined

  constructor(
    private readonly options: {
      version: string
      enabled: () => boolean
      fetch: (url: string, init: RequestInit) => Promise<Response>
    },
  ) {}

  /** 打开应用时查一次，之后每天一次。 */
  start(): void {
    const run = () => {
      if (this.options.enabled()) void this.check()
    }
    run()
    this.timer = setInterval(run, day)
  }

  stop(): void {
    clearInterval(this.timer)
  }

  async check(): Promise<UpdateStatus> {
    this.status = updateStatusSchema.parse(await this.query())
    return this.status
  }

  releaseUrl(): string {
    const base = `https://github.com/${repository}/releases`
    return this.status.state === 'available' ? `${base}/tag/v${this.status.version}` : base
  }

  private async query(): Promise<UpdateStatus> {
    try {
      const response = await this.options.fetch(
        `https://api.github.com/repos/${repository}/releases/latest`,
        {
          headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'Linepin' },
          signal: AbortSignal.timeout(15_000),
        },
      )
      // 仓库还没有正式发布时返回 404，不是故障。
      if (response.status === 404) return { state: 'unpublished' }
      if (!response.ok) return { state: 'failed' }
      const release = releaseSchema.parse(await response.json())
      return isNewer(release.tag_name, this.options.version)
        ? { state: 'available', version: release.tag_name.replace(/^v/, '') }
        : { state: 'latest' }
    } catch {
      return { state: 'failed' }
    }
  }
}

export const feedbackUrl = `https://github.com/${repository}/issues/new`
