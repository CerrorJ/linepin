import { openTaskSite, setDisplayPreferences, openConversation } from './navigation-helpers'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Page } from 'playwright'
import { execFileSync } from 'node:child_process'
import { mkdir, writeFile } from 'node:fs/promises'
import {
  launch,
  launchWithCli,
  quit,
  configure,
  createTask,
  snapshot,
  waitForSnapshot,
  createFixture,
} from './workflow-helpers'
import { prepareChangedDeliveryFixture, prepareDeliveryFixture } from './delivery-fixture'
import { openDeliveryReview, acceptDelivery, requestChanges } from './delivery-helpers'
import { confirmPreflight } from './preflight-helpers'

/** 另开对话是低频操作，收在对话标题栏的“⋯”菜单里。 */
const openFollowUp = async (page: Page) => {
  await page.getByRole('button', { name: /^(当前对话操作|Actions for this conversation)$/ }).click()
  await page
    .getByRole('menuitem', { name: /^(换 CLI 或角色另开对话|New chat with another CLI or role)$/ })
    .click()
}

test(
  '受控历史SQLite夹具+实际窗口：旧Run快照及旧交付只读，当前验收无自动通过',
  { timeout: 60000 },
  async () => {
    const fixture = await prepareDeliveryFixture()
    const application = await launch(fixture.data)
    try {
      const page = await application.firstWindow()
      await openConversation(page, fixture.taskId)
      const before = await snapshot(page)
      const rail = await openTaskSite(page)
      await rail.getByRole('heading', { name: '交付证据', exact: true }).waitFor()
      assert.equal(
        await rail.evaluate((element) => element.scrollWidth <= element.clientWidth),
        true,
      )
      await page.setViewportSize({ width: 700, height: 760 })
      // 交付详情从任务现场打开（对话里已无页签），关闭后焦点回到触发按钮。
      await rail.getByRole('button', { name: '查看交付详情', exact: true }).click()
      const latest = page.getByRole('dialog', { name: '交付与验收', exact: true })
      await latest.waitFor()
      await page.keyboard.press('Escape')
      await latest.waitFor({ state: 'hidden' })
      await page.setViewportSize({ width: 1124, height: 741 })
      // 历次执行收进任务现场，点开即执行快照。
      await rail.locator(`[data-run-id="${fixture.firstId}"] > button`).click()
      const history = page.getByRole('dialog', { name: '执行记录快照', exact: true })
      await history.getByText(fixture.firstId, { exact: true }).waitFor()
      assert.ok((await history.innerText()).includes('固定历史角色 · v1'))
      await history.getByRole('button', { name: '查看交付详情', exact: true }).click()
      const old = page.getByRole('dialog', { name: '交付与验收', exact: true })
      await old.getByText('第一版退回原因必须保留', { exact: true }).waitFor()
      assert.equal(await old.getByRole('button', { name: '验收通过', exact: true }).count(), 0)
      assert.equal(await old.getByRole('button', { name: '要求修改', exact: true }).count(), 0)
      await page.keyboard.press('Escape')
      await old.waitFor({ state: 'hidden' })
      assert.equal(await history.isVisible(), true)
      await page.keyboard.press('Escape')
      await history.waitFor({ state: 'hidden' })
      assert.deepEqual(await snapshot(page), before)
      const card = await openDeliveryReview(page)
      await card.getByRole('button', { name: '验收通过', exact: true }).waitFor()
      const revision = page.getByRole('textbox', { name: '说明要修改什么' })
      await revision.fill('为什么这样做？')
      await revision.press('Enter')
      assert.equal(await revision.inputValue(), '为什么这样做？\n')
      await openFollowUp(page)
      const question = page.getByRole('dialog', { name: '换 CLI 或角色另开对话' })
      assert.match(
        await question.getByLabel('参考上次交付').inputValue(),
        /CONTROLLED_DELIVERY_ONLY/,
      )
      await page.keyboard.press('Escape')
      await question.waitFor({ state: 'detached' })
      assert.deepEqual(await snapshot(page), before)
      await quit(application)
    } finally {
      await application.close().catch(() => undefined)
      await fixture.cleanup()
    }
  },
)

