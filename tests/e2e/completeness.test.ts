import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { test } from 'node:test'
import type { ElectronApplication, Page } from 'playwright'
import { prepareReviewableChange } from './completeness-fixture'
import { prepareAutonomousTeamFixture } from './delivery-fixture'
import { acceptDelivery } from './delivery-helpers'
import {
  openConversation,
  openSettingsPage,
  openTaskSite,
  setDisplayPreferences,
} from './navigation-helpers'
import { launch, quit, snapshot, waitForSnapshot } from './workflow-helpers'

type Fixture = Awaited<ReturnType<typeof prepareReviewableChange>>

const inConversation = async (
  body: (context: {
    page: Page
    application: ElectronApplication
    fixture: Fixture
  }) => Promise<void>,
  prepare: () => Promise<Fixture> = prepareReviewableChange,
) => {
  const fixture = await prepare()
  const application = await launch(fixture.data)
  try {
    const page = await application.firstWindow()
    await openConversation(page, fixture.taskId)
    await mkdir('.tmp/evidence', { recursive: true })
    await body({ page, application, fixture })
    await quit(application)
  } finally {
    await application.close().catch(() => undefined)
    await fixture.cleanup()
  }
}

test('验收后合并到项目当前分支，再清理目录并重命名对话', { timeout: 90000 }, () =>
  inConversation(async ({ page, fixture }) => {
    const target = join(fixture.repository, 'hello.txt')
    const card = page.locator('.change-card')
    await card.waitFor()
    assert.equal(await card.getByRole('button', { name: '合并到项目', exact: true }).count(), 0)
    await acceptDelivery(page)
    await card.getByRole('button', { name: '合并到项目', exact: true }).click()
    const dialog = page.getByRole('dialog', { name: '合并到项目', exact: true })
    await dialog.getByText('main', { exact: true }).waitFor()
    await page.screenshot({ path: '.tmp/evidence/merge-dialog.png' })
    assert.ok(!existsSync(target), '打开对话框不能改动项目')
    await dialog.getByRole('button', { name: '合并', exact: true }).click()
    await card.getByText('已合并到').waitFor()
    assert.equal(await card.getByText('不会自动合并').count(), 0, '合并后不再提示尚未合并')
    assert.equal(await readFile(target, 'utf8'), 'first\nsecond\n')
    await page.screenshot({ path: '.tmp/evidence/merged.png' })

    await page.getByRole('button', { name: '当前对话操作', exact: true }).click()
    await page.getByRole('menuitem', { name: '重命名', exact: true }).click()
    const rename = page.getByRole('dialog', { name: '重命名对话', exact: true })
    await rename.getByRole('textbox').fill('新的对话标题')
    await rename.getByRole('button', { name: '保存', exact: true }).click()
    await page.getByRole('heading', { name: '新的对话标题', exact: true, level: 1 }).waitFor()

    const { workDirectory } = (await snapshot(page)).runs[0]!
    assert.ok(existsSync(workDirectory))
    await openSettingsPage(page, 'backup')
    const storage = page.locator('.storage-panel')
    await storage.getByText('已合并', { exact: false }).first().waitFor()
    await page.screenshot({ path: '.tmp/evidence/storage.png' })
    await storage.getByRole('button', { name: '清理 · 新的对话标题', exact: true }).click()
    await storage.getByText('没有需要清理的目录。', { exact: true }).waitFor()
    assert.ok(!existsSync(workDirectory))
  }),
)

test('团队对话完成后可以整体合并，不需要人工验收', { timeout: 90000 }, () =>
  inConversation(
    async ({ page, fixture }) => {
      const target = join(fixture.repository, 'team.txt')
      const card = page.locator('.change-card').filter({
        has: page.getByRole('button', { name: '合并到项目', exact: true }),
      })
      await card.getByRole('button', { name: '合并到项目', exact: true }).click()
      assert.equal((await snapshot(page)).acceptances.length, 0)
      assert.ok(!existsSync(target))
      const dialog = page.getByRole('dialog', { name: '合并到项目', exact: true })
      await dialog.getByRole('button', { name: '合并', exact: true }).click()
      await page.locator('.change-card').getByText('已合并到').waitFor()
      assert.equal(await readFile(target, 'utf8'), 'CONTROLLED_MEMBER_CHANGE\n')
      await page.screenshot({ path: '.tmp/evidence/team-merged.png' })
    },
    () => prepareAutonomousTeamFixture({ file: 'team.txt' }),
  ),
)

