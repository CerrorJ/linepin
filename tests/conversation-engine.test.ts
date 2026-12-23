import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { test } from 'node:test'
import {
  businessCommandSchema,
  type ModelProfile,
  type RoleVersion,
  type Task,
  type TeamVersion,
} from '@linepin/agent-team-kernel/protocol'
import {
  engineModel,
  profileOptions,
  savedModelChoice,
} from '../apps/desktop/renderer/conversation-engine'
import {
  emptyExecutorDraft,
  resolveExecutor,
  taskEngine,
} from '../apps/desktop/renderer/executor-choice'

const now = new Date().toISOString()
const profile = (cli: 'codex' | 'claude', version = 1, id: string = randomUUID()): ModelProfile =>
  ({
    id,
    version,
    name: '公司网关',
    cli,
    model: 'gateway-model',
    reasoningEffort: '',
    createdAt: now,
  }) as ModelProfile
const role = (patch: Partial<RoleVersion> = {}): RoleVersion => ({
  id: randomUUID(),
  version: 1,
  name: '开发',
  responsibility: '写代码',
  model: '',
  permission: 'read-only',
  skills: [],
  createdAt: now,
  ...patch,
})

test('未改选时跟随角色；只调强度也保留角色的默认模型，还原后仍显示为默认', () => {
  const pinned = profile('claude')
  const base = { cli: 'claude' as const, model: '', modelProfileSnapshot: pinned }
  assert.equal(engineModel({ model: '', effort: '' }, base), undefined)
  const selection = engineModel({ model: '', effort: 'high' }, base)!
  assert.deepEqual(selection, {
    modelProfileRef: { id: pinned.id, version: 1 },
    model: '',
    reasoningEffort: 'high',
  })
  assert.deepEqual(savedModelChoice({ engine: { cli: 'claude', selection } }, base), {
    model: '',
    effort: 'high',
  })
  const native = engineModel({ model: 'model:sonnet', effort: '' }, base)!
  assert.deepEqual(native, { modelProfileRef: null, model: 'sonnet', reasoningEffort: '' })
  assert.equal(
    savedModelChoice({ engine: { cli: 'claude', selection: native } }, base).model,
    'model:sonnet',
  )
  // 升级前的对话只存了模型配置引用。
  const legacy = savedModelChoice({ runModelProfileRef: { id: pinned.id, version: 1 } }, undefined)
  assert.equal(legacy.model, `profile:${pinned.id}@1`)
})

test('模型配置只列当前 CLI 的最新版本，已固定的旧版本保留并标明', () => {
  const old = profile('codex')
  const current = profile('codex', 2, old.id)
  const models = [old, current, profile('claude')]
  assert.deepEqual(
    profileOptions(models, 'codex', '').map((option) => option.key),
    [`profile:${old.id}@2`],
  )
  const options = profileOptions(models, 'codex', `profile:${old.id}@1`)
  assert.deepEqual(
    options.map((option) => option.outdated),
    [false, true],
  )
})

test('新对话的 CLI 依次取明确选择、角色默认、最近对话、本机已有；换 CLI 不带过去旧模型', () => {
  const plain = role()
  const developer = role({ cli: 'codex', model: 'gpt', permission: 'workspace-write' })
  const builtin = role({ builtin: 'codex', cli: 'codex' })
  const base = { roles: [plain, developer], roleReadiness: [], teams: [], tasks: [], models: [] }
  assert.equal(resolveExecutor(base, emptyExecutorDraft).cli, 'claude')
  assert.equal(resolveExecutor({ ...base, roles: [builtin] }, emptyExecutorDraft).cli, 'codex')
  const recent = { engine: { cli: 'codex' } } as Task
  const picked = { ...emptyExecutorDraft, executor: plain.id }
  assert.equal(resolveExecutor({ ...base, tasks: [recent] }, picked).cli, 'codex')
  const direct = resolveExecutor(base, { ...emptyExecutorDraft, executor: developer.id })
  assert.deepEqual(taskEngine(direct), { cli: 'codex' })
  assert.equal(direct.writable, true)
  const switched = resolveExecutor(base, {
    ...emptyExecutorDraft,
    executor: developer.id,
    cli: 'claude',
    effort: 'low',
  })
  assert.deepEqual(taskEngine(switched), {
    cli: 'claude',
    selection: { modelProfileRef: null, model: '', reasoningEffort: 'low' },
  })
  assert.equal(resolveExecutor(base, { ...emptyExecutorDraft, executor: 'gone' }).value, '')
})

test('选团队时以负责人的默认引擎为准，只要有成员可写就说明会改文件', () => {
  const lead = role({ cli: 'claude' })
  const member = role({ permission: 'workspace-write' })
  const team: TeamVersion = {
    id: randomUUID(),
    version: 3,
    name: '交付团队',
    description: '',
    roleIds: [lead.id, member.id],
    coordinatorRoleId: lead.id,
    createdAt: now,
  }
  const state = {
    roles: [lead, member],
    roleReadiness: [],
    teams: [team],
    tasks: [],
    models: [],
  }
  const choice = resolveExecutor(state, { ...emptyExecutorDraft, executor: `team:${team.id}` })
  assert.equal(choice.role?.id, lead.id)
  assert.equal(choice.writable, true)
  const command = businessCommandSchema.parse({
    type: 'team.createTask',
    teamId: team.id,
    expectedTeamVersion: team.version,
    projectId: randomUUID(),
    title: '标题',
    goal: '目标',
    acceptanceCriteria: '目标',
    engine: taskEngine(choice),
  })
  assert.equal(command.type, 'team.createTask')
})
