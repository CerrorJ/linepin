import { setDisplayPreferences } from './navigation-helpers'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { writeFile, readFile, unlink } from 'node:fs/promises'
import { join } from 'node:path'
import { test } from 'node:test'
import {
  createFixture,
  launch,
  quit,
  configure,
  createTask,
  openProjectComposer,
  snapshot,
  waitForSnapshot,
} from './workflow-helpers'
import { confirmPreflight } from './preflight-helpers'

for (const language of ['zh-CN', 'en'] as const)
  test(
    `发送即执行${language}：检查不通过时原位阻止，脏文件保留，重查与取消不创建Run`,
    { timeout: 60000 },
    async () => {
      const fixture = await createFixture()
      const application = await launch(fixture.data)
      try {
        const page = await configure(application, fixture.repository)
        if (language === 'en') {
          await setDisplayPreferences(page, { language: 'en', theme: 'dark' })
        }
        // 仓库检查先于执行者就绪：先放入脏文件，确认原位阻止且保留文件。
        const file = join(fixture.repository, 'user-change.txt')
        await writeFile(file, 'WEFTPILOT_PRESERVE_PREFLIGHT')
        const form = await openProjectComposer(page)
        await form.getByRole('textbox').first().fill('只测试预检，不启动CLI。')
        await form.getByRole('button', { name: language === 'en' ? 'Send' : '发送' }).click()
        const blocked = page.getByRole('region', {
          name: language === 'en' ? 'Cannot start yet' : '暂时无法开始',
          exact: true,
        })
        await blocked.getByRole('alert').filter({ hasText: 'GIT_DIRTY' }).waitFor()
        const before = await snapshot(page)
        assert.equal(before.runs.length, 0)
        assert.equal(await readFile(file, 'utf8'), 'WEFTPILOT_PRESERVE_PREFLIGHT')
        await unlink(file)
        await blocked
          .getByRole('button', {
            name: language === 'en' ? 'Check again' : '重新检查',
            exact: true,
          })
          .click()
        // 执行者未就绪时只给出下一步，不展示无关的检查明细，也不自动试运行。
        const roleNote = blocked
          .getByRole('alert')
          .filter({ hasText: language === 'en' ? 'has not had a trial run' : '还没有试运行' })
        await roleNote.waitFor()
        const trialButton = blocked.getByRole('button', {
          name: language === 'en' ? 'Run trial and enable' : '试运行并启用',
          exact: true,
        })
        assert.equal(await trialButton.count(), 1)
        assert.equal(await blocked.locator('.inline-launch-details').count(), 0)
        assert.deepEqual(await snapshot(page), before)
        await blocked
          .getByRole('button', { name: language === 'en' ? 'Cancel' : '取消', exact: true })
          .click()
        await blocked.waitFor({ state: 'detached' })
        const start = page
          .locator('.run-controls')
          .getByRole('button', { name: language === 'en' ? 'Start' : '开始执行', exact: true })
        await start.click()
        await roleNote.waitFor()
        assert.deepEqual(await snapshot(page), before)
        const invalid = {
          operation: 'start' as const,
          id: before.tasks[0]!.id,
          expectedVersion: 1,
          arbitraryPath: 'FORBIDDEN_PATH',
        }
        await assert.rejects(
          page.evaluate((input) => window.weftpilot!.workflow.preflight(input), invalid),
          /INPUT_INVALID/,
        )
        const absent = await page.evaluate(
          (id) =>
            window.weftpilot!.workflow.preflight({ operation: 'start', id, expectedVersion: 1 }),
          randomUUID(),
        )
        assert.equal((absent as { canStart: boolean }).canStart, false)
        assert.equal(JSON.stringify(absent).includes('NOT_FOUND'), true)
        await quit(application)
      } finally {
        await application.close().catch(() => undefined)
        await fixture.cleanup()
      }
    },
  )

test(
  '真实Codex发送即执行：自动检查通过后创建Run，执行与验收分离',
  { timeout: 180000, skip: process.env.WEFTPILOT_REAL_PREFLIGHT !== '1' },
  async () => {
    const fixture = await createFixture()
    const application = await launch(fixture.data)
    try {
      const page = await configure(application, fixture.repository, { activate: true })
      await createTask(
        page,
        'Respond exactly WEFTPILOT_PREFLIGHT_REAL_OK. Do not modify files, run commands, use network, commit or push.',
        '真实预检闭环',
      )
      const task = (await snapshot(page)).tasks.find((item) => item.title === '真实预检闭环')!
      await confirmPreflight(page)
      const finished = await waitForSnapshot({
        page,
        timeout: 90000,
        predicate: (state) =>
          state.runs.some(
            (run) => run.taskId === task.id && run.processState === 'confirmed_ended',
          ),
      })
      const run = finished.runs.find((item) => item.taskId === task.id)!
      assert.equal(run.status, 'succeeded')
      assert.equal(finished.tasks.find((item) => item.id === task.id)?.status, 'in_review')
      assert.equal(
        run.baselineCommit,
        execFileSync('git', ['rev-parse', 'main'], {
          cwd: fixture.repository,
          encoding: 'utf8',
        }).trim(),
      )
      assert.ok(
        finished.deliveries
          .find((item) => item.runId === run.id)
          ?.answer.includes('WEFTPILOT_PREFLIGHT_REAL_OK'),
      )
      assert.equal(finished.acceptances.filter((item) => item.taskId === task.id).length, 0)
      await quit(application)
    } finally {
      await application.close().catch(() => undefined)
      await fixture.cleanup()
    }
  },
)
