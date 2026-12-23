import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { ScheduleRule } from '@linepin/agent-team-kernel/protocol'
import { scheduleRunCode, scheduleState } from '../apps/desktop/renderer/schedule-status'
import {
  emptyTiming,
  localTimezone,
  ruleText,
  scheduleRule,
  timingDraft,
} from '../apps/desktop/renderer/schedule-timing'

const same = (text: string) => text
const cron = (expression: string, timezone = localTimezone()): ScheduleRule => ({
  kind: 'cron',
  expression,
  timezone,
})

test('每天、每周、间隔、一次和 Cron 保存后重新打开不变', () => {
  const rules: ScheduleRule[] = [
    cron('0 9 * * *'),
    cron('30 18 * * 1,5'),
    cron('*/15 9-18 * * 1-5'),
    cron('5 8 * * *', 'America/New_York'),
    { kind: 'interval', everyMs: 90 * 60_000 },
    { kind: 'interval', everyMs: 2 * 3_600_000 },
    { kind: 'once', runAt: '2027-01-05T01:30:00.000Z' },
  ]
  for (const rule of rules) assert.deepEqual(scheduleRule(timingDraft(rule)), rule)
  assert.equal(timingDraft(rules[2]!).kind, 'cron')
  assert.equal(timingDraft(rules[4]!).unit, 'minute')
  assert.equal(timingDraft(rules[5]!).every, 2)
})

test('切换方式不丢已填内容，每周按星期顺序保存', () => {
  const draft = { ...emptyTiming(), time: '07:05', days: [5, 0, 3] }
  assert.deepEqual(scheduleRule({ ...draft, kind: 'weekly' }), cron('5 7 * * 0,3,5'))
  assert.deepEqual(scheduleRule({ ...draft, kind: 'daily' }), cron('5 7 * * *'))
})

test('时间写成一句话：工作日、星期、其他时区与无法简写的 Cron', () => {
  const text = (rule: ScheduleRule) => ruleText(rule, same, 'zh-CN')
  assert.equal(text(cron('0 9 * * *')), '每天 09:00')
  assert.equal(text(cron('0 9 * * 1,2,3,4,5')), '工作日 09:00')
  // 在对话里创建时，模型通常写成范围。
  assert.equal(text(cron('0 9 * * 1-5')), '工作日 09:00')
  assert.equal(text(cron('0 9 * * 1-3,5')), '周一、周二、周三、周五 09:00')
  assert.deepEqual(timingDraft(cron('0 9 * * 1-5')).days, [1, 2, 3, 4, 5])
  assert.equal(text(cron('30 18 * * 0,1')), '周一、周日 18:30')
  assert.equal(text(cron('0 9 1 * *')), 'Cron 0 9 1 * *')
  assert.equal(text(cron('99 9 * * *')), 'Cron 99 9 * * *')
  assert.equal(text(cron('0 9 * * *', 'Etc/GMT+11')), '每天 09:00 (Etc/GMT+11)')
  assert.equal(text({ kind: 'interval', everyMs: 3_600_000 }), '每 1 小时')
})

test('正在执行优先于开关状态；跳过与失败说明原因', () => {
  assert.equal(scheduleState({ status: 'paused' }, [{ status: 'running' }]).label, '执行中')
  assert.equal(scheduleState({ status: 'completed' }, [{ status: 'succeeded' }]).label, '已结束')
  assert.equal(scheduleRunCode({ code: 'SCHEDULE_OVERLAP' }), '上一轮还没有结束。')
  assert.match(scheduleRunCode({ code: 'PROVIDER_RATE_LIMITED' }), /限流/)
  assert.equal(scheduleRunCode({ code: null }), '')
})
