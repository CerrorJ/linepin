// 测试样本只验证客户端与内核的控制消息。权限提示打开时不得传入跳过权限的参数。
const base = `#!/usr/bin/env node
if(process.argv.includes('--dangerously-skip-permissions'))process.exit(2)
const send=m=>console.log(JSON.stringify(m))
const sessionId='01900000-0000-7000-8000-000000000001'
const input={command:'git status'}
const read=f=>require('readline').createInterface({input:process.stdin}).on('line',line=>f(JSON.parse(line)))
`

export const claude =
  base +
  `
if(!process.argv.includes('--input-format')||!process.argv.includes('host'))process.exit(2)
read(m=>{
 if(m.type==='control_request')send({type:'control_response',response:{subtype:'success',request_id:m.request_id,response:{claude_code_version:'2.1.332'}}})
 if(m.type==='user'){
  send({type:'system',subtype:'init',session_id:sessionId})
  send({...m,session_id:sessionId})
  send({type:'control_request',request_id:'permission',request:{subtype:'can_use_tool',tool_name:'Bash',input}})
 }
 if(m.type==='control_response'){
  const answer='RECEIVED_'+m.response.response.behavior
  send({type:'result',subtype:'success',is_error:false,result:answer,session_id:sessionId,structured_output:{outcome:{kind:'result',answer}}})
 }
})
`

export const agy =
  base +
  `
let turn
read(({id,method,result})=>{
 if(method==='initialize')send({id,result:{protocolVersion:1,agentInfo:{version:'1.5.18'},agentCapabilities:{}}})
 if(method==='session/new')send({id,result:{sessionId}})
 if(method==='session/prompt'){
  turn=id
  send({method:'session/request_permission',id:55,params:{sessionId,toolCall:{toolCallId:'tool',rawInput:input},options:[{kind:'allow_once',optionId:'yes'},{kind:'reject_once',optionId:'no'}]}})
 }
 if(id===55&&result){
  send({method:'session/update',params:{sessionId,update:{sessionUpdate:'agent_message_chunk',content:{type:'text',text:'RECEIVED_'+result.outcome.optionId}}}})
  send({id:turn,result:{stopReason:'end_turn'}})
 }
})
`
