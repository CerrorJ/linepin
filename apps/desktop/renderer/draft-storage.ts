import { attachmentListSchema, type Attachment } from '@linepin/agent-team-kernel/protocol'
import { z } from 'zod'

const key = 'weftpilot.conversation-drafts'

const storedSchema = z.record(
  z.string().max(100),
  z
    .object({
      goal: z.string().max(20_000),
      guidance: z.string().max(8000),
      attachments: attachmentListSchema,
    })
    .strict(),
)

type StoredDrafts = z.infer<typeof storedSchema>

/** 损坏或旧格式的内容直接忽略，不能影响打开应用。 */
export const readStoredDrafts = (): StoredDrafts => {
  try {
    return storedSchema.safeParse(JSON.parse(localStorage.getItem(key) ?? '{}')).data ?? {}
  } catch {
    return {}
  }
}

export const storeDrafts = (
  drafts: Record<string, { goal: string; guidance: string; attachments: Attachment[] }>,
): void => {
  const filled = Object.entries(drafts).flatMap(([id, { goal, guidance, attachments }]) =>
    goal || guidance || attachments.length ? [[id, { goal, guidance, attachments }] as const] : [],
  )
  try {
    if (filled.length) localStorage.setItem(key, JSON.stringify(Object.fromEntries(filled)))
    else localStorage.removeItem(key)
  } catch {
    /* 存储不可用时草稿仍留在本次窗口里。 */
  }
}
