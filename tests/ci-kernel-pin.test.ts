import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'

const verify = (pin: unknown) =>
  execFileSync(
    process.execPath,
    [
      '--input-type=module',
      '-e',
      "import {validateKernelPin} from './build/kernel-pin.mjs'; validateKernelPin(JSON.parse(process.argv[1]))",
      JSON.stringify(pin),
    ],
    { stdio: 'pipe' },
  )

const lock = JSON.parse(readFileSync('config/kernel-lock.json', 'utf8'))

test('公开内核锁只允许指定 HTTPS 仓库、完整提交和 SHA-256', () => {
  verify(lock)
  for (const invalid of [
    { repository: 'https://example.org/other.git' },
    { sourceCommit: 'main' },
    { sourceCommit: lock.sourceCommit.slice(0, 7) },
    { sha256: '' },
  ])
    assert.throws(() => verify({ ...lock, ...invalid }), /内核/)
})

test('桌面 CI 和独立通知探针均通过公开仓库装配，不向内核传入凭据', () => {
  for (const file of ['desktop-ci', 'macos-notification-probe']) {
    const workflow = readFileSync('.github/workflows/' + file + '.yml', 'utf8')
    assert.match(workflow, /run: pnpm kernel:assemble/)
    assert.doesNotMatch(workflow, /secrets\.|token:|repository: CerrorJ\/Agent-Team/)
  }
})