test('合并冲突如实提示，项目文件不变', { timeout: 90000 }, () =>
  inConversation(async ({ page, fixture }) => {
    const target = join(fixture.repository, 'hello.txt')
    const git = (...args: string[]) => execFileSync('git', args, { cwd: fixture.repository })
    await writeFile(target, '所有者的内容\n')
    git('add', '.')
    git('commit', '-m', '同名文件')
    await acceptDelivery(page)
    await page.getByRole('button', { name: '合并到项目', exact: true }).click()
    const dialog = page.getByRole('dialog', { name: '合并到项目', exact: true })
    await dialog.getByRole('alert').filter({ hasText: '有冲突' }).waitFor()
    assert.ok(await dialog.getByRole('button', { name: '合并', exact: true }).isDisabled())
    assert.equal(await readFile(target, 'utf8'), '所有者的内容\n')
    await page.screenshot({ path: '.tmp/evidence/merge-conflict.png' })
    await page.keyboard.press('Escape')
  }),
)

test('行评论随要求修改一并提交；执行日志显示命令原文并隐去密钥', { timeout: 90000 }, () =>
  inConversation(async ({ page, fixture }) => {
    const rail = await openTaskSite(page)
    const activity = rail.locator('.activity')
    await activity.getByText('cat hello.txt', { exact: false }).waitFor()
    assert.ok(!(await activity.innerText()).includes('abc.def-123'))
    await rail.press('Escape')

    const card = page.locator('.change-card')
    await card.locator('tr[data-kind="added"]').nth(1).hover()
    await card.getByRole('button', { name: '评论第 2 行', exact: true }).click()
    await card.getByRole('textbox', { name: '对这一行的意见' }).fill('改成第二行')
    await page.screenshot({ path: '.tmp/evidence/line-comment.png' })
    await card.getByRole('button', { name: '添加意见', exact: true }).click()
    const composer = page.getByRole('form', { name: '下次执行输入' })
    await composer.getByText('会一并提交 1 条行评论', { exact: true }).waitFor()
    await page.getByRole('button', { name: '验收通过', exact: true }).click()
    const guard = page.getByRole('dialog', { name: '还有未提交的行评论' })
    await guard.getByText('返回审查').click()
    await composer.getByText('会一并提交 1 条行评论', { exact: true }).waitFor()
    await composer.getByRole('button', { name: '要求修改并继续', exact: true }).click()
    const state = await waitForSnapshot({
      page,
      timeout: 20000,
      predicate: (value) => value.acceptances.length === 1,
    })
    const [review] = state.acceptances
    assert.equal(review?.decision, 'returned')
    assert.equal(review.taskId, fixture.taskId)
    assert.match(review.reason, /hello\.txt 第 2 行\n {2}> second\n {2}改成第二行/)
  }),
)

test('回复里的网址由系统对话框确认后打开，文件链接不可点', { timeout: 90000 }, () =>
  inConversation(async ({ page, application }) => {
    await application.evaluate(({ dialog, shell }) => {
      const calls: string[] = []
      Object.assign(globalThis, { openedLinks: calls, answer: 1 })
      const [prompts, opener] = [dialog, shell] as unknown as [
        { showMessageBox: unknown },
        { openExternal: unknown },
      ]
      // 直接给成员赋值：编译器不会为它注入主进程里不存在的命名辅助函数。
      prompts.showMessageBox = (_window: unknown, options: { detail: string }) => {
        calls.push(`ask ${options.detail}`)
        return Promise.resolve({ response: (globalThis as unknown as { answer: number }).answer })
      }
      opener.openExternal = (url: string) => {
        calls.push(`open ${url}`)
        return Promise.resolve()
      }
    })
    const calls = () =>
      application.evaluate(() => (globalThis as unknown as { openedLinks: string[] }).openedLinks)
    const link = page.getByRole('link', { name: '说明页', exact: true })
    const url = 'https://example.com/guide'
    const clickUntil = async (count: number) => {
      await link.click()
      for (let attempt = 0; attempt < 50 && (await calls()).length < count; attempt++)
        await page.waitForTimeout(50)
    }
    await clickUntil(1)
    assert.deepEqual(await calls(), [`ask ${url}`], '取消后不能打开')
    await application.evaluate(() => Object.assign(globalThis, { answer: 0 }))
    await clickUntil(3)
    await clickUntil(4)
    assert.deepEqual((await calls()).slice(1), [`ask ${url}`, `open ${url}`, `open ${url}`])
    assert.equal(await page.getByRole('link', { name: '源码', exact: true }).count(), 0)
  }),
)

