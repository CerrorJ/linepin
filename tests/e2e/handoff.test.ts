import assert from 'node:assert/strict'
import { appendFile, mkdir, readFile, writeFile } from 'node:fs/promises'
import { join, delimiter } from 'node:path'
import { test } from 'node:test'
import { execFileSync } from 'node:child_process'
import type { Page } from 'playwright'
import {
  createFixture,
  launch,
  launchWithCli,
  quit,
  snapshot,
  waitForSnapshot,
} from './workflow-helpers'
import { openConversation, setDisplayPreferences } from './navigation-helpers'
import { prepareReviewableChange } from './completeness-fixture'
import { acceptDelivery } from './delivery-helpers'
import { placeholderCli } from './placeholder-cli'

const options = { timeout: 60000, skip: process.platform === 'win32' }
const session = '01900000-0000-7000-8000-000000000001'
const events = {
  codex: [
    { type: 'thread.started', thread_id: session },
    { type: 'item.completed', item: { id: 'a', type: 'agent_message', text: 'CODEX_FIRST' } },
    { type: 'turn.completed' },
  ],
  claude: [
    { type: 'system', subtype: 'init', session_id: session },
    {
      type: 'result',
      subtype: 'success',
      is_error: false,
      result: 'CLAUDE_DONE',
      session_id: session,
      structured_output: { outcome: { kind: 'result', answer: 'CLAUDE_DONE' } },
    },
  ],
}
// 捕获受控进程真正收到的参数、标准输入和目录，探测调用不写文件。
const toolsFor = async (directory: string) => {
  const tools = join(directory, 'tools')
  await mkdir(tools)
  for (const cli of ['codex', 'claude'] as const) {
    const lines = events[cli].map((e) => "printf '%s\\n' '" + JSON.stringify(e) + "'").join('\n')
    const script = `#!/bin/sh
case "$*" in *--input-format*) exit 1 ;; *${cli === 'codex' ? 'exec' : '--output-format'}*) ;; *) exit 1 ;; esac
capture="$(dirname "$0")/${cli}"
pwd > "$capture.cwd"
echo "$*" > "$capture.prompt"
cat >> "$capture.prompt"
${lines}
`
    await writeFile(join(tools, cli), script, { mode: 0o755 })
  }
  return { PATH: tools + delimiter + process.env.PATH }
}

const finished = async (page: Page, count: number) =>
  waitForSnapshot({
    page,
    timeout: 16000,
    predicate: (s) => s.runs.length === count && s.runs.at(-1)?.status === 'succeeded',
  })
/** 侧栏展开交接流程：每段一行，点击定位到那一段，未发送的草稿不受影响。 */
const checkSidebarFlow = async (page: Page, runIds: string[]) => {
  const toggle = page.locator('.sidebar-flow-toggle')
  assert.equal(await toggle.getAttribute('aria-expanded'), 'false')
  await toggle.click()
  const items = page.locator('.sidebar-flow [data-flow-run-id]')
  assert.deepEqual(await items.allInnerTexts(), ['Codex Run 1', 'Claude Code Run 2', 'Codex Run 3'])
  const draft = page.locator('.task-run-composer textarea')
  await draft.fill('UNSENT_DRAFT')
  await page.setViewportSize({ width: 900, height: 540 })
  const thread = page.locator('.task-detail-content')
  for (const index of [1, 0, 1]) {
    await items.nth(index).click()
    assert.equal(await items.nth(index).getAttribute('aria-current'), 'location')
    const top = await thread.evaluate((node) => node.scrollTop)
    if (index === 0) assert.equal(top, 0)
    else {
      const divider = page.locator(`[data-run-start="${runIds[index]}"]`)
      const reached = await divider.evaluate((node) => {
        const area = node.closest('.task-detail-content')!
        const offset = node.getBoundingClientRect().top - area.getBoundingClientRect().top
        const atEnd = area.scrollHeight - area.scrollTop - area.clientHeight < 2
        return atEnd || Math.abs(offset - 16) < 2
      })
      assert.equal(reached, true)
    }
  }
  assert.equal(await draft.inputValue(), 'UNSENT_DRAFT')
  await page.screenshot({ path: '.tmp/evidence/sidebar-flow-handoff.png', scale: 'css' })
  await draft.fill('')
  await toggle.click()
  assert.equal(await items.count(), 0)
}

