import { confirmPreflight } from './preflight-helpers'
import { openTeamEditor, waitTeamCard } from './team-helpers'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { randomUUID } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { mkdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { openRoleEditor, goRoleStep, saveRoleEditor } from './role-helpers'
import {
  createFixture,
  launchWithCli,
  configure,
  snapshot,
  waitForSnapshot,
  quit,
  openProjectComposer,
  conversationText,
} from './workflow-helpers'

test(
  '真实双 CLI 团队：负责人自主派活，成员共用工作目录交回结果，内部验收后完成并可重启恢复',
  { timeout: 480000, skip: process.env.WEFTPILOT_REAL_TEAM !== '1' },
  async () => {
    const fixture = await createFixture()
    // 本用例验证逐字节复制，合成仓库固定 LF，避免本机全局 Git 配置改变输入。
    execFileSync('git', ['config', 'core.autocrlf', 'false'], { cwd: fixture.repository })
    let application = await launchWithCli(fixture.data)
    try {
      let page = await configure(application, fixture.repository)
      await openRoleEditor(page)
      await page.getByRole('textbox', { name: '角色名称', exact: true }).fill('Claude 文件开发者')
      await page
        .getByRole('textbox', { name: '职责', exact: true })
        .fill('仅操作本次隔离目录，按提示读写文件，不使用网络、不提交或推送，完成后结束。')
      await goRoleStep(page, 1)
      await page.getByRole('combobox', { name: '默认 CLI', exact: true }).selectOption('claude')
      await page
        .getByRole('combobox', { name: '允许角色做什么', exact: true })
        .selectOption('workspace-write')
      await saveRoleEditor(page)
      await openTeamEditor(page)
      await page.getByRole('textbox', { name: '团队名称', exact: true }).fill('双 CLI 文件团队')
      await page.getByRole('checkbox', { name: '测试开发者', exact: true }).check()
      await page.getByRole('checkbox', { name: 'Claude 文件开发者', exact: true }).check()
      await page
        .getByRole('dialog', { name: '创建团队', exact: true })
        .getByRole('button', { name: '创建团队', exact: true })
        .click()
      await waitTeamCard(page, '双 CLI 文件团队', 1)
      const composer = await openProjectComposer(page)
      await composer
        .getByRole('combobox', { name: '角色或团队', exact: true })
        .selectOption('team:' + (await snapshot(page)).teams[0]!.id)
      const tag = randomUUID()
      await composer
        .getByLabel('任务目标', { exact: true })
        .fill(
          conversationText(
            '跨 CLI 文件交接',
            `产出 a.txt 和 b.txt：a.txt 内容恰好为 ${tag} 加一个换行，b.txt 与 a.txt 逐字节相同。不使用网络、不提交。`,
          ),
        )
      await composer.getByText('分工说明（可选）', { exact: true }).click()
      await composer
        .getByRole('textbox', { name: '分工说明（可选）', exact: true })
        .fill(
          '你自己先写好 a.txt，再派给 Claude 文件开发者，由其读取 a.txt 并写出 b.txt。成员交回后核对两个文件再汇总，不要再派其他任务。',
        )
      await composer.getByRole('button', { name: '发送', exact: true }).click()
      await confirmPreflight(page)
      const finished = await waitForSnapshot({
        page,
        timeout: 420000,
        predicate: (state) => {
          const task = state.tasks.find((item) => item.purpose === 'team_parent')
          const lead = state.runs.find((item) => item.taskId === task?.id)
          return Boolean(lead?.endedAt)
        },
      })
      const parent = finished.tasks.find((task) => task.purpose === 'team_parent')!
      const lead = finished.runs.find((run) => run.taskId === parent.id)!
      assert.equal(lead.status, 'succeeded', lead.failureCode ?? '')
      // 团队在内部验收，结束即完成，不等用户逐步点通过。
      assert.equal(parent.status, 'done')
      const members = finished.tasks.filter((task) => task.parentTaskId === parent.id)
      assert.ok(members.length >= 1)
      const memberRun = finished.runs.find((run) => run.taskId === members[0]!.id)!
      assert.equal(memberRun.roleSnapshot.cli, 'claude')
      assert.equal(lead.roleSnapshot.cli, 'codex')
      const expected = Buffer.from(`${tag}\n`)
      assert.deepEqual(await readFile(join(lead.workDirectory, 'a.txt')), expected)
      assert.deepEqual(await readFile(join(lead.workDirectory, 'b.txt')), expected)
      const card = page.getByRole('region', { name: '团队协作', exact: true })
      await card.locator('.team-step').first().waitFor()
      await mkdir('.tmp/evidence', { recursive: true })
      await page.screenshot({ path: '.tmp/evidence/team-autonomy-real.png' })
      await quit(application)
      application = await launchWithCli(fixture.data)
      page = await application.firstWindow()
      const restored = await snapshot(page)
      assert.equal(restored.tasks.find((task) => task.id === parent.id)?.status, 'done')
      assert.ok(restored.runs.every((run) => run.processState === 'confirmed_ended'))
      await quit(application)
    } finally {
      await application.close().catch(() => undefined)
      await fixture.cleanup()
    }
  },
)