test('附件可以选择、粘贴和移除；新对话草稿重新载入后仍在', { timeout: 90000 }, () =>
  inConversation(async ({ page }) => {
    await page.getByTestId('attachment-input').setInputFiles({
      name: '截图.png',
      mimeType: 'image/png',
      buffer: Buffer.from('89504e470d0a1a0a00000000', 'hex'),
    })
    const composer = page.getByRole('form', { name: '下次执行输入' })
    await composer.getByText('截图.png', { exact: true }).waitFor()
    await page.screenshot({ path: '.tmp/evidence/attachment.png' })
    await composer.getByRole('button', { name: '移除附件 · 截图.png', exact: true }).click()
    await composer.getByText('截图.png', { exact: true }).waitFor({ state: 'detached' })

    await page.keyboard.press(process.platform === 'darwin' ? 'Meta+n' : 'Control+n')
    const goal = page.locator('textarea[name="goal"]')
    await goal.fill('还没写完的草稿')
    await goal.evaluate((element) => {
      const data = new DataTransfer()
      data.items.add(new File(['内容'], 'notes.txt', { type: 'text/plain' }))
      element.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true }))
    })
    await page.locator('.new-conversation-box').getByText('notes.txt', { exact: true }).waitFor()
    await page.waitForTimeout(500)
    await page.reload()
    await page.locator('.sidebar').waitFor()
    await page.keyboard.press(process.platform === 'darwin' ? 'Meta+n' : 'Control+n')
    await goal.waitFor()
    const project = (await snapshot(page)).projects[0]!
    const workspace = page.locator('.conversation-workspace select')
    if ((await goal.inputValue()) === '') await workspace.selectOption(project.id)
    assert.equal(await goal.inputValue(), '还没写完的草稿')
    await page.locator('.new-conversation-box').getByText('notes.txt', { exact: true }).waitFor()
  }),
)

test('内核意外退出后自动恢复，数据与对话仍可用', { timeout: 90000 }, () =>
  inConversation(async ({ page, application, fixture }) => {
    const kill = () =>
      application.evaluate(({ app }) => {
        const child = app
          .getAppMetrics()
          .find((item) => item.name === 'Linepin Agent-Team' || item.serviceName?.includes('node'))
        if (!child) throw new Error('没有找到内核进程')
        process.kill(child.pid, 'SIGKILL')
      })
    await kill()
    await page.getByText('执行内核意外退出后已重新启动', { exact: false }).waitFor({
      timeout: 30000,
    })
    await page.screenshot({ path: '.tmp/evidence/kernel-recovered.png' })
    const state = await snapshot(page)
    assert.equal(state.tasks.find((task) => task.id === fixture.taskId)?.status, 'in_review')
    await acceptDelivery(page)
    await page.getByRole('button', { name: '知道了', exact: true }).click()
  }),
)

test('设置里可以查看用量、后台选项、更新与反馈入口', { timeout: 90000 }, () =>
  inConversation(async ({ page, application }) => {
    // 放慢保存，核对勾选不等写盘就有反应；随后一次按失败处理，核对恢复为实际值。
    await application.evaluate(({ ipcMain }) => {
      const channel = 'weftpilot:desktop:save'
      const handlers = (
        ipcMain as unknown as {
          _invokeHandlers: Map<string, (event: unknown, raw: unknown) => Promise<unknown>>
        }
      )._invokeHandlers
      const original = handlers.get(channel)
      if (!original) throw new Error('DESKTOP_SAVE_HANDLER_REQUIRED')
      ipcMain.removeHandler(channel)
      ipcMain.handle(channel, async (event, raw: unknown) => {
        await new Promise((resolve) => setTimeout(resolve, 400))
        if ((raw as { keepAwake?: boolean }).keepAwake) throw new Error('CONTROLLED_SAVE_FAILURE')
        return original(event, raw)
      })
    })
    await openSettingsPage(page, 'kernel')
    await page.getByRole('button', { name: '导出诊断报告', exact: true }).waitFor()
    await page.getByRole('button', { name: '检查更新', exact: true }).waitFor()
    await page.screenshot({ path: '.tmp/evidence/about.png', fullPage: true })
    const sections = page.getByRole('navigation', { name: '设置分类' })
    await sections.getByRole('button', { name: '用量', exact: true }).click()
    await page.getByRole('region', { name: '用量', exact: true }).waitFor()
    const limit = page.getByRole('spinbutton', { name: /每月用量提醒/ })
    await limit.fill('3')
    await page.screenshot({ path: '.tmp/evidence/usage-limit.png', scale: 'css' })
    await limit.fill('')
    await page.screenshot({ path: '.tmp/evidence/usage.png' })
    await sections.getByRole('button', { name: '通知与后台', exact: true }).click()
    const awake = page.getByRole('checkbox', { name: '执行期间防止电脑自动睡眠', exact: true })
    assert.equal(await awake.isChecked(), true)
    await awake.uncheck()
    await awake.check()
    await page.getByText('设置没有保存，请重试。', { exact: true }).waitFor()
    assert.equal(await awake.isChecked(), false, '保存失败后显示实际值')
    await sections.getByRole('button', { name: '用量', exact: true }).click()
    await sections.getByRole('button', { name: '通知与后台', exact: true }).click()
    await awake.waitFor()
    assert.equal(await awake.isChecked(), false)
    await page.screenshot({ path: '.tmp/evidence/background.png' })
  }),
)

