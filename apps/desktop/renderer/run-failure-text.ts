/**
 * 运行失败码 → 对话里给人看的一句话。原始失败码仍保留在任务现场的执行快照与日志中，
 * 对话里只回答“发生了什么、下一步做什么”；未知失败码统一给出通用说明，不猜测原因。
 */
const runFailureTexts: Record<string, string> = {
  CLI_EXECUTION_FAILED: 'CLI 没有正常完成这次执行。',
  CLI_STRUCTURED_OUTPUT_INVALID: 'CLI 已结束，但返回的结果无法识别。',
  CLI_OUTPUT_LIMIT: 'CLI 输出超过保留上限，执行已中止。',
  CLI_INPUT_FAILED: '任务内容没有完整交给 CLI。',
  CLI_DISCOVERY: '找不到这个 CLI，请安装后重启应用。',
  CLI_UNAVAILABLE: '找不到这个 CLI，请安装后重启应用。',
  CLI_SIGNED_OUT: 'CLI 尚未登录，请先在终端登录。',
  CLI_MODEL_MISMATCH: 'CLI 实际使用的模型与配置不一致。',
  STATE_UNCERTAIN: '无法确认执行进程是否已经结束。',
  CAPABILITY_UNSUPPORTED: '当前配置包含尚不支持的能力。',
  INVALID_WORKSPACE: '项目文件夹不可用，请确认它仍然存在。',
  RUN_INTERRUPTED: '上次执行被中断，没有完成。',
  PROJECT_DIRECTORY_CHANGED: '项目文件夹已指向其他位置，请重新执行并确认文件夹。',
  PROJECT_DIRECTORY_UNAVAILABLE: '项目文件夹已移动或不可访问，请恢复后重试。',
  CREDENTIAL_CHANNEL_BUSY: '读取安全凭据的请求较多，请稍后重试。',
  HUMAN_REQUEST_INCOMPLETE: 'CLI 没有完整提交需要你处理的请求。',
  HUMAN_REQUEST_INVALID: 'CLI 提交的请求格式不正确。',
  ROLE_ARCHIVED: '该执行者已删除。',
}

export const runFailureText = (code: string | null | undefined): string =>
  (code ? runFailureTexts[code] : undefined) ?? '这次执行没有完成。'