test('原对话 Codex → Claude Code，重启切回 Codex 仍保留消息、回复和目录', options, async () => {
  const fixture = await createFixture()
  const env = await toolsFor(fixture.directory)
  const capture = (file: string) => readFile(join(fixture.directory, 'tools', file), 'utf8')
  let app = await launchWithCli(fixture.data, env)
  try {
    const page = await app.firstWindow()
    await page.getByRole('button', { name: '直接开始对话', exact: true }).click()
    const form = page.getByRole('region', { name: '新建对话', exact: true })
    await form.locator('select[name=cli]').selectOption('codex')
    await form.getByLabel('任务目标', { exact: true }).fill('保留原始约束')
    await form.getByRole('button', { name: '发送', exact: true }).click()
    const first = await finished(page, 1)
    const id = first.runs[0]!.taskId
    const composer = page.locator('.task-run-composer')
    const cli = composer.locator('select[name=cli]')
    await cli.selectOption('claude')
    const model = composer.locator('select[name=model]')
    assert.equal(await model.isEnabled(), true)
    await composer.getByText('取消切换').click()
    assert.equal(await model.isDisabled(), true)
    assert.equal(await cli.inputValue(), 'codex')
    await cli.selectOption('claude')
    await composer.locator('textarea').fill('继续核对目录')
    await composer.locator('summary').first().click()
    await composer.getByText('CODEX_FIRST', { exact: true }).waitFor()
    await page.screenshot({ path: '.tmp/evidence/handoff.png', scale: 'css' })
    assert.equal((await snapshot(page)).runs.length, 1)
    await composer.locator('button[type=submit]').click()
    await finished(page, 2)
    const prompt = await capture('claude.prompt')
    for (const text of ['CODEX_FIRST', '保留原始约束', '继续核对目录'])
      assert.ok(prompt.includes(text), text)
    const cwd = await capture('codex.cwd')
    assert.equal(await capture('claude.cwd'), cwd)
    await quit(app)
    app = await launchWithCli(fixture.data, env)
    const reopened = await app.firstWindow()
    await setDisplayPreferences(reopened, { language: 'en', theme: 'dark' })
    await openConversation(reopened, id)
    await app.evaluate(({ BrowserWindow }) =>
      BrowserWindow.getAllWindows()[0]?.setContentSize(700, 760),
    )
    const next = reopened.locator('.task-run-composer')
    assert.equal(await next.locator('select[name=cli]').inputValue(), 'claude')
    await next.locator('select[name=cli]').selectOption('codex')
    await next.locator('textarea').fill('最后检查')
    await next.getByRole('button', { name: 'Switch and continue' }).waitFor()
    await next.getByRole('button', { name: 'Switch and continue' }).hover()
    // 悬停只改变底色，箭头必须保持与主按钮底色的对比。
    const [arrow, expected] = await next.locator('.composer-send').evaluate(async (node) => {
      await Promise.allSettled(node.getAnimations().map((animation) => animation.finished))
      const sample = document.createElement('i')
      sample.style.color = 'var(--action-text)'
      node.after(sample)
      const colors = [node, sample].map((item) => getComputedStyle(item).color)
      sample.remove()
      return colors
    })
    assert.equal(arrow, expected)
    await reopened.screenshot({
      path: '.tmp/evidence/handoff-dark.png',
      scale: 'css',
      animations: 'disabled',
    })
    await next.locator('button[type=submit]').click()
    const state = await finished(reopened, 3)
    assert.deepEqual(
      state.runs.map((r) => [r.taskId, r.roleSnapshot.cli]),
      [
        [id, 'codex'],
        [id, 'claude'],
        [id, 'codex'],
      ],
    )
    assert.equal(await capture('codex.cwd'), cwd)
    assert.match(await capture('codex.prompt'), /CLAUDE_DONE/)
    assert.equal(await reopened.locator('.handoff-divider').count(), 2)
    await checkSidebarFlow(
      reopened,
      state.runs.map((run) => run.id),
    )
    await quit(app)
  } finally {
    await app.close().catch(() => undefined)
    await fixture.cleanup()
  }
})

