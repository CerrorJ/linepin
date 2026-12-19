import assert from 'node:assert/strict'
import { test } from 'node:test'
import { installerConfiguration, installerEnvironment } from '../build/installer-config.mjs'
import { verifyPackagedKernel } from '../build/verify-packaged-kernel.mjs'
import { hashBytes } from '../build/release-inputs.mjs'
import { mkdtemp, mkdir, writeFile, rm, realpath } from 'node:fs/promises'
import { join, dirname, basename } from 'node:path'
import { tmpdir } from 'node:os'

test('安装包、系统应用标识和验证环境使用独立的 Linepin 身份', () => {
  const paths = { output: 'output', appDirectory: 'app', icons: 'icons' }
  const app = installerConfiguration(paths)
  const validation = installerConfiguration({ ...paths, validation: true })
  assert.equal(app.productName, 'Linepin')
  assert.equal(app.appId, 'io.linepin.desktop')
  assert.equal(validation.productName, 'LinepinValidation')
  assert.equal(validation.appId, 'io.linepin.desktop.validation')
})

test('本地安装构建不继承签名/发布/模型/飞书秘密，明确禁用签名发现', () => {
  const environment = installerEnvironment({
    PATH: 'synthetic-path',
    SystemRoot: 'synthetic-system',
    TEMP: 'synthetic-temp',
    CSC_LINK: 'synthetic-signing-secret',
    APPLE_API_KEY: 'synthetic-apple-secret',
    GH_TOKEN: 'synthetic-publishing-secret',
    OPENAI_API_KEY: 'synthetic-model-secret',
    FEISHU_APP_SECRET: 'synthetic-feishu-secret',
    NODE_OPTIONS: '--inspect',
  })
  assert.deepEqual(environment, {
    PATH: 'synthetic-path',
    SystemRoot: 'synthetic-system',
    TEMP: 'synthetic-temp',
    CSC_IDENTITY_AUTO_DISCOVERY: 'false',
  })
})

test('装配后遗漏d.ts、摘要改变或多余文件均拒绝，不能以打包前核对冒充实际包通过', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'weftpilot-packaged-kernel-'))
  const content = 'synthetic locked declaration'
  const kernel = { files: { 'types/protocol.d.ts': hashBytes(Buffer.from(content)) } }
  try {
    await mkdir(join(directory, 'kernel/types'), { recursive: true })
    await writeFile(join(directory, 'kernel-lock.json'), JSON.stringify(kernel))
    await assert.rejects(verifyPackagedKernel(directory, kernel), /遗漏/)
    await writeFile(join(directory, 'kernel/types/protocol.d.ts'), 'corrupt')
    await assert.rejects(verifyPackagedKernel(directory, kernel), /摘要不一致/)
    await writeFile(join(directory, 'kernel/types/protocol.d.ts'), content)
    await verifyPackagedKernel(directory, kernel)
    await writeFile(join(directory, 'kernel/extra.txt'), 'unexpected')
    await assert.rejects(verifyPackagedKernel(directory, kernel), /非锁定/)
  } finally {
    await rm(directory, { recursive: true, force: true })
  }
})

test('隔离验收安装器使用独立身份；本地包关闭签名公证发布并保留用户数据', () => {
  const production = installerConfiguration({ output: 'out', appDirectory: 'app', icons: 'icons' })
  const validation = installerConfiguration({
    output: 'out',
    appDirectory: 'app',
    icons: 'icons',
    validation: true,
  })
  assert.notEqual(validation.appId, production.appId)
  assert.notEqual(validation.productName, production.productName)
  assert.equal(production.publish, null)
  assert.equal(production.win.signExecutable, false)
  assert.equal(production.mac.identity, null)
  assert.equal(production.mac.notarize, false)
  assert.equal(production.nsis.deleteAppDataOnUninstall, false)
  assert.equal(production.nsis.runAfterFinish, false)
  assert.equal(production.nsis.allowElevation, false)
  assert.equal(production.nsis.perMachine, false)
})

test('开发宿主锁只可显式放行且必须与外锁一致，不放宽实际安装器文件白名单', async () => {
  const directory = await realpath(await mkdtemp(join(tmpdir(), 'weftpilot-host-lock-')))
  const kernel = { files: { 'entry.js': hashBytes(Buffer.from('fixed kernel')) } }
  try {
    await mkdir(join(directory, 'kernel'))
    await writeFile(join(directory, 'kernel-lock.json'), JSON.stringify(kernel))
    await writeFile(join(directory, 'kernel/entry.js'), 'fixed kernel')
    await writeFile(join(directory, 'kernel/artifact-lock.json'), JSON.stringify(kernel))
    await assert.rejects(verifyPackagedKernel(directory, kernel), /非锁定/)
    await verifyPackagedKernel(directory, kernel, { hostLock: true })
    await writeFile(join(directory, 'kernel/artifact-lock.json'), '{}')
    await assert.rejects(verifyPackagedKernel(directory, kernel, { hostLock: true }), /宿主内核锁/)
    await writeFile(join(directory, 'kernel/artifact-lock.json'), JSON.stringify(kernel))
    await writeFile(join(directory, 'kernel/extra.js'), 'unlocked')
    await assert.rejects(verifyPackagedKernel(directory, kernel, { hostLock: true }), /非锁定/)
  } finally {
    assert.equal(dirname(directory), await realpath(tmpdir()))
    assert.ok(basename(directory).startsWith('weftpilot-host-lock-'))
    await rm(directory, { recursive: true, force: true })
  }
})