test(
  '受控展示夹具+英文深色窗口：显式核对确切交付后验收，重启保留历史与退回原因',
  { timeout: 60000 },
  async () => {
    const fixture = await prepareDeliveryFixture()
    let application = await launch(fixture.data)
    try {
      let page = await application.firstWindow()
      await setDisplayPreferences(page, { language: 'en', theme: 'dark' })
      await openConversation(page, fixture.taskId)
      await page
        .locator('.task-agent-message')
        .getByText('CONTROLLED_DELIVERY_ONLY · 不代表真实CLI执行。', { exact: true })
        .last()
        .waitFor()
      await acceptDelivery(page)
      let state = await snapshot(page)
      assert.equal(state.tasks.find((task) => task.id === fixture.taskId)?.status, 'done')
      assert.equal(state.acceptances.length, 2)
      assert.equal(
        state.acceptances.find(
          (item) =>
            item.deliveryId === state.deliveries.find((item) => item.runId === fixture.firstId)?.id,
        )?.reason,
        '第一版退回原因必须保留',
      )
      await quit(application)
      application = await launch(fixture.data)
      page = await application.firstWindow()
      await openConversation(page, fixture.taskId)
      state = await snapshot(page)
      assert.equal(state.runs.filter((run) => run.taskId === fixture.taskId).length, 2)
      const restored = page.locator('.task-run-actions').getByRole('region', { name: 'Changes' })
      await restored.getByText('Accepted', { exact: true }).waitFor()
      await openFollowUp(page)
      await page.getByLabel('Previous delivery for reference').waitFor()
      await page.keyboard.press('Escape')
      assert.equal(
        await restored.getByRole('button', { name: 'Accept delivery', exact: true }).count(),
        0,
      )
      assert.equal(await page.locator('html').getAttribute('data-theme'), 'dark')
      await quit(application)
    } finally {
      await application.close().catch(() => undefined)
      await fixture.cleanup()
    }
  },
)

test(
  'Git 交付省略执行方式时，改动卡仍显示执行分支与不自动合并的说明（中英文与明暗主题）',
  { timeout: 60000 },
  async () => {
    const fixture = await prepareChangedDeliveryFixture()
    const application = await launch(fixture.data)
    try {
      assert.equal(fixture.run.workspaceMode, undefined)
      const page = await application.firstWindow()
      await openConversation(page, fixture.taskId)
      await mkdir('.tmp/evidence', { recursive: true })
      for (const [language, theme, notice] of [
        ['zh-CN', 'light', '验收仅记录决定，不会自动合并到项目。'],
        ['en', 'dark', 'does not merge this branch'],
      ] as const) {
        await setDisplayPreferences(page, { language, theme })
        await openDeliveryReview(page)
        const card = page.locator('.change-card')
        await card.getByText('hello.txt', { exact: true }).waitFor()
        const boundary = card.locator('p').filter({ hasText: fixture.run.executionBranch })
        assert.ok((await boundary.innerText()).includes(notice), await boundary.innerText())
        await card.screenshot({ path: `.tmp/evidence/change-card-${language}-${theme}.png` })
      }
      await quit(application)
    } finally {
      await application.close().catch(() => undefined)
      await fixture.cleanup()
    }
  },
)

