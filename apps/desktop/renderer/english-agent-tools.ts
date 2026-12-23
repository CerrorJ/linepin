/** 对话内创建定时任务、整理上下文、续接历史会话与产品方案确认的界面文案。 */
export const englishAgentTools: Record<string, string> = {
  当前对话操作: 'Actions for this conversation',
  整理上下文: 'Compact context',
  '已整理上下文，接着说即可。': 'Context compacted. Keep going.',
  '内容还不多，不需要整理。': 'There is not enough content to compact yet.',
  '应用退出，整理被中断。对话内容没有变化。':
    'Compacting stopped because the app quit. The conversation is unchanged.',
  '整理没有完成，可以稍后重试。对话内容没有变化。':
    'Compacting did not finish. Try again later. The conversation is unchanged.',
  '正在整理上下文，完成后就能继续发送。':
    'Compacting context. You can send again when it finishes.',
  '执行结束后才能整理上下文。': 'You can compact the context after the run ends.',
  'Codex 按自己的方式整理，不参考这里的要求。':
    'Codex compacts in its own way and ignores these instructions.',
  这段对话创建的定时任务: 'Scheduled tasks created in this conversation',
  查看定时任务: 'View scheduled tasks',
  创建自对话: 'Created in',
  从历史会话继续: 'Continue a past session',
  接着历史会话: 'Continues session',
  不接历史会话: 'Do not continue this session',
  历史会话: 'Past sessions',
  '正在读取历史会话…': 'Loading past sessions…',
  '没有读到历史会话，请确认 N 已安装并登录。':
    'Could not read past sessions. Check that N is installed and signed in.',
  '这个项目文件夹里还没有可以继续的 N 会话。':
    'There are no N sessions to continue in this project folder yet.',
  '会沿用会话里的内容，并在原文件夹中执行。':
    'Keeps the session’s context and runs in the original folder.',
  '会沿用会话里的内容，在隔离分支中执行。原文件夹里未提交的改动不会带过来。':
    'Keeps the session’s context and runs on an isolated branch. Uncommitted changes in the original folder are not carried over.',
  '使用其他模型服务创建，不能在这里继续':
    'Created with another model service, cannot be continued here',
  产品方案: 'Product spec',
  方案全文: 'Full spec',
  '实现任务 N': 'Ticket N',
  确认方案: 'Approve spec',
  '要求修改…': 'Request changes…',
  要修改什么: 'What should change',
  提交修改意见: 'Send feedback',
  '反复提交系统请求而没有结束，已停止。可以重新执行。':
    'Stopped because it kept sending system requests without finishing. You can run it again.',
  '方案写完后没有提交给你确认。可以重新执行。':
    'The spec was not submitted for your approval. You can run it again.',
  '提交的方案缺少文件或路径不对。可以重新执行。':
    'The submitted spec had missing files or wrong paths. You can run it again.',
}

export const agentToolErrors: Record<string, [string, string]> = {
  COMPACTION_RUNNING: [
    '正在整理上下文，完成后再继续。',
    'The context is being compacted. Continue when it finishes.',
  ],
  COMPACTION_SESSION_MISSING: [
    '这段对话还没有可以整理的内容，请先发送一条消息。',
    'There is nothing to compact in this conversation yet. Send a message first.',
  ],
  HISTORY_SESSION_IN_USE: [
    '这段历史会话已在另一个对话中继续，请到那个对话里接着说。',
    'Another conversation already continues this session. Keep going there.',
  ],
  HISTORY_MODEL_UNSUPPORTED: [
    '历史会话只能用 CLI 自己的登录继续，请改用默认模型。',
    'A past session can only continue with the CLI’s own sign-in. Switch to the default model.',
  ],
}
