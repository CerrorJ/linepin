import type { Activity } from '@linepin/agent-team-kernel/protocol'

/**
 * 内核持久化归一化事件类型、工具名和一行摘要（命令、文件或查询），这里翻成用户语言。
 * 工具名与内核 CLI 适配器的归一化一致（Codex 也映射为 Bash / Edit / WebSearch / MCP）。
 */
const toolLabels: Record<string, string> = {
  Agent: '启动子任务',
  Bash: '运行命令',
  Edit: '修改文件',
  Glob: '查找文件',
  Grep: '搜索代码',
  MCP: '调用外部工具',
  Read: '读取文件',
  Task: '启动子任务',
  TaskOutput: '等待子任务完成',
  WebFetch: '读取网页',
  WebSearch: '搜索资料',
  Write: '写入文件',
}

const eventLabels: Record<string, string> = {
  session: 'CLI 已启动',
  result: 'CLI 返回结果',
  execution_incomplete: '本轮未完成',
  error: 'CLI 报告错误',
  retry: 'CLI 正在重试',
  tool_call: '调用应用工具',
  日志已达到保留上限: '日志已达到保留上限',
}

/** 工具结束、上下文用量、统计和模型确认只是过程信号，对所有者没有信息量。 */
const hidden = new Set([
  'execution_summary',
  'tool_end',
  'context',
  'stats',
  'model',
  'assistant_preview',
  'account_usage',
])

export interface ActivityLine {
  key: number
  label: string
  /** 名称不在映射表里的工具（如 MCP 工具），标签需要拼接，前缀单独翻译。 */
  tool?: string
  count: number
  /** 每次动作的命令、文件或查询；旧记录没有。 */
  details: string[]
  occurredAt: string
}

const describe = (raw: string): Pick<ActivityLine, 'label' | 'tool'> | undefined => {
  if (hidden.has(raw)) return undefined
  const known = toolLabels[raw] ?? eventLabels[raw]
  if (known) return { label: known }
  // 其余都是工具名：内核只为 tool_start 记录工具名，其他事件记录事件类型。
  return { label: '调用', tool: raw }
}

/** 隐藏过程信号，并把连续相同的动作合并为一行（如“读取文件 ×4”），时间取第一次。 */
export const activityLines = (items: Activity[]): ActivityLine[] => {
  const lines: ActivityLine[] = []
  for (const item of items) {
    const described = describe(item.label)
    if (!described) continue
    const last = lines.at(-1)
    if (last && last.label === described.label && last.tool === described.tool) {
      last.count += 1
      if (item.detail) last.details.push(item.detail)
      continue
    }
    lines.push({
      key: item.sequence,
      ...described,
      count: 1,
      details: item.detail ? [item.detail] : [],
      occurredAt: item.occurredAt,
    })
  }
  return lines
}
