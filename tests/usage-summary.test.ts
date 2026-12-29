import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { test } from 'node:test'
import type { Run } from '@linepin/agent-team-kernel/protocol'
import { usageSummary } from '../apps/desktop/renderer/usage-summary'
import { reviewReason } from '../apps/desktop/renderer/review-notes-text'
import { byteText } from '../apps/desktop/renderer/byte-text'

const now = new Date(2026, 11, 29, 12)

/** 只构造统计用到的字段。 */
const run = (cli: 'codex' | 'claude', totalTokens: number | undefined, extra: object = {}) =>
  ({
    id: randomUUID(),
    projectId: 'p',
    roleSnapshot: { cli },
    startedAt: now.toISOString(),
    endedAt: now.toISOString(),
    ...(totalTokens === undefined ? {} : { usage: { totalTokens } }),
    ...extra,
  }) as unknown as Run

const resumed = (source: Run) => ({
  resume: { sourceRunId: source.id, workspaceRunId: source.id, sessionId: 's' },
})

test('Codex 续接回报累计值，只计入每次新增的部分；中间一次没有数字也不重复', () => {
  const first = run('codex', 100)
  const second = run('codex', 250, resumed(first))
  const silent = run('codex', undefined, resumed(second))
  const fourth = run('codex', 400, resumed(silent))
  const claude = run('claude', 30, resumed(fourth))
  const summary = usageSummary({ runs: [first, second, silent, fourth, claude] }, '今天', now)
  assert.equal(summary.total, 430)
  assert.equal(summary.unknown, 1)
  assert.deepEqual(summary.clis, [
    ['codex', 400],
    ['claude', 30],
  ])
})

test('接着历史会话的首次执行分不出本次用量，不计入；时间范围按本机日期', () => {
  const history = run('codex', 9000, { historySessionId: randomUUID() })
  const next = run('codex', 9100, resumed(history))
  const old = run('claude', 70, { startedAt: new Date(2026, 10, 30, 23).toISOString() })
  const runs = [history, next, old]
  assert.equal(usageSummary({ runs }, '本月', now).total, 100)
  assert.equal(usageSummary({ runs }, '本月', now).unknown, 1)
  assert.equal(usageSummary({ runs }, '全部时间', now).total, 170)
})

test('行评论写明文件、行号和原代码，与补充说明合成一条意见', () => {
  const note = {
    id: '1',
    path: 'src/a.ts',
    row: 3,
    line: 12,
    removed: false,
    code: '  foo()',
    text: '改名',
  }
  assert.equal(
    reviewReason(' 再看一下 ', [note, { ...note, removed: true, line: 9 }]),
    '再看一下\n\n针对改动的意见：\n- src/a.ts 第 12 行\n  > foo()\n  改名\n- src/a.ts 原第 9 行（已删除）\n  > foo()\n  改名',
  )
  assert.equal(reviewReason('  ', []), '')
})

test('占用大小按 1024 进位', () => {
  assert.deepEqual([0, 512, 1536, 20 * 1024 ** 2, 3 * 1024 ** 3].map(byteText), [
    '0 B',
    '512 B',
    '1.5 KB',
    '20 MB',
    '3.0 GB',
  ])
})
