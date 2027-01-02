import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { test } from 'node:test'
import type { Run, Task, WorkspaceSnapshot } from '@linepin/agent-team-kernel/protocol'
import { conversationFlow } from '../apps/desktop/renderer/conversation-flow'
import { canStop, startLabel, startPlaceholder } from '../apps/desktop/renderer/composer-mode'

const runOf = (taskId: string, attempt: number, cli: 'codex' | 'claude') =>
  ({ id: randomUUID(), taskId, attempt, roleSnapshot: { cli } }) as Run

const stepOf = (parentTaskId: string, order: number, leadRunId?: string) =>
  ({
    id: randomUUID(),
    parentTaskId,
    createdAt: new Date(order).toISOString(),
    ...(leadRunId ? { dispatch: { leadRunId, round: order, review: false, returned: true } } : {}),
  }) as Task

const stateOf = (runs: Run[], tasks: Task[] = []) =>
  ({ runs, tasks, deliveries: [] }) as unknown as WorkspaceSnapshot

test('交接流程按 CLI 换手分段，连续使用同一 CLI 的执行合为一段', () => {
  const id = randomUUID()
  const runs = [
    runOf(id, 3, 'claude'),
    runOf(id, 1, 'codex'),
    runOf(id, 2, 'codex'),
    runOf(id, 4, 'codex'),
    runOf(randomUUID(), 1, 'claude'),
  ]
  const flow = conversationFlow(stateOf(runs), id)
  assert.deepEqual(
    flow?.segments.map(({ first, last }) => [first.roleSnapshot.cli, first.attempt, last.attempt]),
    [
      ['codex', 1, 2],
      ['claude', 3, 3],
      ['codex', 4, 4],
    ],
  )
})

test('没有换过 CLI、也没有派给成员的对话不显示交接流程', () => {
  const id = randomUUID()
  assert.equal(conversationFlow(stateOf([]), id), undefined)
  const runs = [runOf(id, 1, 'codex'), runOf(id, 2, 'codex')]
  assert.equal(conversationFlow(stateOf(runs), id), undefined)
})

test('成员子任务归到派出它的那一段；没有派活记录的旧分工直接列在对话下', () => {
  const id = randomUUID()
  const [first, second] = [runOf(id, 1, 'codex'), runOf(id, 2, 'claude')]
  const late = stepOf(id, 3, second.id)
  const early = stepOf(id, 1, first.id)
  const legacy = stepOf(id, 2)
  const flow = conversationFlow(stateOf([first, second], [late, early, legacy]), id)
  assert.deepEqual(
    flow?.segments.map(({ steps }) => steps.map(({ task }) => task.id)),
    [[early.id], [late.id]],
  )
  assert.deepEqual(
    flow?.steps.map(({ task }) => task.id),
    [legacy.id],
  )
})

test('发送按钮说明实际动作；进程状态不明时不提供停止', () => {
  const ended = (status: Run['status']) => ({ status, processState: 'confirmed_ended' }) as Run
  assert.equal(startLabel(undefined), '开始执行')
  assert.equal(startLabel(ended('succeeded')), '带上补充继续')
  assert.equal(startLabel(ended('failed')), '重新执行')
  assert.match(startPlaceholder(ended('stopped')), /重新执行/)
  assert.equal(canStop(undefined), false)
  assert.equal(canStop(ended('succeeded')), false)
  assert.equal(canStop({ status: 'running', processState: 'active' } as Run), true)
  assert.equal(canStop({ status: 'running', processState: 'uncertain' } as Run), false)
})