test(
  '真实Codex交付：退回后新Run保留旧快照，角色新版本不改写验收依据，明确核对后通过',
  { timeout: 240000, skip: process.env.WEFTPILOT_REAL_REVIEW !== '1' },
  async () => {
    const fixture = await createFixture()
    const application = await launchWithCli(fixture.data)
    try {
      const page = await configure(application, fixture.repository)
      await createTask(
        page,
        'Respond exactly WEFTPILOT_REVIEW_REAL_OK. Do not modify files, run commands, use network, commit or push.',
        '真实交付验收',
        '交付包含 WEFTPILOT_REVIEW_REAL_OK\n没有代码差异，不提交、不推送',
      )
      const task = (await snapshot(page)).tasks.find((item) => item.title === '真实交付验收')!
      await confirmPreflight(page)
      await openDeliveryReview(page)
      let state = await snapshot(page)
      const first = state.runs.find((run) => run.taskId === task.id)!
      const firstDelivery = state.deliveries.find((item) => item.runId === first.id)!
      assert.ok(firstDelivery.answer.includes('WEFTPILOT_REVIEW_REAL_OK'))
      assert.equal(firstDelivery.diff, '')
      assert.equal(firstDelivery.headCommit, first.baselineCommit)
      assert.equal(state.acceptances.length, 0)
      await requestChanges(page, '真实退回：保留第一版以核对新执行')
      await confirmPreflight(page)
      state = await waitForSnapshot({
        page,
        timeout: 90000,
        predicate: (state) =>
          state.runs.some(
            (run) =>
              run.taskId === task.id && run.attempt === 2 && run.processState === 'confirmed_ended',
          ),
      })
      const second = state.runs.find((run) => run.taskId === task.id && run.attempt === 2)!
      assert.equal(second.status, 'succeeded')
      const secondDelivery = state.deliveries.find((item) => item.runId === second.id)!
      assert.ok(secondDelivery.answer.includes('WEFTPILOT_REVIEW_REAL_OK'))
      assert.equal(secondDelivery.diff, '')
      assert.equal(secondDelivery.headCommit, second.baselineCommit)
      assert.equal(second.feedbackSnapshot, '真实退回：保留第一版以核对新执行')
      await page.evaluate(
        async (roleId) =>
          window.weftpilot!.workflow.saveRole({
            key: crypto.randomUUID(),
            input: {
              id: roleId,
              expectedVersion: 1,
              name: '执行后新名称',
              responsibility: '新的配置只影响新Run',
              cli: 'codex',
              model: '',
              permission: 'read-only',
            },
          }),
        task.roleId,
      )
      await acceptDelivery(page)
      state = await snapshot(page)
      assert.equal(state.tasks.find((item) => item.id === task.id)?.status, 'done')
      assert.equal(state.runs.find((run) => run.id === first.id)?.roleSnapshot.version, 1)
      assert.equal(state.runs.find((run) => run.id === second.id)?.roleSnapshot.version, 1)
      assert.equal(state.roles.filter((role) => role.id === task.roleId).at(-1)?.version, 2)
      assert.equal(state.acceptances.length, 2)
      await mkdir('.tmp/evidence', { recursive: true })
      await writeFile(
        `.tmp/evidence/task-review-real-assertions-${Date.now()}.json`,
        JSON.stringify(
          {
            taskId: task.id,
            first,
            second,
            deliveries: state.deliveries.filter((item) => item.taskId === task.id),
            acceptances: state.acceptances,
            latestRoleVersion: 2,
            taskStatus: 'done',
          },
          null,
          2,
        ),
        { flag: 'wx' },
      )
      assert.equal(
        execFileSync('git', ['status', '--porcelain=v1'], {
          cwd: fixture.repository,
          encoding: 'utf8',
        }).trim(),
        '',
      )
      await quit(application)
    } finally {
      await application.close().catch(() => undefined)
      await fixture.cleanup()
    }
  },
)

test('另开对话只新建同项目任务，不改写已有验收或运行记录', { timeout: 60000 }, async () => {
  const fixture = await prepareDeliveryFixture()
  const other = await createFixture()
  const application = await launch(fixture.data)
  try {
    const page = await configure(application, other.repository)
    const before = await snapshot(page)
    const original = before.tasks.find((item) => item.id === fixture.taskId)!
    const role = before.roles.find((item) => item.name === '测试开发者')!
    const action = '换 CLI 或角色另开对话'
    for (const index of [0, 1]) {
      await openConversation(page, fixture.taskId)
      if (index === 1) await acceptDelivery(page)
      const baseline = await snapshot(page)
      await openFollowUp(page)
      const dialog = page.getByRole('dialog', { name: action, exact: true })
      await dialog.getByRole('combobox', { name: '角色或团队', exact: true }).selectOption(role.id)
      const title = '交付后续 ' + index
      await dialog.getByLabel('新的问题或要求').fill(title)
      await dialog.getByRole('button', { name: '新建对话并执行' }).click()
      await page.getByRole('heading', { name: title, exact: true }).waitFor()
      const after = await snapshot(page)
      const created = after.tasks.find((item) => item.title === title)!
      assert.equal(created.projectId, original.projectId)
      assert.equal(created.roleId, role.id)
      assert.match(created.goal, /CONTROLLED_DELIVERY_ONLY/)
      assert.equal(after.tasks.length, baseline.tasks.length + 1)
      assert.deepEqual(after.acceptances, baseline.acceptances)
      assert.deepEqual(after.runs, baseline.runs)
      assert.deepEqual(
        after.tasks.find((item) => item.id === original.id),
        baseline.tasks.find((item) => item.id === original.id),
      )
    }
    await quit(application)
  } finally {
    await application.close().catch(() => undefined)
    await fixture.cleanup()
    await other.cleanup()
  }
})