/** 只改写页面读到的执行状态，用来显示提示；不代表真实 CLI 正在运行。 */
const showAsRunning = (application: ElectronApplication) =>
  application.evaluate(({ ipcMain }) => {
    const handlers = (
      ipcMain as unknown as {
        _invokeHandlers: Map<string, (event: unknown, raw: unknown) => Promise<unknown>>
      }
    )._invokeHandlers
    const original = handlers.get('workflow:snapshot')
    if (!original) throw new Error('SNAPSHOT_HANDLER_REQUIRED')
    ipcMain.removeHandler('workflow:snapshot')
    ipcMain.handle('workflow:snapshot', async (event, raw: unknown) => {
      const state = (await original(event, raw)) as { runs: object[] }
      return { ...state, runs: state.runs.map((run) => ({ ...run, processState: 'active' })) }
    })
  })

test(
  '通知提示不点也只出现一次：切换页面即收起，返回和重新载入后都不再显示',
  { timeout: 90000 },
  () =>
    inConversation(async ({ page, application, fixture }) => {
      await showAsRunning(application)
      const prompt = page.getByRole('button', { name: '开启通知', exact: true })
      await prompt.waitFor()
      await page.getByRole('button', { name: '定时任务', exact: true }).click()
      await prompt.waitFor({ state: 'detached' })
      await openConversation(page, fixture.taskId)
      // 通知状态每 5 秒读取一次，等过一轮再确认没有重新出现。
      await page.waitForTimeout(5500)
      assert.equal(await prompt.count(), 0)
      await page.reload()
      await openConversation(page, fixture.taskId)
      await page.waitForTimeout(5500)
      assert.equal(await prompt.count(), 0)
      const status = (await page.evaluate(() => window.weftpilot?.notifications.status())) as {
        preferences: { enabled: boolean }
      }
      assert.equal(status.preferences.enabled, false, '没有选择时不替用户开启')
    }),
)

test('第一次有执行时询问是否开启通知；英文与暗色下完整显示', { timeout: 90000 }, () =>
  inConversation(async ({ page, application }) => {
    await showAsRunning(application)
    await setDisplayPreferences(page, { language: 'en', theme: 'dark' })
    const enable = page.getByRole('button', { name: 'Turn on notifications', exact: true })
    await enable.waitFor()
    await page.screenshot({ path: '.tmp/evidence/notification-prompt-en-dark.png' })
    await enable.click()
    await enable.waitFor({ state: 'detached' })
    const status = (await page.evaluate(() => window.weftpilot?.notifications.status())) as {
      preferences: { enabled: boolean }
    }
    assert.equal(status.preferences.enabled, true)
    await openSettingsPage(page, 'kernel')
    await page.getByRole('button', { name: 'Export diagnostic report', exact: true }).waitFor()
    await page.waitForTimeout(400)
    await page.screenshot({ path: '.tmp/evidence/about-en-dark.png' })
  }),
)

test('验收后新增文件不能进入合并，即使预览已经打开', { timeout: 45000 }, () =>
  inConversation(async ({ page, fixture }) => {
    await acceptDelivery(page)
    const dir = (await snapshot(page)).runs[0]!.workDirectory
    assert.ok(dir)
    await page.getByRole('button', { name: '合并到项目', exact: true }).click()
    const dialog = page.getByRole('dialog', { name: '合并到项目' })
    await dialog.getByText(/将合入的全部改动/).waitFor()
    await writeFile(join(dir, 'late.txt'), 'after review')
    await dialog.getByRole('button', { name: '合并', exact: true }).click()
    await dialog.getByText(/交付后执行目录或分支已改变/).waitFor()
    for (const file of ['hello.txt', 'late.txt'])
      assert.ok(!existsSync(join(fixture.repository, file)))
    assert.equal(
      (await snapshot(page)).tasks.find((t) => t.id === fixture.taskId)?.integration,
      undefined,
    )
  }),
)
