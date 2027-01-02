import { enableTrialOptions, openTaskSite } from './navigation-helpers'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { writeFile } from 'node:fs/promises'
import { delimiter, join } from 'node:path'
import { createFixture, launchWithCli, quit, waitForSnapshot } from './workflow-helpers'
import { placeholderCli } from './placeholder-cli'

// 只有 Claude 协议由脚本驱动，MCP 子进程执行桌面包中真正的内核入口。
const script = `#!/usr/bin/env node
const args=process.argv
const send=m=>console.log(JSON.stringify(m))
const session_id='01900000-0000-7000-8000-000000000005'
if(args.includes('--json-schema')||!args.includes('--input-format'))process.exit(1)
const [name,server]=Object.entries(JSON.parse(args[args.indexOf('--mcp-config')+1]).mcpServers)[0]
const read=(input,f)=>require('readline').createInterface({input}).on('line',line=>f(JSON.parse(line)))
const input={title:'预览计划',summary:'先检查仓库'}
const tool='request_plan_review'
read(process.stdin,m=>{
 if(m.type==='control_request')send({type:'control_response',response:{subtype:'success',request_id:m.request_id,response:{claude_code_version:'2.1.332'}}})
 if(m.type!=='user')return
 send({type:'system',subtype:'init',model:'sample-claude',session_id})
 send({...m,isReplay:true,session_id})
 const child=require('child_process').spawn(server.command,server.args,{env:{...process.env,...server.env},stdio:['pipe','pipe','inherit']})
 const write=(method,params,id)=>child.stdin.write(JSON.stringify({jsonrpc:'2.0',id,method,params})+'\\n')
 read(child.stdout,r=>{
  if(r.error)process.exit(3)
  if(r.id===1){
   write('notifications/initialized',{})
   write('tools/call',{name:'schedule_query',arguments:{action:'list'}},2)
  }
  if(r.id===2){
   if(!JSON.stringify(r.result).includes('当前项目没有定时任务'))process.exit(4)
   send({type:'assistant',session_id,message:{content:[{type:'tool_use',id:'plan-1',name:'mcp__'+name+'__'+tool,input}]}})
   write('tools/call',{name:tool,arguments:input},3)
  }
  if(r.id===3){
   child.stdin.end()
   send({type:'user',session_id,message:{content:[{type:'tool_result',tool_use_id:'plan-1',is_error:r.result.isError===true,content:r.result.content}]}})
  }
 })
 write('initialize',{protocolVersion:'2024-11-05',capabilities:{},clientInfo:{name:'test',version:'1'}},1)
})
`
test(
  'Claude 宿主工具模式通过真实 MCP 查询后提交方案，确认进程结束才发布业务审批',
  { timeout: 45000, skip: process.platform === 'win32' },
  async () => {
    const f = await createFixture()
    const env = await placeholderCli(f.directory)
    const dir = env.PATH!.split(delimiter)[0]!
    await writeFile(join(dir, 'claude'), script, { mode: 0o755 })
    const app = await launchWithCli(f.data, env)
    try {
      const page = await app.firstWindow()
      await page.getByRole('button', { name: '直接开始对话', exact: true }).click()
      const form = page.getByRole('region', { name: '新建对话', exact: true })
      await form.locator('select[name=cli]').selectOption('claude')
      const checkbox = form.locator('[name=claudeTools]')
      assert.equal(await checkbox.isChecked(), false)
      await enableTrialOptions(form, ['claudeTools'])
      assert.equal(await form.locator('[name=nativeApproval]').isChecked(), false)
      await form.getByLabel('任务目标', { exact: true }).fill('拟定计划')
      await form.getByRole('button', { name: '发送', exact: true }).click()
      const state = await waitForSnapshot({
        page,
        timeout: 18000,
        predicate: (s) => !!s.runs[0]?.endedAt || !!s.humanRequests.length,
      })
      assert.equal(state.runs[0]?.claudeTools, true)
      assert.equal(
        state.runs[0]?.status,
        'waiting_approval',
        state.runs[0]?.failureCode ?? 'missing',
      )
      assert.equal(state.runs[0]?.processState, 'confirmed_ended')
      assert.equal(state.runs.length, 1)
      assert.equal(state.humanRequests.length, 1)
      assert.equal(state.humanRequests[0]?.payload.kind, 'plan')
      assert.equal(state.schedules.length, 0)
      const site = await openTaskSite(page)
      await site.locator('[data-run-id="' + state.runs[0]!.id + '"] > button').click()
      const dialog = page.getByRole('dialog', { name: '执行记录快照' })
      await dialog.getByText(/执行详情/).click({ timeout: 6000 })
      const timing = dialog
        .locator('dl > div')
        .filter({ hasText: '宿主工具加载耗时' })
        .locator('dd')
      assert.match(await timing.innerText({ timeout: 6000 }), /^[1-9]\d* ms$/)
      await quit(app)
    } finally {
      await app.close().catch(() => undefined)
      await f.cleanup()
    }
  },
)
