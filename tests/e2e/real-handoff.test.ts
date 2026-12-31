import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { readFile, writeFile, realpath } from 'node:fs/promises'
import { join } from 'node:path'
import { test } from 'node:test'
import type { Page } from 'playwright'
import type { Run } from '@linepin/agent-team-kernel/protocol'
import { openConversation } from './navigation-helpers'
import {
  configure,
  createFixture,
  launchWithCli,
  openProjectComposer,
  quit,
  waitForSnapshot,
} from './workflow-helpers'

type Cli = 'codex' | 'claude'
const token = () => randomBytes(8).toString('hex')
const waitForTurn = async (page: Page, attempt: number, cli: Cli) => {
  const state = await waitForSnapshot({
    page,
    timeout: 300000,
    predicate: (s) => {
      const run = s.runs[attempt - 1]
      return !!run && (run.processState === 'confirmed_ended' || run.status.startsWith('waiting_'))
    },
  })
  const run = state.runs[attempt - 1]!
  const delivery = state.deliveries.find((d) => d.runId === run.id)
  console.info('Run', attempt, run.roleSnapshot.cli, run.status, run.failureCode)
  assert.equal(run.roleSnapshot.cli, cli)
  assert.equal(state.runs.length, attempt)
  assert.equal(run.processState, 'confirmed_ended')
  return { run, delivery }
}

const finish = async (page: Page, attempt: number, cli: Cli) => {
  const { run, delivery } = await waitForTurn(page, attempt, cli)
  assert.equal(run.status, 'succeeded', run.failureCode ?? run.status)
  assert.ok(delivery)
  return { run, answer: delivery.answer }
}

const handoff = async (page: Page, cli: Cli, text: string) => {
  const form = page.locator('.task-run-composer')
  await form.locator('select[name=cli]').selectOption(cli)
  await form.locator('textarea').fill(text)
  await form.getByRole('button', { name: '交接并继续' }).click()
}
const scope = '仅在当前工作目录操作，不联网，不提交，不推送，不写其他文件。'

const replyKey = (answer: string, label: string) => {
  const value = new RegExp(label + '=([0-9a-f]{12})', 'i').exec(answer)?.[1]
  assert.ok(value, '未返回约定的 ' + label)
  return value
}

const read = (cwd: string, file: string) => readFile(join(cwd, file), 'utf8')

// 用独立于模型回复的 Git 状态核对工作目录。随机文件在首轮退出后才创建，不可能来自首轮提示。
const assertWorkspace = async (first: Run, current: Run) => {
  assert.equal(current.taskId, first.taskId)
  assert.equal(current.workDirectory, first.workDirectory)
  assert.equal(current.executionBranch, first.executionBranch)
  assert.ok(current.executionBranch)
  const cwd = current.workDirectory
  const git = (...args: string[]) => execFileSync('git', args, { cwd, encoding: 'utf8' }).trim()
  assert.equal(await realpath(git('rev-parse', '--show-toplevel')), await realpath(cwd))
  assert.equal(git('branch', '--show-current'), first.executionBranch)
  assert.equal(git('rev-parse', 'HEAD'), first.baselineCommit)
  assert.equal(await read(cwd, 'a.txt'), 'alpha\n')
}

const assertOriginalClean = (cwd: string) => {
  assert.equal(execFileSync('git', ['status', '--porcelain'], { cwd, encoding: 'utf8' }), '')
}

