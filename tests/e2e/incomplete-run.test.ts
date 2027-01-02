import assert from 'node:assert/strict'
import { test } from 'node:test'
import { writeFile } from 'node:fs/promises'
import { delimiter, join } from 'node:path'
import { createFixture, launchWithCli, quit, waitForSnapshot } from './workflow-helpers'
import { enableTrialOptions, openTaskSite } from './navigation-helpers'
import { placeholderCli } from './placeholder-cli'

const executable = (denied: boolean) => `#!/usr/bin/env node
const send=m=>console.log(JSON.stringify(m))
const session_id='01900000-0000-7000-8000-000000000001'
const denied=${denied}
require('node:readline').createInterface({input:process.stdin}).on('line',line=>{
 const m=JSON.parse(line)
 if(m.type==='control_request')send({type:'control_response',response:{subtype:'success',request_id:m.request_id,response:{claude_code_version:'2.1.332'}}})
 if(m.type==='user'){
  send({type:'system',subtype:'init',session_id})
  send({...m,session_id})
  const answer='本次未完成，原始文件仍在。'
  send({type:'result',subtype:'success',is_error:false,session_id,result:answer,structured_output:{outcome:{kind:denied?'result':'incomplete',answer}},permission_denials:denied?[{tool_name:'Edit',tool_input:{secret:'synthetic-private-field'}}]:[]})
 }
})
`

for (const [denied, code, message] of [
  [false, 'RUN_TASK_INCOMPLETE', 'CLI 报告任务尚未完成。'],
  [true, 'RUN_TOOL_DENIED', '有工具请求被拒绝，执行结果需要核对。'],
] as const) {
  test(
    '未完成的执行不会生成可验收交付 · ' + code,
    { timeout: 45000, skip: process.platform === 'win32' },
    async () => {
      const fixture = await createFixture()
      const env = await placeholderCli(fixture.directory)
      await writeFile(join(env.PATH!.split(delimiter)[0]!, 'claude'), executable(denied), {
        mode: 0o755,
      })
      const app = await launchWithCli(fixture.data, env)
      try {
        const page = await app.firstWindow()
        await page.getByRole('button', { name: '直接开始对话', exact: true }).click()
        const form = page.getByRole('region', { name: '新建对话', exact: true })
        await form.locator('select[name=cli]').selectOption('claude')
        await enableTrialOptions(form, ['nativeApproval'])
        await form.getByLabel('任务目标', { exact: true }).fill('在临时项目检查修复')
        await form.getByRole('button', { name: '发送', exact: true }).click()
        const state = await waitForSnapshot({
          page,
          timeout: 12000,
          predicate: (s) => s.runs[0]?.processState === 'confirmed_ended',
        })
        assert.equal(state.runs[0]?.failureCode, code)
        assert.equal(state.runs[0]?.status, 'failed')
        assert.equal(state.tasks[0]?.status, 'ready')
        assert.equal(state.deliveries.length, 0)
        assert.equal(state.humanRequests.length, 0)
        await page.getByText(message, { exact: false }).waitFor()
        const site = await openTaskSite(page)
        await site.locator('[data-run-id="' + state.runs[0]!.id + '"] > button').click()
        const log = page.getByRole('dialog', { name: '执行记录快照' })
        await log.getByRole('heading', { name: '本轮未完成', exact: true }).waitFor()
        await log.getByText('本次未完成，原始文件仍在。', { exact: true }).waitFor()
        assert.doesNotMatch(await log.innerText(), /synthetic-private-field/)
        await quit(app)
      } finally {
        await app.close().catch(() => undefined)
        await fixture.cleanup()
      }
    },
  )
}