test('按需引用 Git 文件和失败的 CI，引用只进入草稿', options, async () => {
  const fixture = await prepareReviewableChange()
  const env = await placeholderCli(fixture.directory)
  const tools = join(fixture.directory, 'placeholder-cli')
  const git = (...args: string[]) => execFileSync('git', args, { cwd: fixture.repository })
  git('remote', 'add', 'origin', 'https://github.com/example/sample.git')
  await writeFile(join(fixture.repository, '参考文件.ts'), '')
  git('add', '参考文件.ts')
  const pr = {
    number: 1,
    url: 'https://github.com/example/sample/pull/1',
    headRefOid: 'a'.repeat(40),
    state: 'OPEN',
    statusCheckRollup: [{ name: 'unit', conclusion: 'FAILURE' }],
  }
  const app = await launch(fixture.data, env)
  try {
    const page = await app.firstWindow()
    await openConversation(page, fixture.taskId)
    const form = page.locator('.task-run-composer')
    const open = () => form.getByRole('button', { name: '@ 引用' }).click()
    await open()
    const dialog = page.getByRole('dialog', { name: '引用上下文' })
    await dialog.getByText('项目文件', { exact: true }).click()
    await dialog.getByText('参考文件.ts', { exact: true }).click()
    const text = form.locator('textarea')
    assert.match(await text.inputValue(), /参考文件.ts/)
    await open()
    const check = dialog.getByRole('button', { name: '查看 PR 和 CI' })
    // 受控失败，禁止测试触达开发机的真实 GitHub 凭据。
    await writeFile(join(tools, 'gh'), '#!/bin/sh\nexit 1\n', { mode: 0o755 })
    await check.click()
    await dialog.getByText(/查询失败/).waitFor()
    await writeFile(
      join(tools, 'gh'),
      `#!/bin/sh
case "$*" in "pr list --repo example/sample --head "*) ;; *) exit 1 ;; esac
printf '%s\\n' '${JSON.stringify([pr])}'
`,
    )
    await check.click()
    await dialog.getByText('FAILURE · unit').waitFor()
    await dialog.getByText('带回对话修复').click()
    assert.match(await text.inputValue(), /unit/)
    assert.equal((await snapshot(page)).runs.length, 1)
    await quit(app)
  } finally {
    await app.close().catch(() => undefined)
    await fixture.cleanup()
  }
})

