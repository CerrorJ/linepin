import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { randomBytes, randomUUID } from 'node:crypto'
import { readFile, readdir, realpath, writeFile } from 'node:fs/promises'
import { basename, join } from 'node:path'
import { test } from 'node:test'
import type { Page } from 'playwright'
import { attachmentSchema, type Run } from '@linepin/agent-team-kernel/protocol'
import {
  command,
  prepareControlledFixture,
  readKernelState,
  waitForState,
} from './delivery-fixture'
import { openConversation } from './navigation-helpers'
import { launchWithCli, quit, waitForSnapshot } from './workflow-helpers'

type Cli = 'claude' | 'codex'
const token = () => randomBytes(10).toString('hex')
const fileName = '交接资料 原件.txt'
const imageName = '交接图片 标记.png'
const oldOnlyName = '仅首轮资料.txt'
const fragment = '合成记录用于将早期答复移出直接交接内容。'

/** 长历史由受控回复生成，接手方读取历史和附件使用真实 CLI 与实际窗口。 */
const prepareHistory = (cli: Cli, early: string, fileToken: string, after: string) =>
  prepareControlledFixture(
    async (kernel, projectId) => {
      const roleId = await command(kernel, {
        type: 'role.save',
        expectedVersion: 0,
        name: '交接验证员',
        responsibility: '仅从本轮提示提供的路径读取合成测试材料，输出所需值。',
        cli,
        model: '',
        permission: 'workspace-write',
      })
      const addAttachment = async (name: string, content: string | Buffer) => {
        const result = await kernel.dispatch({
          protocolVersion: 1,
          requestId: randomUUID(),
          method: 'workspace.attachment.add',
          input: { name, data: Buffer.from(content).toString('base64') },
        })
        assert.equal(result.status, 'completed')
        return attachmentSchema.parse(result.result)
      }
      const source = await addAttachment(fileName, fileToken + '\n')
      const image = await addAttachment(imageName, await handoffImage())
      const oldOnly = await addAttachment(oldOnlyName, token())
      const taskId = await command(kernel, {
        type: 'task.create',
        projectId,
        roleId,
        title: '长历史与附件交接',
        goal: '按每轮最新消息核对交接证据。只使用提示指定的历史文件、当前工作树和本轮附件。',
        acceptanceCriteria: '回报请求的证据原值',
        attachmentIds: [source.id, image.id, oldOnly.id],
      })
      await command(kernel, { type: 'run.start', taskId, expectedVersion: 1 })
      await waitForState(kernel, (s) => s.runs[0]?.status === 'succeeded')
      const state = await readKernelState(kernel)
      return { taskId, first: state.runs[0]!, source, image }
    },
    async () => ({
      answer:
        'EARLY=' + early + '\nAFTER=' + after + '\n' + fragment.repeat(1900) + '\nRECENT=visible',
    }),
  )

const switchCli = async (page: Page, cli: Cli, prompt: string, attachments?: string[]) => {
  const form = page.locator('.task-run-composer')
  await form.locator('select[name=cli]').selectOption(cli)
  await form.locator('textarea').fill(prompt)
  if (attachments) {
    await form.getByTestId('attachment-input').setInputFiles(attachments)
    for (const attachment of attachments)
      await form.getByText(basename(attachment), { exact: true }).waitFor()
  }
  await form.getByRole('button', { name: '交接并继续', exact: true }).click()
}

const turn = async (page: Page, first: Run, attempt: number, cli: Cli) => {
  const state = await waitForSnapshot({
    page,
    timeout: 180000,
    predicate: (s) => {
      const item = s.runs[attempt - 1]
      return (
        !!item && (item.processState === 'confirmed_ended' || item.status.startsWith('waiting_'))
      )
    },
  })
  const run = state.runs[attempt - 1]!
  console.info('Run', attempt, run.roleSnapshot.cli, run.status, run.failureCode)
  assert.equal(run.status, 'succeeded', run.failureCode ?? run.status)
  assert.equal(run.processState, 'confirmed_ended')
  assert.equal(run.roleSnapshot.cli, cli)
  assert.equal(run.taskId, first.taskId)
  assert.equal(run.workDirectory, first.workDirectory)
  assert.equal(run.executionBranch, first.executionBranch)
  assert.equal(run.resume?.sessionId, null)
  const answer = state.deliveries.find((d) => d.runId === run.id)?.answer
  assert.ok(answer)
  const attachments = [
    ...(run.attachmentSnapshot ?? []),
    ...(run.supplementSnapshot ?? []).flatMap((s) => s.attachments ?? []),
  ]
  return { answer, attachments }
}

const journal =
  '早期答复里的 EARLY 只可从本轮交接历史文件检索。请使用工具查找 EARLY 的原值，禁止猜测及扫描其他目录。'
const replyValue = (answer: string, key: string) => {
  const match = new RegExp(key + '=([a-f0-9]{20})').exec(answer)
  assert.ok(match, '未回报 ' + key)
  return match[1]
}

