import type { Page } from 'playwright'
import { enableTrialOptions, setDisplayPreferences, openTaskSite } from './navigation-helpers'
import { claude, agy } from './permission-fixtures'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { join, delimiter } from 'node:path'
import { writeFile } from 'node:fs/promises'
import { createFixture, launchWithCli, quit, snapshot, waitForSnapshot } from './workflow-helpers'
import { placeholderCli } from './placeholder-cli'

// 真窗口、真实内核，只有外部 CLI 使用确定性的协议脚本。拒绝一次性或完全访问。
const script = `#!/usr/bin/env node
if(!process.argv.includes('app-server'))process.exit(1)
const send=m=>console.log(JSON.stringify(m))
const threadId='01900000-0000-7000-8000-000000000001',turnId='turn-1'
const notify=(method,data)=>send({method,params:{threadId,turnId,...data}})
require('readline').createInterface({input:process.stdin}).on('line',line=>{
 const {id,method,params,result}=JSON.parse(line)
 const reply=result=>send({id,result})
 if(method==='initialize')reply({userAgent:'codex/0.172.0'})
 if(method==='thread/start'){
  if(params.approvalPolicy!=='on-request'||params.sandbox!=='workspace-write')process.exit(2)
  reply({thread:{id:threadId},model:'fixture-model',reasoningEffort:'medium',approvalPolicy:'on-request',sandbox:{type:'workspaceWrite'}})
 }
 if(method==='turn/start'){
  reply({turn:{id:turnId}})
  notify('turn/started',{turn:{id:turnId}})
  notify('turn/plan/updated',{plan:[{status:'pending',step:'check-status'}]})
  notify('turn/diff/updated',{diff:'diff --git a/sample b/sample'})
  notify('item/started',{item:{id:'sub1',type:'collabAgentToolCall'}})
  send({method:'item/commandExecution/requestApproval',id:44,params:{threadId,turnId,itemId:'x',command:'git status',cwd:process.cwd()}})
 }
 if(method==='turn/interrupt'){
  reply({})
  notify('turn/completed',{turn:{id:turnId,status:'interrupted'}})
 }
 if(method==='turn/steer'){
  if(params.expectedTurnId!==turnId||!params.input[0].text.includes('请补上分支名称')||!params.input[0].text.includes('不能代替审批'))process.exit(3)
  reply({})
  notify('item/completed',{item:{type:'userMessage',id:'echo',clientId:params.clientUserMessageId}})
 }
 if(id===44&&result){
  notify('item/completed',{item:{type:'agentMessage',id:'done',text:'RECEIVED_'+result.decision,phase:'final_answer'}})
  notify('turn/completed',{turn:{id:turnId,status:'completed'}})
 }
})
`
// 改选的推理强度不能中途生效，连同文字一起留给下次执行。
const saveForNextRun = async (page: Page) => {
  const composer = page.locator('.task-run-composer')
  await composer.getByRole('combobox', { name: '推理强度', exact: true }).selectOption('high')
  await composer.locator('textarea').fill('下次改用更高强度')
  await composer.getByRole('button', { name: '发送', exact: true }).click()
  await composer.getByRole('status').filter({ hasText: '已保存给下次执行' }).waitFor()
  const saved = (await snapshot(page)).tasks[0]!.supplements
  assert.equal(saved?.length, 1)
  assert.equal(saved?.[0]?.delivery, undefined)
}

