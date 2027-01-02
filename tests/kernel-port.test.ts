import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import { test } from 'node:test'
import type { KernelRequest } from '@linepin/agent-team-kernel/protocol'
import { KernelClient } from '../packages/kernel-client/client'
import { KernelPort } from '../apps/desktop/main/kernel-port'

/** 只模拟消息通道；真实的工具进程退出由窗口用例覆盖。 */
const fixture = () => {
  const sent: unknown[] = []
  const process = Object.assign(new EventEmitter(), {
    postMessage: (message: unknown) => {
      sent.push(message)
    },
  })
  const port = new KernelPort(process)
  const client = new KernelClient(port)
  const reply = (body: object) => {
    const { requestId } = sent.at(-1) as KernelRequest
    process.emit('message', {
      kind: 'response',
      response: { protocolVersion: 1, requestId, ...body },
    })
  }
  return { sent, port, client, reply }
}

test('内核确认停止后不再向正在退出的进程发送任何消息', async () => {
  const { sent, port, client, reply } = fixture()
  const stopping = client.shutdown()
  reply({ status: 'completed', result: { state: 'stopped' } })
  await stopping
  assert.equal(port.closed, true)
  assert.equal((sent.at(-1) as { kind?: string }).kind, 'shutdown-ack')
  const count = sent.length

  // 通知轮询和页面查询走 client，凭据回复直接走 port。
  await assert.rejects(client.request('workspace.snapshot'), /连接已中断/)
  assert.throws(() => port.send({ kind: 'host.credential.result' }), /连接已中断/)
  assert.equal(sent.length, count)
})

test('停机被拒绝时内核仍在运行，继续可以收发', async () => {
  const { port, client, reply } = fixture()
  const stopping = client.shutdown()
  reply({
    status: 'rejected',
    error: { code: 'STATE_UNCERTAIN', message: 'synthetic', retryable: false },
  })
  await assert.rejects(stopping, /STATE_UNCERTAIN/)
  assert.equal(port.closed, false)
  const health = client.request('kernel.health')
  reply({ status: 'completed', result: 'ok' })
  assert.equal(await health, 'ok')
})
