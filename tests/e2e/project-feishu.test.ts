import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { test } from 'node:test'
import { join } from 'node:path'
import { readFile } from 'node:fs/promises'
import { createKernel } from '@linepin/agent-team-kernel/kernel'
import {
  workspaceSnapshotSchema,
  projectFeishuStatusSchema,
} from '@linepin/agent-team-kernel/protocol'
import { prepareDeliveryFixture } from './delivery-fixture'
import { openConversation, openProjectSettings, setDisplayPreferences } from './navigation-helpers'
import { launch, quit } from './workflow-helpers'

// 通过真实内核写入关联，网络边界使用测试传输。重启后的桌面没有测试凭据，不能对外发送。
const seed = async (data: string) => {
  const lock = JSON.parse(await readFile('config/kernel-lock.json', 'utf8')) as {
    sourceCommit: string
  }
  const kernel = createKernel({
    dataDirectory: join(data, 'kernel'),
    sourceCommit: lock.sourceCommit,
    feishuCredentials: async () => 'synthetic',
    feishuTransport: () => ({
      state: () => 'connected',
      start: async () => {},
      close: () => {},
      send: async () => {
        throw new Error('unexpected send')
      },
      update: async () => {},
      topics: {
        verify: async (chatId) => ({ chatId, name: '受控话题群' }),
        create: async () => 'oc_test',
        publish: async () => {
          throw new Error('unexpected send')
        },
      },
    }),
  })
  const request = async (method: string, fields: Record<string, unknown> = {}) => {
    const response = await kernel.dispatch({
      method,
      protocolVersion: 1,
      requestId: randomUUID(),
      ...fields,
    })
    if (response.status === 'rejected') throw new Error(response.error.code)
    return response.result
  }
  try {
    await request('workspace.command', {
      key: randomUUID(),
      command: {
        type: 'role.save',
        expectedVersion: 0,
        name: '项目机器人',
        responsibility: '受控飞书渠道',
        cli: 'codex',
        model: '',
        permission: 'read-only',
        feishu: {
          appId: 'cli_aaaaaaaaaaaaaaaa',
          enabled: true,
          ownerOpenId: 'ou_owner',
          chatId: 'oc_pair',
          tenantKey: 'test',
          credentialRef: 'feishu-' + randomUUID(),
        },
      },
    })
    const state = workspaceSnapshotSchema.parse(await request('workspace.snapshot'))
    const projectId = state.projects[0]!.id
    const role = state.roles.find((item) => item.feishuBinding)!
    const input = {
      action: 'create',
      roleId: role.id,
      bindingId: role.feishuBinding!.id,
      projectId,
      version: 0,
    }
    const status = projectFeishuStatusSchema.parse(await request('feishu.project', { input }))
    assert.deepEqual(status.topics, [])
    return projectId
  } finally {
    await kernel.shutdown()
  }
}

test('项目后关联默认排除旧对话，断线仍可勾选历史，解除后保留本地对话', async (t) => {
  const fixture = await prepareDeliveryFixture()
  t.after(fixture.cleanup)
  const projectId = await seed(fixture.data)
  const app = await launch(fixture.data)
  try {
    const page = await app.firstWindow()
    page.setDefaultTimeout(7000)
    await page.locator('.sidebar-project-open').first().waitFor()
    await openConversation(page, fixture.taskId)
    await page.getByRole('button', { name: '同步到飞书' }).click()
    await page.getByRole('button', { name: '确认同步' }).waitFor()
    await page.keyboard.press('Escape')
    const dialog = await openProjectSettings(page)
    await dialog.locator('.project-feishu > summary').click()
    await dialog.locator('.topic-history summary').click()
    const boxes = dialog.locator('.topic-list input')
    assert.equal(await boxes.count(), 1)
    assert.equal(await boxes.first().isChecked(), false)
    await boxes.first().check()
    await page.screenshot({ path: '.tmp/evidence/project-feishu-zh.png', scale: 'css' })
    await dialog.getByRole('button', { name: /同步所选对话/ }).click()
    await dialog.getByText('没有可同步的历史对话').waitFor()
    await dialog.getByText(/已有话题 · 0.*等待创建 · 1/).waitFor()
    const status = await page.evaluate(
      (id) => window.weftpilot!.workflow.projectFeishu({ action: 'status', projectId: id }),
      projectId,
    )
    assert.equal(status.topics[0]?.taskId, fixture.taskId)
    assert.equal(status.topics[0]?.messageId, null)
    await page.keyboard.press('Escape')
    await setDisplayPreferences(page, { theme: 'dark', language: 'en' })
    await page.setViewportSize({ width: 700, height: 760 })
    const settings = await openProjectSettings(page)
    await settings.locator('.project-feishu > summary').click()
    await settings.getByRole('button', { name: 'Unlink', exact: true }).click()
    await settings.getByRole('button', { name: 'Confirm unlink' }).click()
    await settings.getByText('Project bot', { exact: false }).first().waitFor()
    assert.equal(await settings.getByRole('button', { name: 'Verify and link' }).isEnabled(), false)
    await settings.getByPlaceholder('oc_…').fill('oc_demo')
    await page.screenshot({ path: '.tmp/evidence/project-feishu-en.png', scale: 'css' })
    assert.equal(await settings.getByRole('button', { name: 'Verify and link' }).isEnabled(), true)
    await page.keyboard.press('Escape')
    await page.locator(`[data-sidebar-task-id="${fixture.taskId}"]`).first().waitFor()
    assert.equal(await page.getByRole('button', { name: 'Sync to Feishu' }).count(), 0)
  } finally {
    await quit(app)
  }
})

test('未授权时项目保持本地工作，飞书为折叠的可选项，拒绝渲染层伪造目标', async (t) => {
  const fixture = await prepareDeliveryFixture()
  t.after(fixture.cleanup)
  const app = await launch(fixture.data)
  try {
    const page = await app.firstWindow()
    page.setDefaultTimeout(7000)
    await page.locator('.sidebar-project-open').first().waitFor()
    await openConversation(page, fixture.taskId)
    assert.equal(await page.getByRole('button', { name: '同步到飞书' }).count(), 0)
    const dialog = await openProjectSettings(page)
    const panel = dialog.locator('.project-feishu')
    assert.equal(await panel.getAttribute('open'), null)
    await panel.locator('summary').click()
    await panel.getByText(/请先在「成员」/).waitFor()
    const state = fixture.state
    const projectId = state.projects[0]!.id
    const read = () =>
      page.evaluate(
        (id) => window.weftpilot!.workflow.projectFeishu({ action: 'status', projectId: id }),
        projectId,
      )
    assert.equal((await read()).group, null)
    await assert.rejects(
      page.evaluate(
        (id) =>
          window.weftpilot!.workflow.projectFeishu({
            action: 'status' as const,
            projectId: id,
            ...{ url: 'https://example.invalid' },
          }),
        projectId,
      ),
      /INPUT_INVALID/,
    )
    await assert.rejects(
      page.evaluate(
        (id) => window.weftpilot!.workflow.openProjectTopic({ projectId: id, taskId: id }),
        projectId,
      ),
      /FEISHU_NOT_CONFIGURED/,
    )
    assert.deepEqual((await read()).topics, [])
  } finally {
    await quit(app)
  }
})
