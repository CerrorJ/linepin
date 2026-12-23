import assert from 'node:assert/strict'
import { mkdir, rename } from 'node:fs/promises'
import { test } from 'node:test'
import type { ElectronApplication, Page } from 'playwright'
import { openConversation, openSettingsPage, setDisplayPreferences } from './navigation-helpers'
import { createCrashedWorkspace, createFeishuBackup } from './owner-confirmation-fixture'
import { placeholderCli } from './placeholder-cli'
import {
  createFixture,
  launch,
  launchWithCli,
  quit,
  snapshot,
  waitForSnapshot,
} from './workflow-helpers'

const capture = async (page: Page, name: string) => {
  await mkdir('.tmp/evidence', { recursive: true })
  await page.screenshot({ path: `.tmp/evidence/${name}.png` })
}

/** 只拦下最后一步启动，防止测试调用真实 CLI；预检、对账与目录确认都由真实内核处理。 */
const interceptRetry = (application: ElectronApplication) =>
  application.evaluate(({ ipcMain }) => {
    const scope = globalThis as typeof globalThis & { __retries?: unknown[] }
    const retries: unknown[] = (scope.__retries = [])
    ipcMain.removeHandler('workflow:retryRun')
    ipcMain.handle('workflow:retryRun', (_event, raw: { input: unknown }) => {
      retries.push(raw.input)
      return { id: crypto.randomUUID() }
    })
  })

const reportDegraded = (application: ElectronApplication) =>
  application.evaluate(({ ipcMain }) => {
    ipcMain.removeHandler('workflow:health')
    ipcMain.handle('workflow:health', () => ({ state: 'degraded', code: 'SCHEDULER_DEGRADED' }))
  })

test(
  '崩溃遗留的执行：进程仍在时拒绝确认，结束后可对账；文件夹被替换须确认后才能重新执行',
  { timeout: 90000 },
  async () => {
    const fixture = await createFixture()
    const crashed = await createCrashedWorkspace(fixture.directory, fixture.data)
    // 重试由 interceptRetry 拦下，占位 CLI 无法真正执行；预检须照常通过才能走到这一步。
    const env = await placeholderCli(fixture.directory)
    const application = await launchWithCli(fixture.data, env)
    try {
      const page = await application.firstWindow()
      page.setDefaultTimeout(15000)
      await interceptRetry(application)
      await openConversation(page, crashed.taskId)
      const reconcile = page.getByRole('region', { name: '确认执行已结束', exact: true })
      await reconcile.getByText(crashed.repository, { exact: true }).waitFor()
      await capture(page, 'owner-reconcile-zh-light')
      const confirm = reconcile.getByRole('button', { name: '确认已结束', exact: true })
      await confirm.click()
      assert.equal((await snapshot(page)).runs.at(-1)?.processState, 'uncertain')
      await reconcile.getByRole('checkbox').check()
      await confirm.click()
      await page
        .getByRole('alert')
        .getByText(/RUN_PROCESS_ALIVE/)
        .waitFor({ timeout: 30000 })
      await capture(page, 'owner-reconcile-alive-zh-light')
      await crashed.stopChild()
      await confirm.click()
      const settled = await waitForSnapshot({
        page,
        timeout: 30000,
        predicate: (state) =>
          state.runs.some((run) => run.id === crashed.runId && run.status === 'interrupted'),
      })
      assert.equal(settled.runs.filter((run) => run.taskId === crashed.taskId).length, 1)
      await page
        .locator('.task-run-failure')
        .getByText(/上次执行被中断，没有完成。/)
        .first()
        .waitFor()

      await rename(crashed.repository, `${crashed.repository} moved`)
      await mkdir(crashed.repository)
      await setDisplayPreferences(page, { language: 'en', theme: 'dark' })
      await page.getByRole('button', { name: 'Run again', exact: true }).click()
      const directory = page.getByRole('region', { name: 'Confirm project folder', exact: true })
      await directory.getByRole('heading', { name: 'The project folder was replaced' }).waitFor()
      await capture(page, 'owner-directory-en-dark')
      const retries = () =>
        application.evaluate(
          () => (globalThis as typeof globalThis & { __retries: unknown[] }).__retries,
        )
      assert.deepEqual(await retries(), [])
      await directory.getByRole('button', { name: 'Use this folder', exact: true }).click()
      await directory.waitFor({ state: 'detached' })
      const deadline = Date.now() + 15000
      while (!(await retries()).length && Date.now() < deadline) await page.waitForTimeout(100)
      // 再留一段时间，确认没有重复启动。
      await page.waitForTimeout(500)
      const [retry, ...others] = (await retries()) as { runId: string }[]
      assert.equal(retry?.runId, crashed.runId)
      assert.deepEqual(others, [])

      await reportDegraded(application)
      await page.getByRole('alert').filter({ hasText: 'new runs are paused' }).waitFor()
      // 横幅不能把输入框挤出窗口。
      const overflow = await page.evaluate(
        "document.querySelector('.selected-task-workspace').getBoundingClientRect().bottom - innerHeight",
      )
      assert.ok(Number(overflow) <= 1, `对话区超出窗口 ${overflow}px`)
      await capture(page, 'owner-degraded-en-dark')
      await quit(application)
    } finally {
      await crashed.stopChild()
      await application.close().catch(() => undefined)
      await fixture.cleanup()
    }
  },
)

test(
  '恢复带飞书关联的备份：预览说明影响，恢复后保持断开，逐项确认后提示消失',
  { timeout: 90000 },
  async () => {
    const fixture = await createFixture()
    const backup = await createFeishuBackup(fixture.directory)
    const application = await launch(fixture.data)
    try {
      const page = await application.firstWindow()
      page.setDefaultTimeout(15000)
      await application.evaluate(({ dialog }, path) => {
        dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [path] })
      }, backup)
      await openSettingsPage(page, 'backup')
      await page.getByRole('button', { name: '从备份恢复', exact: true }).click()
      await page.getByRole('heading', { name: '备份里有飞书关联', exact: true }).waitFor()
      await capture(page, 'owner-restore-preview-zh-light')
      await page.locator('.backup-consent input').check()
      await page.getByRole('button', { name: '恢复到新工作台', exact: true }).click()
      await waitForSnapshot({
        page,
        timeout: 30000,
        restoring: true,
        predicate: (state) => state.projects.length === 1,
      })
      const notice = page.locator('.workspace-notice')
      await notice.getByText(/飞书关联尚未确认/).waitFor()
      const refused = await page.evaluate(() =>
        window.weftpilot!.workflow.connectFeishu().then(
          () => '',
          (error: unknown) => String(error),
        ),
      )
      assert.match(refused, /FEISHU_RESTORE_UNCONFIRMED/)
      await openSettingsPage(page, 'backup')
      const pending = page.getByRole('region', { name: '确认恢复的飞书关联', exact: true })
      const resume = pending.getByRole('button', { name: '继续同步所选关联', exact: true })
      assert.equal(await resume.isDisabled(), true)
      await capture(page, 'owner-feishu-restore-zh-light')
      await pending.getByRole('checkbox').check()
      await resume.click()
      await pending.waitFor({ state: 'detached' })
      await notice.waitFor({ state: 'detached' })
      await quit(application)
    } finally {
      await application.close().catch(() => undefined)
      await fixture.cleanup()
    }
  },
)