for (const [cli, binary, button, decision] of [
  ['codex', script, '仅允许本次', 'accept'],
  ['codex', script, '拒绝本次', 'decline'],
  ['claude', claude, '仅允许本次', 'allow'],
  ['claude', claude, '拒绝本次', 'deny'],
  ['agy', agy, '仅允许本次', 'yes'],
  ['agy', agy, '拒绝本次', 'no'],
] as const)
  test(
    '原生权限 ' + button + ' 只答复当前 ' + cli + ' 请求',
    { timeout: 45000, skip: process.platform === 'win32' },
    async () => {
      const f = await createFixture()
      const env = await placeholderCli(f.directory)
      const dir = env.PATH!.split(delimiter)[0]!
      await writeFile(join(dir, cli), binary, { mode: 0o755 })
      const app = await launchWithCli(f.data, env)
      try {
        const page = await app.firstWindow()
        await page.getByRole('button', { name: '直接开始对话', exact: true }).click()
        const form = page.getByRole('region', { name: '新建对话', exact: true })
        await form.locator('select[name=cli]').selectOption(cli)
        await enableTrialOptions(form, ['nativeApproval'])
        await form.getByLabel('任务目标', { exact: true }).fill('检查项目状态')
        await form.getByRole('button', { name: '发送', exact: true }).click()
        const request = page.getByRole('region', { name: '原生权限请求' })
        await request.waitFor({ timeout: 12000 })
        assert.match(await request.innerText(), /git status/)
        assert.equal((await snapshot(page)).humanRequests.length, 0)
        if (cli === 'codex' && decision === 'accept') {
          const live = page.locator('.task-run-preview')
          await live.getByText(/执行详情.*app-server.*fixture-model/).click({ timeout: 6000 })
          await live.getByText('medium', { exact: true }).waitFor()
          await live.getByText(/CLI 计划/).click()
          await live.getByText('pending check-status').waitFor()
          await live.getByText('CLI 差异片段').click()
          await live.getByText(/diff --git/).waitFor()
          await live.getByText(/CLI 子任务与协作调用/).waitFor()
          await page.locator('.task-run-composer textarea').fill('请补上分支名称')
          // 插话走同一个发送按钮，执行中停止仍在旁边。
          const actions = page.locator('.composer-actions')
          assert.equal(await actions.getByRole('button').count(), 2)
          await actions.getByRole('button', { name: '发送', exact: true }).click()
          await page.getByText('已写入 CLI 会话', { exact: true }).waitFor({ timeout: 8000 })
          assert.equal(await request.count(), 1)
          assert.equal(await page.locator('.task-supplement-message').count(), 1)
        }
        if (cli === 'codex' && decision === 'decline') await saveForNextRun(page)
        await request.getByRole('button', { name: button }).click()
        const state = await waitForSnapshot({
          page,
          timeout: 10000,
          predicate: (s) => s.runs[0]?.status === 'succeeded',
        })
        assert.equal(state.deliveries[0]?.answer, 'RECEIVED_' + decision)
        assert.ok(!state.nativeRequests?.length)
        if (cli === 'codex' && decision === 'accept') {
          const site = await openTaskSite(page)
          await site.locator('[data-run-id="' + state.runs[0]!.id + '"] > button').click()
          const dialog = page.getByRole('dialog', { name: '执行记录快照' })
          await dialog.getByText(/执行详情.*fixture-model/).click({ timeout: 6000 })
          await dialog.getByText('执行段结束', { exact: true }).waitFor()
          assert.doesNotMatch(await dialog.innerText(), /check-status|diff --git/)
        }
        await quit(app)
      } finally {
        await app.close().catch(() => undefined)
        await f.cleanup()
      }
    },
  )

for (const stop of [true, false])
  test(
    stop ? '英文深色：停止后撤销权限请求' : '英文深色：原生权限到期后自动送回拒绝',
    {
      timeout: 160000,
      skip: process.platform === 'win32' || (!stop && !process.env.TEST_NATIVE_TIMEOUT),
    },
    async () => {
      const f = await createFixture()
      const env = await placeholderCli(f.directory)
      const dir = env.PATH!.split(delimiter)[0]!
      await writeFile(join(dir, 'codex'), script, { mode: 0o755 })
      const app = await launchWithCli(f.data, env)
      try {
        const page = await app.firstWindow()
        await page.getByRole('button', { name: '直接开始对话', exact: true }).click()
        await setDisplayPreferences(page, { language: 'en', theme: 'dark' })
        const form = page.getByRole('region', { name: 'New chat', exact: true })
        await enableTrialOptions(form, ['nativeApproval'])
        await form.getByRole('button', { name: 'Preview options · On', exact: true }).waitFor()
        await form.locator('select[name=cli]').selectOption('codex')
        await form.getByLabel('Goal', { exact: true }).fill('Inspect the working tree')
        await form.getByRole('button', { name: 'Send', exact: true }).click()
        const request = page.getByRole('region', { name: 'Native permission request' })
        await request.waitFor({ timeout: 12000 })
        assert.match(await request.innerText(), /Denied automatically at/)
        await page.getByText(/Execution details.*fixture-model/).waitFor({ timeout: 6000 })
        await page.getByText('CLI diff excerpt').waitFor()
        assert.equal(await request.getByRole('button', { name: 'Allow once' }).count(), 1)
        if (stop) await page.getByRole('button', { name: 'Stop', exact: true }).click()
        const state = await waitForSnapshot({
          page,
          timeout: stop ? 16000 : 135000,
          predicate: (s) =>
            !s.nativeRequests?.length &&
            (stop
              ? ['stopped', 'cancelled'].includes(s.runs[0]?.status ?? '')
              : s.runs[0]?.status === 'succeeded'),
        })
        if (!stop) assert.equal(state.deliveries[0]?.answer, 'RECEIVED_decline')
        assert.equal(state.humanRequests.length, 0)
        await quit(app)
      } finally {
        await app.close().catch(() => undefined)
        await f.cleanup()
      }
    },
  )
