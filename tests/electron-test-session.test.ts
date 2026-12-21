import assert from 'node:assert/strict'
import { test } from 'node:test'
import { deferred } from './helpers/deferred'
import type { ElectronApplication } from 'playwright'
import { prepareElectronTest } from './e2e/electron-test-session'

const session = () => {
  const order: string[] = []
  const bridge = deferred<void>()
  const page = {
    waitForFunction: () => {
      order.push('waiting')
      return bridge.promise
    },
    evaluate: async () => {
      order.push('preferences')
    },
  }
  const app = {
    firstWindow: async () => page,
    evaluate: async () => {
      order.push('inspector')
    },
    process: () => ({ exitCode: null, signalCode: null }),
    close: async () => {
      order.push('closed')
    },
  } as unknown as ElectronApplication
  return { app, order, bridge }
}

test('Windows 在首窗 preload 可用前不触发主进程 evaluate，退出监听只装一次', async () => {
  const { app, order, bridge } = session()
  const started = prepareElectronTest(app, 'win32', {})
  await Promise.resolve()
  assert.deepEqual(order, ['waiting'])
  bridge.resolve()
  assert.equal(await started, app)
  assert.deepEqual(order, ['waiting', 'inspector', 'preferences'])
})

test('桌面启动失败保留原始错误并关闭进程，不跳过或重跑业务', async (t) => {
  const { app, order, bridge } = session()
  t.mock.method(console, 'error', () => {})
  const started = prepareElectronTest(app, 'win32', {})
  bridge.reject(new Error('no desktop bridge'))
  await assert.rejects(started, /no desktop bridge/)
  assert.deepEqual(order, ['waiting', 'closed'])
})

test('Windows 的调试端口错误仍然阻断测试', async (t) => {
  const { app, order, bridge } = session()
  t.mock.method(console, 'error', () => {})
  app.evaluate = async () => {
    throw new Error('Execution context was destroyed')
  }
  bridge.resolve()
  await assert.rejects(prepareElectronTest(app, 'win32', {}), /Execution context was destroyed/)
  assert.deepEqual(order, ['waiting', 'closed'])
})
