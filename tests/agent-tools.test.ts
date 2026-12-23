import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Run, Schedule, Task } from '@linepin/agent-team-kernel/protocol'
import { canCompact, compactCommand, compactionText } from '../apps/desktop/renderer/compaction'
import { schedulesFromRun } from '../apps/desktop/renderer/schedule-origin'
import {
  emptyExecutorDraft,
  usesModelProfile,
  type ExecutorChoice,
} from '../apps/desktop/renderer/executor-choice'

test('/compact 只识别完整命令，后面的文字作为保留要求', () => {
  assert.deepEqual(compactCommand(' /compact '), {})
  assert.deepEqual(compactCommand('/compact 保留接口\n和表结构'), {
    instructions: '保留接口\n和表结构',
  })
  for (const text of ['/compacted', '请 /compact', 'compact', ''])
    assert.equal(compactCommand(text), undefined)
})

test('只有执行过且空闲的对话能整理；进行中不显示结果，中断与失败说明没有影响', () => {
  const task = { id: 'task', status: 'in_review' } as Task
  const ended = { taskId: 'task', attempt: 1, processState: 'confirmed_ended' } as Run
  assert.equal(canCompact(task, { runs: [ended] }), true)
  assert.equal(canCompact(task, { runs: [] }), false)
  assert.equal(canCompact({ ...task, status: 'in_progress' }, { runs: [ended] }), false)
  const compaction = (status: string, code: string | null = null) =>
    ({ compaction: { status, code } }) as Pick<Task, 'compaction'>
  assert.equal(canCompact({ ...task, ...compaction('running') }, { runs: [ended] }), false)
  assert.equal(compactionText(compaction('running')), '')
  assert.match(compactionText(compaction('succeeded')), /已整理/)
  assert.match(compactionText(compaction('failed', 'COMPACTION_INTERRUPTED')), /应用退出/)
  assert.match(compactionText(compaction('failed', 'COMPACTION_FAILED')), /没有变化/)
})

test('对话创建的计划归到当时的那次执行，不显示其他对话的计划', () => {
  const run = (id: string, attempt: number, createdAt: string) =>
    ({ id, taskId: 'task', attempt, createdAt }) as Run
  const schedule = (id: string, sourceTaskId: string, createdAt: string) =>
    ({ id, sourceTaskId, createdAt }) as Schedule
  const state = {
    runs: [run('first', 1, '2026-12-23T01:00:00Z'), run('second', 2, '2026-12-23T03:00:00Z')],
    schedules: [
      schedule('early', 'task', '2026-12-23T02:00:00Z'),
      schedule('late', 'task', '2026-12-23T03:00:01Z'),
      schedule('other', 'another', '2026-12-23T03:00:01Z'),
    ],
  }
  const ids = (id: string) => schedulesFromRun(state, { id: 'task' }, { id }).map((s) => s.id)
  assert.deepEqual(ids('first'), ['early'])
  assert.deepEqual(ids('second'), ['late'])
})

test('自定义模型服务不提供历史会话：改选的配置或角色默认的配置都算', () => {
  const profile = { id: 'profile', version: 1 }
  const choice = (patch: Partial<ExecutorChoice>) =>
    ({ cli: 'codex', model: emptyExecutorDraft, role: undefined, ...patch }) as ExecutorChoice
  const role = { cli: 'codex', model: '', modelProfileSnapshot: profile } as ExecutorChoice['role']
  assert.equal(usesModelProfile(choice({})), false)
  assert.equal(usesModelProfile(choice({ model: { model: 'profile:a@1', effort: '' } })), true)
  assert.equal(usesModelProfile(choice({ role })), true)
  // 换到另一个 CLI 后不再沿用角色的默认模型服务。
  assert.equal(usesModelProfile(choice({ role, cli: 'claude' })), false)
  assert.equal(usesModelProfile(choice({ role, model: { model: 'model:x', effort: '' } })), false)
})
