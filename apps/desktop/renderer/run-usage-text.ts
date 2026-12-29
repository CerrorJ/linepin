import type { Run, RunPreview } from '@linepin/agent-team-kernel/protocol'

type Usage = NonNullable<Run['usage']>
type Translate = (text: string) => string

/** 中英文都用 K/M 缩写，与 CLI 自己的显示一致。 */
const compact = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 })
export const tokenText = (tokens: number): string => compact.format(tokens)
const full = new Intl.NumberFormat('en')

/** 只显示 CLI 回报过的数字，不估算；用量超过窗口说明统计异常，不展示比例。 */
export const usageText = (run: Pick<Run, 'usage' | 'roleSnapshot'>, t: Translate): string =>
  [totalText(run, t), contextText(run.usage?.contextUsedTokens, run.usage?.contextWindowTokens, t)]
    .filter(Boolean)
    .join(' · ')

/** Claude 回报本次执行的用量；Codex 续接时回报整段会话的累计值，两者不能用同一个说法。 */
const totalText = ({ usage, roleSnapshot }: Pick<Run, 'usage' | 'roleSnapshot'>, t: Translate) => {
  if (!usage?.totalTokens) return ''
  const label = roleSnapshot.cli === 'codex' ? '会话累计 N tokens' : '本次用量 N tokens'
  return t(label).replace('N', compact.format(usage.totalTokens))
}

const contextText = (used: number | undefined, window: number | undefined, t: Translate) => {
  if (!used) return ''
  if (!window) return t('上下文约 N tokens').replace('N', compact.format(used))
  if (used > window) return ''
  return t('上下文 N%').replace('N', String(Math.round((used / window) * 100)))
}

/** 执行中只有上下文占用，窗口大小要到这一轮结束才知道。 */
export const previewContextText = (preview: RunPreview | null, t: Translate): string =>
  contextText(preview?.contextUsedTokens, undefined, t)

/** 悬停时给出完整数字。 */
export const usageDetail = (usage: Usage | undefined, t: Translate): string => {
  if (!usage) return ''
  const window = usage.contextWindowTokens
  const rows: [string, number | undefined, string?][] = [
    ['输入', usage.inputTokens],
    ['输出', usage.outputTokens],
    ['缓存读取', usage.cacheReadTokens],
    ['缓存写入', usage.cacheCreationTokens],
    ['上下文', usage.contextUsedTokens, window ? ` / ${full.format(window)}` : ''],
  ]
  return rows
    .flatMap(([label, value, suffix = '']) =>
      value === undefined ? [] : [`${t(label)} ${full.format(value)}${suffix}`],
    )
    .join('\n')
}
