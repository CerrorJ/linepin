import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { test } from 'node:test'
import { parseCommandResult } from '../packages/kernel-client/command-result'
import { parseProjectFolder } from '../packages/kernel-client/project-selection'

test('创建选择只接受确切UUID回执，结果损坏不能猜测成功或对象ID', () => {
  const id = randomUUID()
  assert.deepEqual(parseCommandResult({ id }), { id })
  for (const value of [undefined, null, true, { id: 'not-an-id' }, { id, extra: true }]) {
    assert.throws(() => parseCommandResult(value), /^Error: COMMAND_RESULT_UNCERTAIN$/)
  }
})

test('项目选择只接受明确取消或完整仓库预览，不能当成创建成功', () => {
  const selection = {
    ticket: randomUUID(),
    directory: '/path/to/repo',
    name: 'repo',
    defaultBranch: 'main',
    currentBranch: null,
  }
  assert.equal(parseProjectFolder(null), null)
  assert.deepEqual(parseProjectFolder(selection), selection)
  for (const raw of [{}, { id: selection.ticket }, { ...selection, currentBranch: 1 }]) {
    assert.throws(() => parseProjectFolder(raw), /COMMAND_RESULT_UNCERTAIN/)
  }
  assert.throws(() => parseCommandResult(selection), /COMMAND_RESULT_UNCERTAIN/)
})
