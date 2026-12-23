import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { ModelProfile } from '@linepin/agent-team-kernel/protocol'
import {
  effortLabel,
  effortTarget,
  keepSupportedEffort,
  supportedEfforts,
} from '../apps/desktop/renderer/model-efforts'

const models = [
  { id: 'gpt-a', name: 'A', efforts: ['low', 'ultra'], isDefault: true as const },
  { id: 'gpt-b', name: 'B', efforts: ['low', 'high'] },
  { id: 'fixed', name: 'Fixed', efforts: [] },
  { id: 'silent', name: 'Silent' },
]
const common = ['low', 'medium', 'high', 'xhigh', 'max']
const profile = (provider: ModelProfile['provider'], model: string) =>
  ({ id: 'p', version: 2, cli: 'codex', provider, model }) as ModelProfile

test('强度跟随实际会用的模型：所选模型、角色默认、CLI 默认依次判断', () => {
  const efforts = (...input: Parameters<typeof effortTarget>) =>
    supportedEfforts(models, effortTarget(...input))
  assert.deepEqual(efforts({ model: 'model:gpt-b' }, undefined, []), ['low', 'high'])
  assert.deepEqual(efforts({ model: '' }, undefined, []), ['low', 'ultra'])
  assert.deepEqual(efforts({ model: '' }, { cli: 'codex', model: 'gpt-b' }, []), ['low', 'high'])
  assert.deepEqual(efforts({ model: 'model:fixed' }, undefined, []), [])
  assert.deepEqual(efforts({ model: 'model:silent' }, undefined, []), common)
  assert.deepEqual(
    efforts({ model: 'profile:p@2' }, undefined, [profile('cli-managed', 'gpt-b')]),
    ['low', 'high'],
  )
})

test('自定义模型服务即使与 CLI 模型同名也不套用其档位；列表未读取时使用通用档位', () => {
  const target = effortTarget({ model: 'profile:p@2' }, undefined, [
    profile('openai-compatible', 'gpt-a'),
  ])
  assert.deepEqual(supportedEfforts(models, target), common)
  assert.deepEqual(supportedEfforts([], { custom: false, model: 'gpt-a' }), common)
})

test('换到不支持当前强度的模型时回到默认；CLI 新增的档位按原名显示', () => {
  const choice = { model: 'model:gpt-b', effort: 'ultra' }
  assert.deepEqual(keepSupportedEffort(choice, ['low', 'high']), { ...choice, effort: '' })
  assert.equal(keepSupportedEffort(choice, ['ultra']), choice)
  assert.equal(effortLabel('persistent'), 'persistent')
})