test(
  '真实 CLI 在同一对话往返，重启后保留回复、补充、分支与未提交文件',
  { skip: process.env.WEFTPILOT_REAL_HANDOFF !== '1', timeout: 1000000 },
  async () => {
    const fixture = await createFixture()
    const first: Cli = process.env.WEFTPILOT_HANDOFF_FIRST === 'claude' ? 'claude' : 'codex'
    const second = first === 'codex' ? 'claude' : 'codex'
    const original = token()
    const disk = token()
    const extra = token()
    let app = await launchWithCli(fixture.data)
    try {
      let page = await configure(app, fixture.repository)
      const form = await openProjectComposer(page)
      await form.locator('select[name=cli]').selectOption(first)
      await form
        .getByLabel('任务目标', { exact: true })
        .fill(
          `交接测试。全程记住初始口令 ${original}，不要写入口令。第一轮仅创建 a.txt，内容为 alpha 加换行。自行想一个随机的12位小写十六进制串，仅在最终回复写 FIRST=该串（用实际值，不要写文件）。${scope}`,
        )
      await form.getByRole('button', { name: '发送', exact: true }).click()
      const a = await finish(page, 1, first)
      const firstKey = replyKey(a.answer, 'FIRST')
      const cwd = a.run.workDirectory
      await assertWorkspace(a.run, a.run)
      await writeFile(join(cwd, 'local.txt'), disk + '\n', { flag: 'wx' })
      await handoff(
        page,
        second,
        `现在只执行第二轮。补充口令是 ${extra}，不写入口令。保留已有文件，把 a.txt 和 local.txt 的内容依次原样拼接到 b.txt。只在最终回复逐字复述第一轮的 FIRST 和初始口令，再自行想一个新的12位小写十六进制串，回复 SECOND=新串（用实际值，不写文件）。${scope}`,
      )
      const b = await finish(page, 2, second)
      await assertWorkspace(a.run, b.run)
      assert.equal(await read(cwd, 'b.txt'), 'alpha\n' + disk + '\n')
      assert.ok(
        b.answer.includes(firstKey) && b.answer.includes(original),
        '第二轮没有准确复述首轮回复或目标',
      )
      const secondKey = replyKey(b.answer, 'SECOND')
      await quit(app)
      app = await launchWithCli(fixture.data)
      page = await app.firstWindow()
      await openConversation(page, a.run.taskId)
      await handoff(
        page,
        first,
        `现在只做第三轮，保留所有已有文件，在当前目录将 b.txt 原样复制为 c.txt。最终回复请原样复述第一、二轮回复中的 FIRST 与 SECOND 值、初始口令和补充口令。${scope}`,
      )
      const c = await finish(page, 3, first)
      await assertWorkspace(a.run, c.run)
      for (const item of [firstKey, secondKey, original, extra])
        assert.ok(c.answer.includes(item), '第三轮未复述完整历史')
      assert.equal(await read(cwd, 'c.txt'), 'alpha\n' + disk + '\n')
      assertOriginalClean(fixture.repository)
      await quit(app)
    } finally {
      await app.close().catch(() => undefined)
      await fixture.cleanup()
    }
  },
)

// 仅在已知 Claude 服务不可用时单独运行，真实失败后恢复不能算作双向交接成功。
test(
  '真实 Claude 执行失败后，重启切回 Codex 能接回上一轮补充和目录',
  {
    skip: process.env.WEFTPILOT_REAL_HANDOFF_RECOVERY !== '1',
    timeout: 1000000,
  },
  async () => {
    const fixture = await createFixture()
    const original = token()
    const extra = token()
    const disk = token()
    let app = await launchWithCli(fixture.data)
    try {
      let page = await configure(app, fixture.repository)
      const form = await openProjectComposer(page)
      await form.locator('select[name=cli]').selectOption('codex')
      await form
        .getByLabel('任务目标', { exact: true })
        .fill(
          `第一轮仅创建 a.txt，内容为 alpha 加换行。记住初始标记 ${original}，标记不写在文件中。仅在回复中给出一个你自选的12位小写十六进制随机串，格式 FIRST=实际值。${scope}`,
        )
      await form.getByRole('button', { name: '发送', exact: true }).click()
      const a = await finish(page, 1, 'codex')
      const key = replyKey(a.answer, 'FIRST')
      const cwd = a.run.workDirectory
      await assertWorkspace(a.run, a.run)
      await writeFile(join(cwd, 'local.txt'), disk + '\n', { flag: 'wx' })
      await handoff(page, 'claude', `第二轮补充标记是 ${extra}。只复述初始标记与补充标记。${scope}`)
      const { run: failed } = await waitForTurn(page, 2, 'claude')
      await assertWorkspace(a.run, failed)
      assert.equal(failed.status, 'failed')
      assert.match(failed.failureCode ?? '', /^PROVIDER_/)
      await quit(app)
      app = await launchWithCli(fixture.data)
      page = await app.firstWindow()
      await openConversation(page, a.run.taskId)
      await handoff(
        page,
        'codex',
        `第三轮只执行此要求。保留文件，将 a.txt 与 local.txt 依次原样拼接为 c.txt。最终回复原样复述第一轮回复中的 FIRST 值、初始标记和第二轮用户补充标记。${scope}`,
      )
      const c = await finish(page, 3, 'codex')
      await assertWorkspace(a.run, c.run)
      assertOriginalClean(fixture.repository)
      assert.equal(await read(cwd, 'c.txt'), 'alpha\n' + disk + '\n')
      for (const item of [key, original, extra])
        assert.ok(c.answer.includes(item), '恢复时没有复述完整历史')
      await quit(app)
    } finally {
      await app.close().catch(() => undefined)
      await fixture.cleanup()
    }
  },
)
