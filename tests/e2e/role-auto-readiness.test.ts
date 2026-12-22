import assert from 'node:assert/strict'
import { mkdir, unlink, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { test } from 'node:test'
import type { Page } from 'playwright'
import {
  configure,
  createFixture,
  launch,
  openProjectComposer,
  quit,
  snapshot,
  waitForSnapshot,
} from './workflow-helpers'
import { goRoleStep, openRoleEditor, roleDialog, saveRoleEditor } from './role-helpers'
import { holdRoleReceipt, releaseRoleReceipt, waitRoleReceipt } from './role-feishu-receipts'
import { finishTrial, stubRoleTrials, trialStub, waitTrialStub } from './role-trial-stub'
import { setDisplayPreferences } from './navigation-helpers'

const setAutoTrial = (page: Page) =>
  page.evaluate(() => localStorage.setItem('linepin.role-auto-trial', 'on'))

/** 跨过两次快照轮询，确认没有多余提交。 */
const settlePolls = () => new Promise((resolve) => setTimeout(resolve, 3500))

const saveNextVersion = async (page: Page, roleId: string, name: string) => {
  await openRoleEditor(page, roleId)
  await goRoleStep(page, 0)
  await roleDialog(page).getByLabel('角色名称', { exact: true }).fill(name)
  await saveRoleEditor(page)
}

test(
  '自动试运行：版本重叠、回执前离开编辑器、窗口重载后，每个确切版本恰好一次',
  { timeout: 90000 },
  async () => {
    const fixture = await createFixture()
    const application = await launch(fixture.data)
    try {
      const page = await configure(application, fixture.repository)
      const role = (await snapshot(page)).roles[0]!
      await stubRoleTrials(application)
      await setAutoTrial(page)
      await saveNextVersion(page, role.id, '第二版')
      await waitTrialStub(application, (stub) => stub.trials.length === 1)

      // v2 仍在试运行；v3 的保存已提交但回执迟到，此时离开编辑器和成员页。
      await openRoleEditor(page, role.id)
      await roleDialog(page).getByLabel('角色名称', { exact: true }).fill('第三版')
      await goRoleStep(page, 5)
      await holdRoleReceipt(application, role.id)
      await roleDialog(page).getByRole('button', { name: '保存新版本', exact: true }).click()
      await waitRoleReceipt(application)
      await page.keyboard.press('Escape')
      await roleDialog(page).waitFor({ state: 'detached' })
      await page.locator('.sidebar-projects-link').click()
      await releaseRoleReceipt(application)
      await waitForSnapshot({
        page,
        timeout: 10000,
        predicate: (state) => state.roles.some((item) => item.version === 3),
      })
      await settlePolls()
      assert.deepEqual(
        (await trialStub(application)).trials.map((item) => item.version),
        [2],
      )

      // 重载窗口只保留登记；旧版本结束后仍自动推进新版本。
      await page.reload()
      await page.locator('.sidebar-projects-link').waitFor()
      await finishTrial(application, 'succeeded')
      await waitTrialStub(application, (stub) => stub.trials.length === 2)
      await finishTrial(application, 'succeeded')
      await waitTrialStub(application, (stub) => stub.enabled.length === 1)
      await settlePolls()
      const final = await trialStub(application)
      assert.deepEqual(
        final.trials.map((item) => item.version),
        [2, 3],
      )
      assert.deepEqual(final.enabled, [{ roleId: role.id, version: 3 }])
      assert.equal(
        await page.evaluate(() => localStorage.getItem('linepin.role-auto-trial.pending')),
        '[]',
      )
      await quit(application)
    } finally {
      await releaseRoleReceipt(application).catch(() => undefined)
      await application.close().catch(() => undefined)
      await fixture.cleanup()
    }
  },
)

const copy = {
  'zh-CN': {
    send: '发送',
    recheck: '重新检查',
    trial: '试运行并启用',
    again: '重新试运行',
    running: '正在试运行',
  },
  en: {
    send: 'Send',
    recheck: 'Check again',
    trial: 'Run trial and enable',
    again: 'Run the trial again',
    running: 'trial',
  },
} as const

const supplement = async (page: Page, text: string, version: number) => {
  const composer = page.getByRole('form', { name: /^(下次执行输入|Next run input)$/ })
  await composer.getByRole('textbox').fill(text)
  await composer.getByRole('textbox').press('Enter')
  await waitForSnapshot({
    page,
    timeout: 10000,
    predicate: (state) => state.tasks.some((item) => item.version === version),
  })
}

for (const [language, theme] of [
  ['zh-CN', 'light'],
  ['en', 'dark'],
] as const)
  test(
    `内联启动 ${language}/${theme}：重新检查采用最新任务版本，试运行后自动复查并按该次结果确认`,
    { timeout: 90000 },
    async () => {
      const labels = copy[language]
      const fixture = await createFixture()
      const application = await launch(fixture.data)
      try {
        const page = await configure(application, fixture.repository)
        await stubRoleTrials(application)
        await setDisplayPreferences(page, { language, theme })
        const dirty = join(fixture.repository, 'user-change.txt')
        await writeFile(dirty, 'preserve')
        const form = await openProjectComposer(page)
        await form.getByRole('textbox').first().fill('核对重新检查使用的版本')
        await form.getByRole('button', { name: labels.send }).click()
        const blocked = page.locator('.inline-launch-blocked')
        await blocked.getByRole('alert').filter({ hasText: 'GIT_DIRTY' }).waitFor()
        await capture(page, `inline-launch-blocked-${language}-${theme}`)
        await supplement(page, '阻塞期间的补充', 2)
        await unlink(dirty)
        await blocked.getByRole('button', { name: labels.recheck, exact: true }).click()
        const start = blocked.getByRole('button', { name: labels.trial, exact: true })
        await start.waitFor()
        await capture(page, `inline-launch-role-${language}-${theme}`)

        await start.click()
        await waitTrialStub(application, (stub) => stub.trials.length === 1)
        await finishTrial(application, 'failed')
        await blocked.getByRole('button', { name: labels.again, exact: true }).click()
        await waitTrialStub(application, (stub) => stub.trials.length === 2)
        await blocked.getByRole('status').filter({ hasText: labels.running }).waitFor()
        await supplement(page, '试运行期间的补充', 3)
        await finishTrial(application, 'succeeded')

        const final = await waitTrialStub(application, (stub) => stub.starts.length === 1)
        const taskId = (await snapshot(page)).tasks[0]!.id
        assert.deepEqual(
          final.preflights,
          [1, 2, 3].map((expectedVersion) => ({ operation: 'start', id: taskId, expectedVersion })),
        )
        const [confirmed] = final.starts as { expectedVersion: number }[]
        assert.equal(confirmed!.expectedVersion, 3)
        assert.equal(final.enabled.length, 1)
        await quit(application)
      } finally {
        await application.close().catch(() => undefined)
        await fixture.cleanup()
      }
    },
  )

const capture = async (page: Page, name: string) => {
  await mkdir('.tmp/evidence', { recursive: true })
  await page.screenshot({ path: `.tmp/evidence/${name}.png` })
}
