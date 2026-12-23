import assert from 'node:assert/strict'
import { test } from 'node:test'
import { randomUUID } from 'node:crypto'
import type { Task, Run } from '@linepin/agent-team-kernel/protocol'
import { taskGroups } from '../apps/desktop/renderer/task-views'

const task = (status: Task['status']): Task => ({
  id: randomUUID(),
  version: 1,
  projectId: randomUUID(),
  roleId: randomUUID(),
  title: '分组测试',
  goal: '投影',
  acceptanceCriteria: '无需执行',
  status,
  createdAt: new Date().toISOString(),
})
const run = (
  task: Task,
  status: Run['status'],
  attempt = 1,
  processState: Run['processState'] = 'not_started',
) => ({ taskId: task.id, status, attempt, processState })

test('状态筛选使用权威快照：人工/交付/不确定状态不冒充执行中，重试取最大attempt', () => {
  const ready = task('ready'),
    running = task('in_progress'),
    waiting = task('in_progress')
  const uncertain = task('in_progress'),
    review = task('in_review'),
    done = task('done')
  const trial = { ...task('ready'), purpose: 'role_trial' as const }
  const state = {
    tasks: [ready, running, waiting, uncertain, review, done, trial],
    runs: [
      run(running, 'running', 2, 'active'),
      run(running, 'failed', 1, 'confirmed_ended'),
      run(waiting, 'waiting_approval'),
      run(uncertain, 'stopping', 1, 'uncertain'),
    ],
    humanRequests: [{ taskId: waiting.id, status: 'pending' as const }],
  }
  const before = JSON.stringify(state)
  const groups = taskGroups(state)
  assert.deepEqual(
    groups.all.map((item) => item.id),
    state.tasks.slice(0, 6).map((item) => item.id),
  )
  assert.deepEqual(groups.running, [running])
  assert.deepEqual(groups.pending, [waiting, uncertain, review])
  assert.deepEqual(groups.done, [done])
  assert.equal(JSON.stringify(state), before)
})

test('升级前的固定分工没有父任务Run：按实际子任务投影，待处理优先，全部停止不冒充活动，权威验收状态保留', () => {
  const parent = { ...task('in_progress'), purpose: 'team_parent' as const }
  const child = { ...task('in_progress'), parentTaskId: parent.id }
  const other = { ...task('in_progress'), parentTaskId: parent.id }
  const state = {
    tasks: [parent, child, other],
    runs: [run(child, 'running', 1, 'active'), run(other, 'queued')],
    humanRequests: [],
  }
  assert.deepEqual(taskGroups(state).running, [parent, child, other])
  const waiting = {
    ...state,
    runs: [state.runs[0]!, run(other, 'waiting_approval')],
    humanRequests: [{ taskId: other.id, status: 'pending' as const }],
  }
  assert.deepEqual(taskGroups(waiting).pending, [other])
  assert.deepEqual(taskGroups(waiting).running, [child])
  const uncertain = { ...state, runs: [state.runs[0]!, run(other, 'stopping', 1, 'uncertain')] }
  assert.deepEqual(taskGroups(uncertain).pending, [other])
  const stopped = {
    ...state,
    runs: [run(child, 'stopped', 1, 'confirmed_ended'), run(other, 'failed', 1, 'confirmed_ended')],
  }
  assert.deepEqual(taskGroups(stopped).running, [])
  assert.deepEqual(taskGroups(stopped).pending, [other])
  const allStopped = {
    ...stopped,
    runs: [stopped.runs[0]!, run(other, 'stopped', 1, 'confirmed_ended')],
  }
  assert.deepEqual(taskGroups(allStopped).pending, [])
  const reviewing = {
    ...state,
    tasks: [
      { ...parent, status: 'in_review' as const },
      { ...child, status: 'in_review' as const },
    ],
  }
  assert.deepEqual(taskGroups(reviewing).pending, [reviewing.tasks[1]])
  const done = { ...state, tasks: [{ ...parent, status: 'done' as const }] }
  assert.deepEqual(taskGroups(done).done, done.tasks)
  assert.equal(
    state.runs.some((item) => item.taskId === parent.id),
    false,
  )
  assert.equal(parent.status, 'in_progress')
})

test('自主协作以负责人的执行为准：等成员算执行中，成员提问找用户，成员失败交回负责人', () => {
  const parent = {
    ...task('in_progress'),
    purpose: 'team_parent' as const,
    collaboration: { maxRounds: 16 },
  }
  const child = {
    ...task('in_progress'),
    parentTaskId: parent.id,
    dispatch: { leadRunId: randomUUID(), round: 1, review: false, returned: false },
  }
  const lead = run(parent, 'waiting_team', 1, 'confirmed_ended')
  const state = {
    tasks: [parent, child],
    runs: [lead, run(child, 'running', 1, 'active')],
    humanRequests: [],
  }
  assert.deepEqual(taskGroups(state).running, [parent, child])
  const asking = {
    ...state,
    runs: [lead, run(child, 'waiting_input')],
    humanRequests: [{ taskId: child.id, status: 'pending' as const }],
  }
  assert.deepEqual(taskGroups(asking).pending, [child])
  const failed = {
    ...state,
    tasks: [parent, { ...child, status: 'ready' as const }],
    runs: [lead, run(child, 'failed', 1, 'confirmed_ended')],
  }
  assert.deepEqual(taskGroups(failed).pending, [])
  assert.deepEqual(taskGroups(failed).running, [parent])
  const unknown = { ...failed, runs: [lead, run(child, 'interrupted', 1, 'uncertain')] }
  assert.deepEqual(
    taskGroups(unknown).pending.map((item) => item.id),
    [child.id],
  )
  const limited = {
    ...failed,
    tasks: [{ ...parent, status: 'ready' as const }, child],
    runs: [run(parent, 'failed', 1, 'confirmed_ended')],
  }
  assert.deepEqual(
    taskGroups(limited).pending.map((item) => item.id),
    [parent.id],
  )
})
