import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { test } from 'node:test'
import type { Run, Task, WorkspaceSnapshot } from '@linepin/agent-team-kernel/protocol'
import { conversationTurns } from '../apps/desktop/renderer/conversation-turns'
import { teamReview, teamSteps } from '../apps/desktop/renderer/team-progress'

const note = (text: string) => ({ id: randomUUID(), text, createdAt: new Date().toISOString() })
const runOf = (taskId: string, attempt: number, patch: Partial<Run> = {}) =>
  ({ id: randomUUID(), taskId, attempt, feedbackSnapshot: '', ...patch }) as Run

test('整段对话按执行还原：每条消息只在首次带上时出现，同一退回理由不重复，未带上的排在最后', () => {
  const [first, second, waiting] = [note('先改标题'), note('再补测试'), note('还没带上')]
  const task = { id: randomUUID(), supplements: [first!, second!, waiting!] }
  const runs = [
    runOf(task.id, 3, { supplementSnapshot: [first!, second!], feedbackSnapshot: '标题不对' }),
    runOf(task.id, 1),
    runOf(task.id, 2, { supplementSnapshot: [first!], feedbackSnapshot: '标题不对' }),
    runOf(randomUUID(), 1),
  ]
  const { turns, pending } = conversationTurns({ runs, deliveries: [] }, task)
  assert.deepEqual(
    turns.map(({ run, notes, feedback }) => [run.attempt, notes.map((n) => n.text), feedback]),
    [
      [1, [], ''],
      [2, ['先改标题'], '标题不对'],
      [3, ['再补测试'], ''],
    ],
  )
  assert.deepEqual(pending, [waiting])
})

test('已复核只认真正完成的复核派活；复核后又有可写成员执行就不再算', () => {
  const parentId = randomUUID()
  const lead = randomUUID()
  let clock = 0
  const step = (review: boolean, status: Task['status'], permission = 'workspace-write') => {
    const id = randomUUID()
    const task = {
      id,
      parentTaskId: parentId,
      status,
      createdAt: new Date(++clock).toISOString(),
      dispatch: { leadRunId: lead, round: clock, review, returned: true },
    } as Task
    return { task, run: runOf(id, 1, { roleSnapshot: { permission } as Run['roleSnapshot'] }) }
  }
  const review = (...items: ReturnType<typeof step>[]) => {
    const state = {
      tasks: items.map((item) => item.task).reverse(),
      runs: items.map((item) => item.run),
      deliveries: [],
    } as unknown as WorkspaceSnapshot
    return teamReview(teamSteps(state, parentId), lead)
  }
  const work = step(false, 'done')
  assert.equal(review(work), 'none')
  assert.equal(review(work, step(true, 'ready', 'read-only')), 'none')
  const checked = step(true, 'done', 'read-only')
  assert.equal(review(work, checked), 'reviewed')
  assert.equal(review(work, checked, step(false, 'done', 'read-only')), 'reviewed')
  assert.equal(review(work, checked, step(false, 'done')), 'outdated')
})
