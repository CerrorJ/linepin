import assert from 'node:assert/strict'
import { writeFile } from 'node:fs/promises'
import { delimiter, join } from 'node:path'
import { test } from 'node:test'
import { claude } from './permission-fixtures'
import { enableTrialOptions } from './navigation-helpers'
import { placeholderCli } from './placeholder-cli'
import { createFixture, launchWithCli, quit, snapshot, waitForSnapshot } from './workflow-helpers'

const executable = (tool: 'proof' | 'schedule_query' | 'request_plan_review') => {
  const usesHost = tool !== 'proof'
  return claude
    .replace(
      "const input={command:'git status'}",
      `
const configIndex=process.argv.indexOf('--mcp-config')
const server=${usesHost}?Object.keys(JSON.parse(process.argv[configIndex+1]).mcpServers)[0]:'external'
const input=${tool === 'proof' ? '{}' : tool === 'schedule_query' ? "{action:'list'}" : "{title:'Local plan',summary:'Only a test'}"}
const name='mcp__'+server+'__'+${JSON.stringify(tool)}
`,
    )
    .replace("tool_name:'Bash',input", 'tool_name:name,input')
}

for (const [tool, hint, purpose] of [
  ['proof', '无参数', undefined],
  ['schedule_query', '仅允许读取当前项目的计划或运行记录。', 'host-query'],
  [
    'request_plan_review',
    '仅允许向纬舟提交本次请求。需要业务审批时，仍须在对应业务卡片中决定。',
    'host-request',
  ],
] as const)
  test(
    'Claude MCP 权限提示 · ' + tool,
    { timeout: 45000, skip: process.platform === 'win32' },
    async () => {
      const f = await createFixture()
      const env = await placeholderCli(f.directory)
      await writeFile(join(env.PATH!.split(delimiter)[0]!, 'claude'), executable(tool), {
        mode: 0o755,
      })
      const app = await launchWithCli(f.data, env)
      try {
        const page = await app.firstWindow()
        await page.getByRole('button', { name: '直接开始对话', exact: true }).click()
        const form = page.getByRole('region', { name: '新建对话', exact: true })
        await form.locator('select[name=cli]').selectOption('claude')
        await enableTrialOptions(form, ['nativeApproval', ...(purpose ? ['claudeTools'] : [])])
        await form.getByLabel('任务目标', { exact: true }).fill('验证当前工具权限提示')
        await form.getByRole('button', { name: '发送', exact: true }).click()
        const card = page.getByRole('region', { name: '原生权限请求' })
        await card.getByText(hint, { exact: true }).waitFor({ timeout: 12000 })
        const seen = await snapshot(page)
        assert.equal(seen.nativeRequests?.[0]?.purpose, purpose)
        assert.equal(seen.humanRequests.length, 0)
        await card.getByRole('button', { name: '仅允许本次' }).click()
        const result = await waitForSnapshot({
          page,
          timeout: 10000,
          predicate: (s) => s.runs[0]?.status === 'succeeded',
        })
        assert.equal(result.deliveries[0]?.answer, 'RECEIVED_allow')
        assert.equal(result.humanRequests.length, 0)
        await quit(app)
      } finally {
        await app.close().catch(() => undefined)
        await f.cleanup()
      }
    },
  )
