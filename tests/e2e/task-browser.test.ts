import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createFixture, launch, configure, createTask, snapshot, quit } from './workflow-helpers'
import { navigate } from './navigation-helpers'

test(
  '真实任务筛选与回执选择：外部新增不抢详情，筛选关闭不抢焦点，筛选中创建打开确切对象',
  { timeout: 60000 },
  async () => {
    const fixture = await createFixture()
    const application = await launch(fixture.data)
    try {
      const page = await configure(application, fixture.repository)
      await createTask(page, '不启动CLI，只检查列表选择。', '正在查看的任务')
      const original = await snapshot(page)
      const task = original.tasks[0]!
      // 经过正式白名单IPC创建另一条真实任务，模拟其他渠道入站，不伪造快照或执行成功。
      await page.evaluate(
        async (task) =>
          window.weftpilot!.workflow.createTask({
            key: crypto.randomUUID(),
            input: {
              projectId: task.projectId,
              roleId: task.roleId!,
              title: '另一渠道新增',
              goal: '不启动CLI',
              acceptanceCriteria: '保持当前详情',
            },
          }),
        task,
      )
      await page.locator('.sidebar-project button').filter({ hasText: '另一渠道新增' }).waitFor()
      assert.equal(await page.locator('.task-detail-head h1').first().innerText(), '正在查看的任务')
      await page.getByRole('button', { name: '关闭详情', exact: true }).click()
      const running = page.getByRole('button', { name: '执行中', exact: true })
      await running.click()
      await page.locator('.task-drawer').waitFor({ state: 'detached' })
      assert.equal(await running.evaluate((element) => element === document.activeElement), true)
      assert.equal(await page.locator('.task-table tbody tr').count(), 0)
      await page.getByRole('button', { name: '待处理', exact: true }).click()
      await page.getByText('没有待处理的任务', { exact: true }).waitFor()
      assert.equal(await page.getByRole('heading', { name: '人工请求', exact: true }).count(), 0)
      assert.equal(await page.locator('.task-table tbody tr').count(), 0)
      await page.getByRole('button', { name: '已完成', exact: true }).click()
      assert.equal(await page.locator('.task-table tbody tr').count(), 0)
      await page.getByRole('searchbox', { name: '搜索任务', exact: true }).fill('不存在')
      const quick = page.locator('.sidebar-project-create')
      await quick.click()
      const draft = page.getByRole('region', { name: '新建对话', exact: true })
      await draft.getByLabel('任务目标', { exact: true }).fill('继续保留草稿')
      assert.equal(await quick.isDisabled(), true)
      assert.equal(await draft.getByLabel('任务目标', { exact: true }).inputValue(), '继续保留草稿')
      await draft.getByRole('button', { name: '取消', exact: true }).click()
      assert.equal(
        await page.getByRole('searchbox', { name: '搜索任务', exact: true }).inputValue(),
        '不存在',
      )

      await createTask(page, '创建回执决定选择，不推断快照最后一条。', '筛选后创建')
      await page.getByRole('heading', { name: '筛选后创建', exact: true }).waitFor()
      await page.getByRole('button', { name: '关闭详情', exact: true }).click()
      assert.equal(
        await page
          .getByRole('region', { name: '任务列表', exact: true })
          .getByRole('button', { name: '全部任务', exact: true })
          .getAttribute('aria-pressed'),
        'true',
      )
      assert.equal(
        await page.getByRole('searchbox', { name: '搜索任务', exact: true }).inputValue(),
        '',
      )
      assert.equal(await page.locator('.task-table tbody tr').count(), 3)
      assert.equal((await snapshot(page)).runs.length, 0)
      await navigate(page, '项目管理')
      await quit(application)
    } finally {
      await application.close().catch(() => undefined)
      await fixture.cleanup()
    }
  },
)
