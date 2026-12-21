import assert from 'node:assert/strict'
import { test } from 'node:test'
import { deferred } from './helpers/deferred'
import { randomUUID } from 'node:crypto'
import { mkdtemp, readdir, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { systemEncryption } from '../apps/desktop/main/credentials'
import { ModelVault } from '../apps/desktop/main/model-vault'
import { FeishuVault } from '../apps/desktop/main/feishu-vault'
import { secretEncryption } from './helpers/secret-encryption'

const backend = () => {
  const gate = deferred<Buffer>()
  const crypto = secretEncryption()
  const calls: string[] = []
  const storage = {
    encryptStringAsync: (text: string) => {
      calls.push(text)
      return gate.promise
    },
    isEncryptionAvailable: () => {
      calls.push('sync')
      return true
    },
    encryptString: crypto.encrypt,
    decryptString: crypto.decrypt,
  }
  return { gate, calls, storage }
}

test('macOS 首次并发读写与诊断在同一异步初始化完成后才检查同步加密', async (t) => {
  const { gate, calls, storage } = backend()
  const encryption = systemEncryption(() => storage, 'darwin')
  const directory = await mkdtemp(join(tmpdir(), 'linepin-init-'))
  t.after(() => rm(directory, { recursive: true, force: true }))
  const models = new ModelVault(directory, encryption)
  const bots = new FeishuVault(directory, encryption)
  const model = {
    reference: 'model-' + randomUUID(),
    provider: 'openai-compatible' as const,
    baseUrl: 'https://provider.invalid/v1',
  }
  const bot = { reference: 'feishu-' + randomUUID(), appId: 'cli_0123456789abcdef' }
  assert.deepEqual(calls, [])
  const pending = Promise.all([
    models.save(model, 'synthetic-model'),
    bots.save(bot, 'synthetic-bot'),
    encryption.available(),
  ])
  assert.deepEqual(calls, ['Linepin readiness'])
  assert.deepEqual(await readdir(directory), [])
  gate.resolve(Buffer.alloc(0))
  assert.equal((await pending)[2], true)
  assert.deepEqual(calls.slice(1), ['sync', 'sync', 'sync'])
  assert.equal(await models.read(model), 'synthetic-model')
  assert.equal(await bots.read(bot), 'synthetic-bot')
  assert.equal(calls.filter((x) => x !== 'sync').length, 1)
})

test('初始化超时不提前调用同步接口或并发重启，原探针完成后可以再检查', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const { gate, calls, storage } = backend()
  const encryption = systemEncryption(() => storage, 'darwin')
  const pending = encryption.available()
  t.mock.timers.tick(8000)
  assert.equal(await pending, false)
  assert.deepEqual(calls, ['Linepin readiness'])
  gate.resolve(Buffer.alloc(0))
  assert.equal(await encryption.available(), true)
  assert.deepEqual(calls, ['Linepin readiness', 'sync'])
})

test('异步初始化失败或同步接口不可用时拒绝写入，不保留凭据文件', async (t) => {
  const directory = await mkdtemp(join(tmpdir(), 'linepin-storage-denied-'))
  t.after(() => rm(directory, { recursive: true, force: true }))
  const { gate, calls, storage } = backend()
  const encryption = systemEncryption(() => storage, 'darwin')
  const vault = new FeishuVault(directory, encryption)
  const binding = { reference: 'feishu-' + randomUUID(), appId: 'cli_0123456789abcdef' }
  const save = vault.save(binding, 'synthetic-bot')
  gate.reject(new Error('synthetic-denied'))
  await assert.rejects(save, /CREDENTIAL_STORAGE_UNAVAILABLE/)
  assert.deepEqual(calls, ['Linepin readiness'])
  storage.encryptStringAsync = async () => Buffer.alloc(0)
  storage.isEncryptionAvailable = () => false
  await assert.rejects(vault.save(binding, 'synthetic-bot'), /CREDENTIAL_STORAGE_UNAVAILABLE/)
  assert.deepEqual(await readdir(directory), [])
})

test('Windows 沿用系统加密检查，无需 macOS 的异步探针', async () => {
  const { storage, calls } = backend()
  assert.equal(await systemEncryption(() => storage, 'win32').available(), true)
  assert.deepEqual(calls, ['sync'])
})
