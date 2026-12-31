import { setDisplayPreferences, openSettingsPage } from './navigation-helpers'
import { prepareElectronTest } from './electron-test-session'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFile, writeFile, readdir, mkdir } from 'node:fs/promises'
import { join } from 'node:path'
import { randomUUID } from 'node:crypto'
import { DatabaseSync } from 'node:sqlite'
import { _electron as electron, type Page } from 'playwright'
import {
  diagnosticExportResultSchema,
  diagnosticPreviewSchema,
  diagnosticReportSchema,
} from '../../packages/kernel-client/diagnostics-contract'
import { createFixture, launch, configure, snapshot, quit } from './workflow-helpers'

const readSupportReport = async (page: Page) => {
  const preview = diagnosticPreviewSchema.parse(
    await page.evaluate(() => window.weftpilot!.diagnostics()),
  )
  return { ticket: preview.ticket, report: diagnosticReportSchema.strip().parse(preview) }
}

const exportSupportReport = async (page: Page, ticket: string) =>
  diagnosticExportResultSchema.parse(
    await page.evaluate(
      (ticket) => window.weftpilot!.exportDiagnostics({ ticket, language: 'zh-CN' }),
      ticket,
    ),
  )

test(
  '真实诊断页隐藏报告入口，内部导出保留脱敏、原子写入、取消和失败处理，并验证中英文明暗主题及700px窗口',
  { timeout: 60000 },
  async () => {
    const fixture = await createFixture()
    const application = await launch(fixture.data)
    try {
      const page = await configure(application, fixture.repository)
      const secret = `synthetic-diagnostic-secret-${randomUUID()}`
      await page.evaluate(
        (secret) =>
          window.weftpilot!.workflow.saveModel({
            key: crypto.randomUUID(),
            input: {
              expectedVersion: 0,
              name: 'private-synthetic-model-name',
              cli: 'codex',
              provider: 'openai-compatible',
              model: 'synthetic-model',
              baseUrl: 'http://127.0.0.1:9/v1',
              credentialRef: null,
              reasoningEffort: '',
              secret,
            },
          }),
        secret,
      )
      const before = await snapshot(page)
      await openSettingsPage(page, 'kernel')
      await page.getByText('应用版本', { exact: true }).waitFor()
      assert.equal(
        await page.getByRole('heading', { name: '环境检查', exact: true }).isVisible(),
        false,
      )
      assert.equal(await page.getByTestId('source-commit').isVisible(), false)
      await page.getByText('详细诊断', { exact: true }).click()
      await page.getByRole('heading', { name: '环境检查', exact: true }).waitFor()
      assert.equal(
        await page
          .locator('.diagnostics-details')
          .getByText(/报告|导出/)
          .count(),
        0,
      )
      const { ticket, report } = await readSupportReport(page)
      assert.equal(report.environment.authentication, 'unchecked')
      assert.equal(
        report.environment.checks.find((check) => check.id === 'database')?.state,
        'passed',
      )
      assert.equal(report.environment.checks.find((check) => check.id === 'projects')?.count, 0)
      assert.deepEqual(
        report.environment.tools.map((tool) => tool.id),
        ['git', 'codex', 'claude', 'agy'],
      )
      for (const excluded of [
        secret,
        fixture.directory,
        'private-synthetic-model-name',
        before.roles[0]!.responsibility,
      ])
        assert.equal(JSON.stringify(report).includes(excluded), false)
      const output = join(fixture.directory, 'diagnostic-report.json')
      await writeFile(output, 'previous synthetic export')
      await application.evaluate(({ dialog }, filePath) => {
        dialog.showSaveDialog = async () => ({ canceled: false, filePath })
      }, output)
      assert.deepEqual(await exportSupportReport(page, ticket), {
        canceled: false,
        fileName: 'diagnostic-report.json',
      })
      assert.deepEqual(JSON.parse(await readFile(output, 'utf8')), report)
      assert.deepEqual(await snapshot(page), before)
      await application.evaluate(({ dialog }) => {
        dialog.showSaveDialog = async () => ({ canceled: true, filePath: '' })
      })
      assert.deepEqual(await exportSupportReport(page, ticket), { canceled: true })
      assert.deepEqual(JSON.parse(await readFile(output, 'utf8')), report)
      await assert.rejects(
        () => exportSupportReport(page, randomUUID()),
        /DIAGNOSTIC_PREVIEW_STALE/,
      )
      await application.evaluate(({ dialog }, filePath) => {
        dialog.showSaveDialog = async () => ({ canceled: false, filePath })
      }, fixture.directory)
      await assert.rejects(() => exportSupportReport(page, ticket), /DIAGNOSTIC_EXPORT_FAILED/)
      assert.equal(
        (await readdir(fixture.directory)).some((file) =>
          file.startsWith('.weftpilot-diagnostic-'),
        ),
        false,
      )
      await setDisplayPreferences(page, { language: 'en', theme: 'dark' })
      await page.getByText('Technical details', { exact: true }).click()
      await page.getByRole('heading', { name: 'Environment checks', exact: true }).waitFor()
      assert.equal(
        await page
          .locator('.diagnostics-details')
          .getByText(/report|export/i)
          .count(),
        0,
      )
      await application.evaluate(({ BrowserWindow }) => {
        BrowserWindow.getAllWindows()[0]?.setSize(700, 780)
      })
      assert.equal(
        await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
        true,
      )
      await mkdir('.tmp/evidence', { recursive: true })
      await page.screenshot({ path: '.tmp/evidence/m4-diagnostics-en-dark.png', fullPage: true })
      await setDisplayPreferences(page, { theme: 'light' })
      assert.equal(
        await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
        true,
      )
      await quit(application)
    } finally {
      await application.close().catch(() => undefined)
      await fixture.cleanup()
    }
  },
)

