import assert from 'node:assert/strict'
import { test } from 'node:test'
import { mkdtempSync, rmSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { randomUUID } from 'node:crypto'
import { DataLocation } from '../apps/desktop/main/data-location'
import { KernelController } from '../apps/desktop/main/kernel-controller'
import { hostPort, sourceCommit } from './helpers/kernel-host-port'
test('数据位置只允许default/UUID，替换保留有效指针，非法配置不静默回默认库', () => {
  const directory = mkdtempSync(join(tmpdir(), 'weftpilot-location-'))
  try {
    const location = new DataLocation(directory)
    assert.equal(location.slot(), 'default')
    const slot = randomUUID()
    location.activate(slot)
    assert.equal(location.slot(), slot)
    assert.equal(location.directory(), join(directory, 'workspaces', slot))
    location.activate('default')
    assert.equal(location.slot(), 'default')
    assert.throws(() => location.directory('../elsewhere'))
    writeFileSync(join(directory, 'active-kernel.json'), '{broken')
    assert.throws(() => location.slot(), /DATA_LOCATION_INVALID/)
    assert.equal(readFileSync(join(directory, 'active-kernel.json'), 'utf8'), '{broken')
  } finally {
    rmSync(directory, { recursive: true, force: true })
  }
})

test('恢复期间完全退出先等待切换结束，再停止实际生效的新内核，不弹出阻塞恢复的退出对话框', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'weftpilot-restore-quit-'))
  const sequence: string[] = []
  let release: () => void = () => undefined
  const gate = new Promise<void>((resolve) => {
    release = resolve
  })
  let count = 0
  const controller = new KernelController({
    userData: directory,
    sourceCommit,
    createHost: (_directory, silent) => {
      const name = count++ === 0 ? 'old' : 'candidate'
      return hostPort({
        name,
        sequence,
        silent,
        ...(name === 'candidate' ? { handshakeGate: gate } : {}),
      })
    },
  })
  try {
    const restoring = controller.restore('selected-backup', 'c'.repeat(64))
    await new Promise<void>((resolve) => setImmediate(resolve))
    const stopping = controller.stop()
    assert.equal(sequence.includes('candidate:stop'), false)
    release()
    await Promise.all([restoring, stopping])
    assert.ok(sequence.indexOf('candidate:stop') > sequence.indexOf('candidate:kernel.handshake'))
    assert.equal(controller.status().operation?.phase, 'activated')
  } finally {
    release()
    await controller.stop().catch(() => undefined)
    rmSync(directory, { recursive: true, force: true })
  }
})

type Fault =
  | 'none'
  | 'lost-response'
  | 'handshake'
  | 'not-silent'
  | 'pointer'
  | 'record'
  | 'stop'
  | 'stop-once'
  | 'reject'
  | 'abort'
  | 'activate'

interface Expected {
  /** 切换后的位置是否为候选目录。 */
  switched: boolean
  phase: 'activated' | 'rolled_back' | 'uncertain'
  error?: RegExp
  /** 依次启动过的内核及其启动方式。 */
  hosts: string[]
}

const expectations: Record<Fault, Expected> = {
  none: { switched: true, phase: 'activated', hosts: ['1', '2:silent'] },
  'lost-response': { switched: true, phase: 'activated', hosts: ['1', '2:silent'] },
  handshake: {
    switched: false,
    phase: 'rolled_back',
    error: /BACKUP_ACTIVATION_FAILED/,
    hosts: ['1', '2:silent', '3'],
  },
  'not-silent': {
    switched: false,
    phase: 'rolled_back',
    error: /BACKUP_ACTIVATION_FAILED/,
    hosts: ['1', '2:silent', '3'],
  },
  pointer: {
    switched: false,
    phase: 'rolled_back',
    error: /BACKUP_ACTIVATION_FAILED/,
    hosts: ['1', '2:silent', '3'],
  },
  record: { switched: false, phase: 'rolled_back', error: /synthetic record/, hosts: ['1'] },
  stop: {
    switched: false,
    phase: 'uncertain',
    error: /BACKUP_ACTIVATION_UNCERTAIN/,
    hosts: ['1'],
  },
  'stop-once': {
    switched: false,
    phase: 'rolled_back',
    error: /BACKUP_ACTIVATION_FAILED/,
    hosts: ['1', '2'],
  },
  reject: { switched: false, phase: 'rolled_back', error: /BACKUP_PREVIEW_STALE/, hosts: ['1'] },
  abort: {
    switched: false,
    phase: 'uncertain',
    error: /BACKUP_ACTIVATION_UNCERTAIN/,
    hosts: ['1'],
  },
  activate: { switched: true, phase: 'activated', hosts: ['1', '2:silent', '3'] },
}