test('Git 目录交接后仍能预览和合并上一轮产生的文件', options, async () => {
  const fixture = await prepareReviewableChange()
  await appendFile(join(fixture.repository, '.git', 'info', 'exclude'), '\nCLAUDE.md\n')
  await writeFile(join(fixture.repository, 'CLAUDE.md'), 'PRIVATE_PROJECT_NOTE')
  const app = await launchWithCli(fixture.data, await toolsFor(fixture.directory))
  try {
    const page = await app.firstWindow()
    await openConversation(page, fixture.taskId)
    const form = page.locator('.task-run-composer')
    await form.locator('select[name=cli]').selectOption('claude')
    await form.locator('textarea').fill('检查上一轮留下的改动')
    await form.getByRole('button', { name: '交接并继续' }).click()
    const state = await finished(page, 2)
    const [first, last] = state.runs
    assert.ok(first?.executionBranch)
    assert.equal(last?.workDirectory, first.workDirectory)
    assert.equal(last?.executionBranch, first.executionBranch)
    const entries = await page.evaluate((id) => window.weftpilot!.workflow.activity(id), last!.id)
    assert.match(JSON.stringify(entries), /missingFiles.*CLAUDE\.md/)
    assert.doesNotMatch(JSON.stringify(entries), /PRIVATE_PROJECT_NOTE/)
    await assert.rejects(readFile(join(first.workDirectory, 'CLAUDE.md')), { code: 'ENOENT' })
    assert.equal(await readFile(join(first.workDirectory, 'hello.txt'), 'utf8'), 'first\nsecond\n')
    await acceptDelivery(page)
    await page.locator('.sidebar-attention').click()
    await page.getByLabel('跨项目总览').selectOption('merge')
    await page.getByRole('button', { name: '合并到项目', exact: true }).click()
    const dialog = page.getByRole('dialog', { name: '合并到项目' })
    await dialog.locator('summary').filter({ hasText: 'hello.txt' }).click()
    await dialog.getByText('second', { exact: true }).waitFor()
    await page.screenshot({ path: '.tmp/evidence/handoff-merge.png', scale: 'css' })
    await dialog.getByRole('button', { name: '合并', exact: true }).click()
    await waitForSnapshot({
      page,
      timeout: 10000,
      predicate: (s) => !!s.tasks.find((t) => t.id === fixture.taskId)?.integration,
    })
    assert.equal(await readFile(join(fixture.repository, 'hello.txt'), 'utf8'), 'first\nsecond\n')
    await quit(app)
  } finally {
    await app.close().catch(() => undefined)
    await fixture.cleanup()
  }
})

test('接手进程在运行中不可换手，模拟限额失败后能切回，保留原文件和补充', options, async () => {
  const fixture = await prepareReviewableChange()
  const env = await toolsFor(fixture.directory)
  const tools = join(fixture.directory, 'tools')
  await writeFile(
    join(tools, 'claude'),
    `#!/bin/sh
case "$*" in *--input-format*) exit 1 ;; *--output-format*) ;; *) exit 1 ;; esac
cat > /dev/null
for i in 1 2 3 4 5 6 7 8 9 10; do
  test -e "$(dirname "$0")/release" && break
  sleep 1
done
echo '{"type":"result","subtype":"error_during_execution","is_error":true,"result":"429 rate limit"}'
exit 1
`,
  )
  const app = await launchWithCli(fixture.data, env)
  try {
    const page = await app.firstWindow()
    await openConversation(page, fixture.taskId)
    const form = page.locator('.task-run-composer')
    const cli = form.locator('select[name=cli]')
    await cli.selectOption('claude')
    await form.locator('textarea').fill('保留 hello.txt 内容')
    await form.getByRole('button', { name: '交接并继续' }).click()
    await waitForSnapshot({
      page,
      timeout: 12000,
      predicate: (s) => s.runs[1]?.status === 'running',
    })
    await cli.waitFor({ state: 'detached', timeout: 4000 })
    await writeFile(join(tools, 'release'), '')
    await waitForSnapshot({
      page,
      timeout: 15000,
      predicate: (s) => s.runs[1]?.status === 'failed',
    })
    await cli.selectOption('codex')
    await form.locator('textarea').fill('接着检查')
    await form.getByRole('button', { name: '交接并继续' }).click()
    const state = await finished(page, 3)
    assert.equal(state.runs[2]?.workDirectory, state.runs[0]?.workDirectory)
    assert.equal(state.runs[2]?.taskId, fixture.taskId)
    assert.match(await readFile(join(tools, 'codex.prompt'), 'utf8'), /保留 hello.txt 内容/)
    assert.equal(
      await readFile(join(state.runs[2]!.workDirectory, 'hello.txt'), 'utf8'),
      'first\nsecond\n',
    )
    await quit(app)
  } finally {
    await app.close().catch(() => undefined)
    await fixture.cleanup()
  }
})
