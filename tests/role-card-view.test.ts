import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { test } from 'node:test'
import {
  roleVersionSchema,
  roleReadinessSchema,
  runSchema,
} from '@linepin/agent-team-kernel/protocol'
import {
  roleCardSkills,
  roleCardStatus,
  roleHasUnresolvedTrial,
  roleReadinessVersion,
  roleTrials,
} from '../apps/desktop/renderer/role-card-view'

test('卡片技能使用固定摘要且读取最新可用性，不把已卸载或不同内容显示为可用', () => {
  const { role } = fixture()
  const id = randomUUID(),
    digest = 'a'.repeat(64)
  const bound = { ...role, skills: [{ id, digest }] }
  const original = { id, version: 1, name: '固定技能', digest, available: true }
  assert.equal(roleCardSkills({ skills: [original] }, bound)[0]?.available, true)
  const removed = { ...original, version: 2, available: false }
  assert.equal(roleCardSkills({ skills: [original, removed] }, bound)[0]?.available, false)
  const replaced = { ...original, version: 2, digest: 'b'.repeat(64) }
  assert.equal(roleCardSkills({ skills: [original, replaced] }, bound)[0]?.available, false)
  assert.equal(bound.skills[0]?.digest, digest)
})

const fixture = () => {
  const role = roleVersionSchema.parse({
    id: randomUUID(),
    version: 1,
    name: '状态角色',
    responsibility: '投影夹具',
    cli: 'codex',
    model: '',
    permission: 'read-only',
    skills: [],
    createdAt: new Date().toISOString(),
  })
  const readiness = roleReadinessSchema.parse({
    roleId: role.id,
    roleVersion: 1,
    version: 4,
    state: 'disabled',
    enabled: false,
    latestTrialRunId: randomUUID(),
    failureCode: null,
    updatedAt: role.createdAt,
  })
  const run = runSchema.parse({
    id: readiness.latestTrialRunId,
    version: 4,
    taskId: randomUUID(),
    projectId: randomUUID(),
    attempt: 1,
    retryOfRunId: null,
    status: 'succeeded',
    purpose: 'role_trial',
    roleSnapshot: role,
    baselineCommit: 'a'.repeat(40),
    goalSnapshot: '随机挑战',
    acceptanceSnapshot: '匹配文件',
    executionBranch: 'fixture',
    workDirectory: 'fixture',
    createdAt: role.createdAt,
    startedAt: role.createdAt,
    endedAt: role.createdAt,
    failureCode: null,
    processState: 'confirmed_ended',
  })
  return { role, readiness, run }
}

test('角色只有可用与已停用：没有记录或旧试运行未通过都可用，停用不随新版本改变', () => {
  const f = fixture()
  const state = { roleReadiness: [f.readiness] }
  const before = JSON.stringify(state)
  assert.equal(roleCardStatus({ roleReadiness: [] }, f.role), '可用')
  assert.equal(roleReadinessVersion({ roleReadiness: [] }, f.role), 0)
  assert.equal(roleCardStatus(state, f.role), '已停用')
  const edited = { ...f.role, version: 2 }
  assert.equal(roleCardStatus(state, edited), '已停用')
  assert.equal(roleReadinessVersion(state, f.role), 4)
  const usable = { ...f.readiness, state: 'ready' as const, enabled: true }
  assert.equal(roleCardStatus({ roleReadiness: [usable] }, f.role), '可用')
  assert.equal(JSON.stringify(state), before)
})

test('旧试运行仍可查看，只有状态未知的需要核对；普通任务不混入', () => {
  const f = fixture()
  const uncertain = {
    ...f.run,
    id: randomUUID(),
    status: 'stopping' as const,
    processState: 'uncertain' as const,
  }
  const business = { ...uncertain, id: randomUUID(), purpose: 'task' as const }
  const state = { runs: [f.run, uncertain, business] }
  assert.deepEqual(roleTrials(state, f.role.id), [f.run, uncertain])
  assert.equal(roleHasUnresolvedTrial(state, f.role.id), true)
  assert.equal(roleHasUnresolvedTrial({ runs: [f.run, business] }, f.role.id), false)
  assert.equal(roleHasUnresolvedTrial(state, randomUUID()), false)
})