/** 每个故障只作用于指定的那一次启动；其余内核按正常协议应答。 */
const hostFault = (fault: Fault, id: string): Partial<Parameters<typeof hostPort>[0]> => {
  const faults: Partial<Record<string, Partial<Parameters<typeof hostPort>[0]>>> = {
    'handshake:2': { wrongCommit: true },
    'stop:1': { stopFailures: 2 },
    'stop-once:1': { stopFailures: 1 },
    'reject:1': { reject: { 'workspace.restore': 'BACKUP_PREVIEW_STALE' } },
    'abort:1': {
      reject: {
        'workspace.restore': 'BACKUP_PREVIEW_STALE',
        'workspace.restore.abort': 'INTERNAL_ERROR',
      },
    },
    'lost-response:1': {
      reject: { 'workspace.restore': 'INTERNAL_ERROR' },
      preparedDespiteError: true,
    },
    'activate:2': { reject: { 'kernel.activate': 'INTERNAL_ERROR' } },
  }
  return faults[`${fault}:${id}`] ?? {}
}

for (const [name, expected] of Object.entries(expectations))
  test(`恢复进程边界补偿：${name}`, async () => {
    const fault = name as Fault
    const directory = mkdtempSync(join(tmpdir(), 'weftpilot-restore-controller-'))
    mkdirSync(join(directory, 'kernel'))
    const location = new DataLocation(directory)
    const sequence: string[] = []
    const hosts: string[] = []
    const controller = new KernelController({
      userData: directory,
      sourceCommit,
      location: {
        slot: () => location.slot(),
        directory: (slot) => location.directory(slot),
        operation: () => location.operation(),
        record: (value) => {
          if (fault === 'record' && value.phase === 'prepared') throw new Error('synthetic record')
          location.record(value)
        },
        activate: (slot) => {
          sequence.push('pointer:activate')
          if (fault === 'pointer') throw new Error('synthetic pointer write failed')
          location.activate(slot)
        },
      },
      createHost: (_directory, silent) => {
        const id = String(hosts.length + 1)
        hosts.push(silent ? `${id}:silent` : id)
        return hostPort({
          name: id,
          sequence,
          silent: silent && fault !== 'not-silent',
          ...hostFault(fault, id),
        })
      },
    })
    try {
      const restoring = controller.restore('selected-backup', 'c'.repeat(64))
      if (expected.error) await assert.rejects(restoring, expected.error)
      else assert.deepEqual(await restoring, { restored: true })
      assert.equal(location.slot() !== 'default', expected.switched)
      assert.equal(controller.status().operation?.phase, expected.phase)
      assert.deepEqual(hosts, expected.hosts)
      if (fault === 'none') {
        assert.ok(sequence.indexOf('1:stop') < sequence.indexOf('2:kernel.handshake'))
        assert.ok(sequence.indexOf('2:kernel.handshake') < sequence.indexOf('pointer:activate'))
        // 位置生效之前候选不得开始派发或连接飞书。
        assert.ok(sequence.indexOf('pointer:activate') < sequence.indexOf('2:kernel.activate'))
      }
      // 未切换且没有停掉旧内核时必须解除冻结，否则原工作台会一直拒绝写入。
      if (fault === 'record' || fault === 'reject')
        assert.ok(sequence.includes('1:workspace.restore.abort'))
      if (expected.hosts.length === 3) assert.ok(sequence.includes('2:stop'))
    } finally {
      await controller.stop().catch(() => undefined)
      rmSync(directory, { recursive: true, force: true })
    }
  })
