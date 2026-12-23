import type { ScheduleRule } from '@linepin/agent-team-kernel/protocol'

export type TimingKind = 'once' | 'interval' | 'daily' | 'weekly' | 'cron'

/** 表单里的时间设置；切换方式时保留其他方式已填的内容。 */
export interface TimingDraft {
  kind: TimingKind
  /** datetime-local 的值，按本机时区理解。 */
  runAt: string
  every: number
  unit: 'minute' | 'hour'
  time: string
  /** 0 为周日，与 Cron 一致。 */
  days: number[]
  expression: string
  timezone: string
}

type Translate = (text: string) => string

const minute = 60_000
const pad = (value: number) => String(value).padStart(2, '0')

export const localTimezone = (): string => Intl.DateTimeFormat().resolvedOptions().timeZone

export const localDateTime = (date: Date): string =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`

export const emptyTiming = (now = new Date()): TimingDraft => ({
  kind: 'daily',
  runAt: localDateTime(new Date(now.getTime() + 60 * minute)),
  every: 1,
  unit: 'hour',
  time: '09:00',
  days: [1],
  expression: '0 9 * * *',
  timezone: localTimezone(),
})

export const scheduleRule = (draft: TimingDraft): ScheduleRule => {
  const { kind, timezone } = draft
  if (kind === 'once') return { kind, runAt: new Date(draft.runAt).toISOString() }
  if (kind === 'interval')
    return { kind, everyMs: draft.every * (draft.unit === 'hour' ? 60 : 1) * minute }
  if (kind === 'cron') return { kind, expression: draft.expression.trim(), timezone }
  const [hour, minutes] = draft.time.split(':').map(Number)
  const days = kind === 'weekly' ? [...draft.days].sort().join(',') : '*'
  return { kind: 'cron', expression: `${minutes} ${hour} * * ${days}`, timezone }
}

/** 表单生成逗号列表，对话中创建的常用范围写法（如 1-5）；倒序范围不是合法的 Cron。 */
const parseDays = (field: string): number[] | undefined => {
  if (field === '*') return []
  const days = field.split(',').flatMap((part) => {
    const [from = 0, to = from] = part.split('-').map(Number)
    return Array.from({ length: Math.max(0, to - from + 1) }, (_, index) => from + index)
  })
  return days.length ? [...new Set(days)] : undefined
}

/** 每天、每周的写法转成表单能编辑的时间；其他 Cron 原样显示，不猜测含义。 */
const parseClock = (expression: string) => {
  const match = /^(\d{1,2}) (\d{1,2}) \* \* (\*|[0-6](?:-[0-6])?(?:,[0-6](?:-[0-6])?)*)$/.exec(
    expression,
  )
  if (!match || Number(match[1]) > 59 || Number(match[2]) > 23) return undefined
  const days = parseDays(match[3]!)
  if (!days) return undefined
  return { time: `${pad(Number(match[2]))}:${pad(Number(match[1]))}`, days }
}

export const timingDraft = (rule: ScheduleRule): TimingDraft => {
  const draft = emptyTiming()
  if (rule.kind === 'once')
    return { ...draft, kind: 'once', runAt: localDateTime(new Date(rule.runAt)) }
  if (rule.kind === 'interval') {
    const hours = rule.everyMs % (60 * minute) === 0
    return {
      ...draft,
      kind: 'interval',
      every: rule.everyMs / (hours ? 60 * minute : minute),
      unit: hours ? 'hour' : 'minute',
    }
  }
  const { expression, timezone } = rule
  const clock = parseClock(expression)
  if (!clock) return { ...draft, kind: 'cron', expression, timezone }
  return {
    ...draft,
    kind: clock.days.length ? 'weekly' : 'daily',
    time: clock.time,
    days: clock.days.length ? clock.days : draft.days,
    expression,
    timezone,
  }
}

/** 从周一开始排列，值仍与 Cron 一致。 */
export const weekdays = [
  { value: 1, label: '周一' },
  { value: 2, label: '周二' },
  { value: 3, label: '周三' },
  { value: 4, label: '周四' },
  { value: 5, label: '周五' },
  { value: 6, label: '周六' },
  { value: 0, label: '周日' },
] as const

export const ruleText = (rule: ScheduleRule, t: Translate, language: string): string => {
  if (rule.kind === 'once') return dateTimeText(rule.runAt, language)
  if (rule.kind === 'interval') {
    const { every, unit } = timingDraft(rule)
    return t(unit === 'hour' ? '每 N 小时' : '每 N 分钟').replace('N', String(every))
  }
  const zone = rule.timezone === localTimezone() ? '' : ` (${rule.timezone})`
  const clock = parseClock(rule.expression)
  if (!clock) return `Cron ${rule.expression}${zone}`
  return `${daysText(clock.days, t)} ${clock.time}${zone}`
}

const daysText = (days: number[], t: Translate): string => {
  if (!days.length || days.length === 7) return t('每天')
  if ([...days].sort().join() === '1,2,3,4,5') return t('工作日')
  return weekdays
    .filter((day) => days.includes(day.value))
    .map((day) => t(day.label))
    .join(t('、'))
}

export const dateTimeText = (value: string, language: string): string =>
  new Date(value).toLocaleString(language, { dateStyle: 'medium', timeStyle: 'short' })
