import { randomUUID } from 'node:crypto'
import { writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { KernelOptions } from '@linepin/agent-team-kernel/kernel'

type Execute = NonNullable<KernelOptions['execute']>
type Result = Awaited<ReturnType<Execute>>

const dispatch = (input: Record<string, unknown>): Result => ({
  answer: '',
  sessionId: 'controlled-lead',
  toolCalls: [{ toolUseId: randomUUID(), toolName: 'mcp__agent_team__dispatch_task', input }],
})

const question: Result = {
  answer: '',
  sessionId: 'controlled-member',
  humanRequest: {
    kind: 'clarification',
    request: {
      title: '确认读者',
      intro: '不同读者写法不同。',
      questions: [
        {
          id: 'audience',
          prompt: '这份说明写给谁看？',
          options: [
            { id: 'user', label: '普通用户' },
            { id: 'developer', label: '开发者' },
          ],
        },
      ],
    },
  },
}

/** 按执行顺序给出模型输出：负责人派活 → 成员交回 → 负责人派人复核 → 复核交回 → 负责人汇总。 */
export const teamLeadSteps = ({
  asking = false,
  file,
}: {
  asking?: boolean
  /** 成员首次执行时写入的文件，用于核对团队改动的合并。 */
  file?: string
}): Execute => {
  const draft = dispatch({
    target: 'reviewer',
    objective: '起草说明',
    instruction: '写一份简短说明，交回全文。',
  })
  const steps: Result[] = asking
    ? [draft, question]
    : [
        draft,
        { answer: 'CONTROLLED_MEMBER_DRAFT', sessionId: 'controlled-draft' },
        dispatch({
          target: 'reviewer',
          objective: '复核说明',
          instruction: '核对说明是否完整。',
          review: true,
        }),
        { answer: 'CONTROLLED_MEMBER_REVIEW', sessionId: 'controlled-review' },
        { answer: 'CONTROLLED_LEAD_SUMMARY', sessionId: 'controlled-lead' },
      ]
  let calls = 0
  return async ({ cwd }) => {
    const step = steps[calls++]
    if (file && calls === 2) await writeFile(join(cwd, file), 'CONTROLLED_MEMBER_CHANGE\n')
    if (!step) throw new Error('CONTROLLED_TEAM_STEP_MISSING')
    return step
  }
}