test(
  '真实 CLI 读取超出窗口的旧回复，只接收重新选择的附件',
  {
    skip: process.env.WEFTPILOT_REAL_HANDOFF_HISTORY !== '1',
    timeout: 450000,
  },
  async () => {
    const first: Cli = process.env.WEFTPILOT_HANDOFF_FIRST === 'claude' ? 'claude' : 'codex'
    const target = first === 'codex' ? 'claude' : 'codex'
    const early = token()
    const after = token()
    const fileToken = token()
    const disk = token()
    const fixture = await prepareHistory(first, early, fileToken, after)
    const originalFile = join(fixture.directory, fileName)
    const originalImage = join(fixture.directory, imageName)
    const cwd = fixture.first.workDirectory
    await writeFile(originalFile, fileToken + '\n')
    await writeFile(originalImage, await handoffImage())
    await writeFile(join(cwd, 'workspace.txt'), disk + '\n')
    let app = await launchWithCli(fixture.data)
    try {
      let page = await app.firstWindow()
      await openConversation(page, fixture.taskId)
      await switchCli(
        page,
        target,
        journal +
          ' 读取本轮重新选择的文本附件、图片和当前目录里的 workspace.txt。最终回复使用 EARLY=值、FILE=文本附件正文、IMAGE=图片上显示的字符、WORKSPACE=当前目录文件正文。不要把附件内容写入文件。',
        [originalFile, originalImage],
      )
      const second = await turn(page, fixture.first, 2, target)
      assert.equal(replyValue(second.answer, 'EARLY'), early)
      assert.equal(replyValue(second.answer, 'FILE'), fileToken)
      assert.equal(replyValue(second.answer, 'WORKSPACE'), disk)
      assert.match(second.answer, /IMAGE=K7PV4M/)
      assert.equal(second.attachments.length, 2)
      for (const expected of [fixture.source, fixture.image]) {
        const actual = second.attachments.find((item) => item.name === expected.name)
        assert.ok(actual)
        assert.equal(actual.sha256, expected.sha256)
        assert.equal(actual.kind, expected.kind)
        assert.notEqual(actual.id, expected.id)
      }
      await quit(app)
      app = await launchWithCli(fixture.data)
      page = await app.firstWindow()
      await openConversation(page, fixture.taskId)
      await switchCli(
        page,
        first,
        clarifyFirst(first) +
          '问题 ID 为 format，选项 a=简短、b=详细。提交后立即结束本段。收到所有者回答前不要读取文件。收到回答后，查阅本段提供的历史文件，查找最早答复中 AFTER= 后面的原值。若没有本轮附件，回复也须包含 ATTACHMENT=NONE。',
      )
      await answerClarification(page, fixture.first.taskId)
      const third = await turn(page, fixture.first, 3, first)
      assert.equal(replyValue(third.answer, 'AFTER'), after)
      assert.match(third.answer, /ATTACHMENT=NONE/)
      assert.deepEqual(third.attachments, [])
      assert.notEqual(await realpath(cwd), await realpath(fixture.repository))
      assert.equal(
        execFileSync('git', ['branch', '--show-current'], { cwd, encoding: 'utf8' }).trim(),
        fixture.first.executionBranch,
      )
      assert.equal(await readFile(join(cwd, 'workspace.txt'), 'utf8'), disk + '\n')
      assert.equal(
        execFileSync('git', ['status', '--porcelain'], {
          cwd: fixture.repository,
          encoding: 'utf8',
        }),
        '',
      )
      await quit(app)
      assert.ok(
        !(await readdir(join(fixture.data, 'kernel'))).some((name) => name.startsWith('handoff-')),
      )
    } finally {
      await app.close().catch(() => undefined)
      await fixture.cleanup()
    }
  },
)

const answerClarification = async (page: Page, taskId: string) => {
  const waiting = await waitForSnapshot({
    page,
    timeout: 120000,
    predicate: (s) =>
      s.runs.some((r) => r.taskId === taskId && r.attempt === 3 && r.status === 'waiting_input'),
  })
  await page
    .getByRole('textbox', { name: '自己的回答（填写后优先）', exact: true })
    .fill('使用简短格式，现在读取本轮交接历史，按要求回复。')
  await page.getByRole('button', { name: '提交回答并继续', exact: true }).click()
  const request = waiting.humanRequests.find((r) => r.taskId === taskId && r.status === 'pending')!
  await waitForSnapshot({
    page,
    timeout: 15000,
    predicate: (s) => s.humanRequests.some((r) => r.id === request.id && r.status === 'answered'),
  })
}

const handoffImage = () => readFile(new URL('../fixtures/handoff-marker.png', import.meta.url))

const clarifyFirst = (cli: Cli) =>
  cli === 'codex'
    ? '先调用 Agent-Team MCP 的 request_clarification 工具，请在 Linepin 原对话里提出澄清。'
    : '先通过结构化结果提交 outcome.kind=clarification 的 Linepin 澄清请求。'
