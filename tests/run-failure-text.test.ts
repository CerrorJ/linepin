import assert from 'node:assert/strict'
import { test } from 'node:test'
import { runFailureText } from '../apps/desktop/renderer/run-failure-text'

test('运行失败码在对话里显示为一句话，未知或缺失的失败码给出通用说明', () => {
  assert.equal(runFailureText('CLI_EXECUTION_FAILED'), 'CLI 没有正常完成这次执行。')
  assert.equal(runFailureText('STATE_UNCERTAIN'), '无法确认执行进程是否已经结束。')
  assert.match(runFailureText('PROVIDER_AUTH_FAILED'), /登录或密钥/)
  assert.match(runFailureText('TEAM_ROUND_LIMIT'), /轮次上限/)
  assert.match(runFailureText('SPEC_SUBMISSION_MISSING'), /没有提交给你确认/)
  assert.match(runFailureText('TOOL_ROUND_LIMIT'), /已停止/)
  assert.equal(runFailureText('SOMETHING_NEW'), '这次执行没有完成。')
  assert.equal(runFailureText(null), '这次执行没有完成。')
})
