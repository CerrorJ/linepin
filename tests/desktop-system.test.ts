import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { containedFile, editorLink } from '../apps/desktop/main/changed-file-path'
import { DesktopPreferenceStore } from '../apps/desktop/main/desktop-preferences'
import { KeepAwake } from '../apps/desktop/main/keep-awake'
import { KernelRecovery } from '../apps/desktop/main/kernel-recovery'
import { isNewer, UpdateCheck } from '../apps/desktop/main/update-check'
import { linkInputSchema } from '../packages/system-bridge/desktop-contract'

const temporary = () => mkdtempSync(join(tmpdir(), 'linepin-system-'))

test('打开改动文件：只接受执行目录内的真实文件，外部链接和目录都拒绝', () => {
  const root = temporary()
  try {
    const work = join(root, 'work')
    mkdirSync(join(work, 'src'), { recursive: true })
    writeFileSync(join(work, 'src/a b.ts'), '')
    writeFileSync(join(root, 'secret.txt'), '')
    symlinkSync(join(root, 'secret.txt'), join(work, 'link.txt'))
    const file = containedFile(work, 'src/a b.ts')
    assert.ok(file)
    assert.ok(file.endsWith('a b.ts'))
    assert.match(editorLink('vscode', file, 7), /^vscode:\/\/file\/.*a%20b\.ts:7$/)
    for (const path of ['../secret.txt', 'link.txt', 'src', 'missing.ts', join(root, 'secret.txt')])
      assert.equal(containedFile(work, path), undefined, path)
  } finally {
    rmSync(root, { recursive: true })
  }
})

test('内核恢复：短时间内第四次退出后停止自动重启，用户重试后重新计数', async () => {
  let starts = 0
  const recovery = new KernelRecovery(
    () => {
      starts++
      return Promise.resolve()
    },
    () => Promise.resolve(),
  )
  for (const time of [0, 1000, 2000]) await recovery.crashed(time)
  assert.deepEqual(recovery.status(), { state: 'running', restarts: 3 })
  await recovery.crashed(3000)
  assert.deepEqual(recovery.status(), { state: 'failed', restarts: 3 })
  await recovery.retry()
  assert.deepEqual(recovery.status(), { state: 'running', restarts: 4 })
  assert.equal(starts, 4)
})

test('内核恢复：间隔较长的退出不累计；重启失败时如实停下', async () => {
  const hour = 60 * 60_000
  const steady = new KernelRecovery(
    () => Promise.resolve(),
    () => Promise.resolve(),
  )
  for (let index = 0; index < 6; index++) await steady.crashed(index * hour)
  assert.equal(steady.status().state, 'running')
  const broken = new KernelRecovery(
    () => Promise.reject(new Error('打不开')),
    () => Promise.resolve(),
  )
  await broken.crashed()
  assert.deepEqual(broken.status(), { state: 'failed', restarts: 0 })
})

test('防止睡眠：仅在有执行时持有一次，结束或关闭选项后释放', () => {
  const calls: string[] = []
  let enabled = true
  const awake = new KeepAwake(
    { start: () => calls.push('start'), stop: () => calls.push('stop') },
    () => enabled,
  )
  const active = [{ processState: 'active' as const }]
  awake.observe([])
  awake.observe(active)
  awake.observe(active)
  awake.observe(undefined)
  assert.deepEqual(calls, ['start'])
  awake.observe([])
  awake.observe(active)
  enabled = false
  awake.observe(active)
  assert.deepEqual(calls, ['start', 'stop', 'start', 'stop'])
})

test('更新检查：按数字比较版本，没有发布或网络失败时不误报', async () => {
  assert.ok(isNewer('v0.10.0', '0.9.9'))
  assert.ok(!isNewer('0.2.0', '0.2.0'))
  assert.ok(!isNewer('0.1.9', '0.2.0'))
  const check = (response: () => Promise<Response>) =>
    new UpdateCheck({ version: '0.2.0', enabled: () => true, fetch: response })
  const release = (tag: string) => () =>
    Promise.resolve(Response.json({ tag_name: tag, draft: false, prerelease: false }))
  const newer = check(release('v0.3.0'))
  assert.deepEqual(await newer.check(), { state: 'available', version: '0.3.0' })
  assert.match(newer.releaseUrl(), /\/releases\/tag\/v0\.3\.0$/)
  assert.deepEqual(await check(release('v0.2.0')).check(), { state: 'latest' })
  assert.deepEqual(await check(release('v9/../evil')).check(), { state: 'failed' })
  const missing = check(() => Promise.resolve(new Response('', { status: 404 })))
  assert.deepEqual(await missing.check(), { state: 'unpublished' })
  assert.deepEqual(await check(() => Promise.reject(new Error('断网'))).check(), {
    state: 'failed',
  })
})

test('系统偏好：缺失或损坏时用默认值，保存后保留其他选项', () => {
  const root = temporary()
  try {
    const store = new DesktopPreferenceStore(root)
    assert.deepEqual(store.read(), { keepAwake: true, checkUpdates: true })
    store.save({ keepAwake: false })
    assert.deepEqual(store.read(), { keepAwake: false, checkUpdates: true })
    writeFileSync(join(root, 'desktop-preferences.json'), '{')
    assert.deepEqual(store.read(), { keepAwake: true, checkUpdates: true })
  } finally {
    rmSync(root, { recursive: true })
  }
})

test('外部链接只接受网址，不接受文件、脚本或应用协议', () => {
  const valid = (url: string) => linkInputSchema.safeParse({ url, language: 'en' }).success
  assert.ok(valid('https://example.com/a?b=1'))
  for (const url of ['file:///etc/passwd', 'javascript:alert(1)', 'vscode://file/a', 'a.ts', ''])
    assert.ok(!valid(url), url)
})
