import type { Page } from 'playwright'
import { enableTrialOptions, setDisplayPreferences } from './navigation-helpers'
import { claude } from './permission-fixtures'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { join, delimiter } from 'node:path'
import { writeFile } from 'node:fs/promises'
import { createFixture, launchWithCli, quit, snapshot, waitForSnapshot } from './workflow-helpers'
import { placeholderCli } from './placeholder-cli'

const questions = [
  {
    id: 'color',
    question: 'Color?',
    header: 'Theme',
    options: [{ label: 'Blue' }, { label: 'Green' }],
  },
  { id: 'note', question: 'Why?', options: null },
]
const codex = `#!/usr/bin/env node
if(!process.argv.includes('app-server'))process.exit(1)
const send=m=>console.log(JSON.stringify(m))
const threadId='01900000-0000-7000-8000-000000000001',turnId='turn-1'
const notify=(method,data)=>send({method,params:{threadId,turnId,...data}})
require('readline').createInterface({input:process.stdin}).on('line',line=>{
 const {id,method,params,result}=JSON.parse(line)
 const reply=result=>send({id,result})
 if(method==='initialize')reply({userAgent:'Codex Desktop/0.172.0 (Mac OS; arm64)'})
 if(method==='thread/start'){
  if(params.approvalPolicy!=='on-request'||params.sandbox!=='workspace-write')process.exit(2)
  reply({thread:{id:threadId},model:'fixture-model',approvalPolicy:'on-request',sandbox:{type:'workspaceWrite'}})
 }
 if(method==='turn/start'){
  reply({turn:{id:turnId}})
  notify('turn/started',{turn:{id:turnId}})
  send({method:'item/tool/requestUserInput',id:44,params:{threadId,turnId,itemId:'x',questions:${JSON.stringify(questions)}}})
 }
 if(id===44&&result){
  const text=Object.keys(result.answers).length?result.answers.color.answers[0]+' '+result.answers.note.answers[0]:'skipped'
  notify('item/completed',{item:{type:'agentMessage',id:'done',text,phase:'final_answer'}})
  notify('turn/completed',{turn:{id:turnId,status:'completed'}})
 }
})
`
const askClaude = claude
  .replace(
    "if(!process.argv.includes('--input-format')",
    "if(process.argv[process.argv.indexOf('--permission-prompt-tool')+1]!=='stdio')process.exit(2)\nif(!process.argv.includes('--input-format')",
  )
  .replace(
    "tool_name:'Bash',input",
    "tool_name:'AskUserQuestion',input:{questions:[{question:'Color?',multiSelect:true,options:[{label:'Blue'},{label:'Green'}]}]}",
  )
  .replace(
    "'RECEIVED_'+m.response.response.behavior",
    "m.response.response.updatedInput.answers['Color?']",
  )

for (const [cli, binary, expected] of [
  ['codex', codex, 'Blue contrast'],
  ['codex', codex, 'skipped'],
  ['claude', askClaude, 'Blue, Green'],
] as const)
  test(
    '原生提问与操作授权隔离 · ' + cli + ' · ' + expected,
    { timeout: 45000, skip: process.platform === 'win32' },
    async () => {
      const f = await createFixture()
      const env = await placeholderCli(f.directory)
      await writeFile(join(env.PATH!.split(delimiter)[0]!, cli), binary, { mode: 0o755 })
      const app = await launchWithCli(f.data, env)
      try {
        const page = await app.firstWindow()
        const en = cli === 'claude'
        await startChat(page, cli, en)
        const panel = page.getByRole('region', { name: en ? 'Native questions' : '原生提问' })
        await panel.waitFor({ timeout: 12000 })
        assert.equal((await snapshot(page)).humanRequests.length, 0)
        assert.equal(await panel.getByRole('button', { name: /Allow once|仅允许本次/ }).count(), 0)
        const submit = panel.getByRole('button', { name: en ? 'Submit answers' : '提交回答' })
        assert.ok(await submit.isDisabled())
        if (expected === 'skipped') await panel.getByRole('button', { name: '跳过问题' }).click()
        else {
          await panel.getByLabel('Blue').check()
          if (en) await panel.getByLabel('Green').check()
          else await panel.getByRole('textbox').fill('contrast')
          await submit.click()
        }
        const state = await waitForSnapshot({
          page,
          timeout: 10000,
          predicate: (s) => s.runs[0]?.status === 'succeeded',
        })
        assert.equal(state.deliveries[0]?.answer, expected)
        assert.ok(!state.nativeRequests?.length)
        assert.equal(state.humanRequests.length, 0)
        await quit(app)
      } finally {
        await app.close().catch(() => undefined)
        await f.cleanup()
      }
    },
  )

async function startChat(page: Page, cli: string, en: boolean) {
  await page.getByRole('button', { name: '直接开始对话', exact: true }).click()
  if (en) await setDisplayPreferences(page, { language: 'en', theme: 'dark' })
  const form = page.getByRole('region', { name: en ? 'New chat' : '新建对话', exact: true })
  await form.locator('select[name=cli]').selectOption(cli)
  await enableTrialOptions(form, ['nativeApproval'])
  await form.getByLabel(en ? 'Goal' : '任务目标', { exact: true }).fill('Select colors')
  await form.getByRole('button', { name: en ? 'Send' : '发送', exact: true }).click()
}