test(
  '真实独立内核在精简PATH下明确报告缺少工具，仍可检查SQLite；不冒充登录或执行成功',
  { timeout: 60000 },
  async () => {
    const fixture = await createFixture()
    const executablePath = process.env.WEFTPILOT_PACKAGED_EXE
    const path =
      process.platform === 'win32'
        ? join(process.env.SystemRoot ?? 'C:/Windows', 'System32')
        : '/usr/bin:/bin'
    const application = await prepareElectronTest(
      await electron.launch({
        ...(executablePath ? { executablePath, args: [] } : { args: ['.'] }),
        env: { ...process.env, PATH: path, Path: path, WEFTPILOT_TEST_DATA: fixture.data },
      }),
    )
    try {
      const page = await application.firstWindow()
      await openSettingsPage(page, 'kernel')
      await page.getByText('详细诊断', { exact: true }).click()
      await page.getByRole('heading', { name: '环境检查', exact: true }).waitFor()
      const result = await page.evaluate(() => window.weftpilot!.diagnostics())
      const report = diagnosticReportSchema.strip().parse(result)
      assert.equal(report.environment.authentication, 'unchecked')
      assert.ok(
        report.environment.tools.filter((tool) => tool.id !== 'git').every((tool) => !tool.found),
      )
      assert.equal(
        report.environment.checks.find((check) => check.id === 'database')?.state,
        'passed',
      )
      assert.equal(
        await page.locator('[data-tool="codex"]').innerText(),
        'Codex CLI\n未找到受支持入口',
      )
      assert.deepEqual((await snapshot(page)).runs, [])
      await openSettingsPage(page, 'models')
      await page.getByText('暂时无法读取列表，可使用 CLI 默认模型。', { exact: true }).waitFor()
      const picker = page.getByRole('combobox', { name: '模型', exact: true })
      assert.equal(await picker.inputValue(), '')
      await picker.selectOption('$custom')
      await page.getByRole('textbox', { name: '模型名称', exact: true }).fill('manual-model')
      await quit(application)
    } finally {
      await application.close().catch(() => undefined)
      await fixture.cleanup()
    }
  },
)

test(
  '业务数据损坏仍可从真实内核导出最小故障报告，不修复数据或误报断线',
  { timeout: 60000 },
  async () => {
    const fixture = await createFixture()
    let application = await launch(fixture.data)
    const damaged = 'private-synthetic-invalid-json'
    try {
      await configure(application, fixture.repository)
      await quit(application)
      const database = new DatabaseSync(join(fixture.data, 'kernel/kernel.sqlite'))
      database.prepare('UPDATE projects SET data=?').run(damaged)
      database.close()
      application = await launch(fixture.data)
      const page = await application.firstWindow()
      await openSettingsPage(page, 'kernel')
      await page.getByText('详细诊断', { exact: true }).click()
      await page.locator('[data-check="workspace-data"]').filter({ hasText: '检查失败' }).waitFor()
      await page.locator('[data-check="dependent-checks"]').filter({ hasText: '未检测' }).waitFor()
      const { ticket, report } = await readSupportReport(page)
      assert.equal(JSON.stringify(report).includes(damaged), false)
      assert.equal(
        report.environment.checks.find((check) => check.id === 'database')?.state,
        'passed',
      )
      assert.equal(
        report.environment.checks.find((check) => check.id === 'projects'),
        undefined,
      )
      const output = join(fixture.directory, 'fault-report.json')
      await application.evaluate(({ dialog }, filePath) => {
        dialog.showSaveDialog = async () => ({ canceled: false, filePath })
      }, output)
      assert.deepEqual(await exportSupportReport(page, ticket), {
        canceled: false,
        fileName: 'fault-report.json',
      })
      assert.deepEqual(JSON.parse(await readFile(output, 'utf8')), report)
      await quit(application)
      const unchanged = new DatabaseSync(join(fixture.data, 'kernel/kernel.sqlite'), {
        readOnly: true,
      })
      assert.equal(unchanged.prepare('SELECT data FROM projects').get()?.data, damaged)
      assert.equal(
        unchanged.prepare('SELECT type FROM events ORDER BY sequence DESC LIMIT 1').get()?.type,
        'kernel.stopped',
      )
      unchanged.close()
    } finally {
      await application.close().catch(() => undefined)
      await fixture.cleanup()
    }
  },
)
