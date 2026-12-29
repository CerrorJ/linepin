import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { test } from 'node:test'
import { activityLines } from '../apps/desktop/renderer/activity-lines'

const runId = randomUUID()
const items = (labels: string[]) =>
  labels.map((label, sequence) => ({
    runId,
    label,
    sequence,
    occurredAt: new Date(Date.UTC(2026, 11, 16, 10, 0, sequence)).toISOString(),
  }))

test('执行日志：隐藏过程信号，工具名翻成动作，连续相同动作合并并保留首次时间', () => {
  const lines = activityLines(
    items([
      'session',
      'model',
      'Read',
      'tool_end',
      'Read',
      'tool_end',
      'context',
      'Bash',
      'tool_end',
      'mcp__docs__lookup',
      'stats',
      'result',
    ]),
  )
  assert.deepEqual(
    lines.map(({ label, tool, count }) => ({ label, tool, count })),
    [
      { label: 'CLI 已启动', tool: undefined, count: 1 },
      { label: '读取文件', tool: undefined, count: 2 },
      { label: '运行命令', tool: undefined, count: 1 },
      { label: '调用', tool: 'mcp__docs__lookup', count: 1 },
      { label: 'CLI 返回结果', tool: undefined, count: 1 },
    ],
  )
  assert.equal(lines[1]?.occurredAt, '2026-12-16T10:00:02.000Z')
  assert.deepEqual(activityLines(items(['tool_end', 'context', 'stats'])), [])
})

test('命令与文件摘要保留原文；同类动作合并后仍逐条列出', () => {
  const read = items(['Read', 'tool_end', 'Read', 'Bash']).map((item, index) =>
    index === 1 ? item : { ...item, detail: `内容 ${index}` },
  )
  assert.deepEqual(
    activityLines(read).map((line) => line.details),
    [['内容 0', '内容 2'], ['内容 3']],
  )
})
