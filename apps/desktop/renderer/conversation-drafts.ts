import { useEffect, useState } from 'react'
import type { Attachment } from '@linepin/agent-team-kernel/protocol'
import { readStoredDrafts, storeDrafts } from './draft-storage'
import { emptyExecutorDraft, type ExecutorDraft } from './executor-choice'
import type { HistoryChoice } from './history-session'

export interface Draft extends ExecutorDraft {
  goal: string
  /** 仅团队使用：给负责人的分工说明，可不填。 */
  guidance: string
  /** 要接着继续的 CLI 历史会话；只对选它时的 CLI 有效。 */
  history?: HistoryChoice | undefined
  attachments: Attachment[]
}

export const emptyDraft: Draft = {
  goal: '',
  guidance: '',
  attachments: [],
  ...emptyExecutorDraft,
}

/**
 * 草稿以项目 ID 隔离，同名目录和同名项目也不能共用。
 * 文字与附件保存在本机，重启后还在；执行者的选择每次重新开始，避免指向已删除的角色。
 */
export const useConversationDrafts = () => {
  const [drafts, setDrafts] = useState<Record<string, Draft>>(initialDrafts)
  useEffect(() => {
    // 逐字写入没有必要，停顿后保存一次。
    const timer = setTimeout(() => storeDrafts(drafts), 300)
    return () => clearTimeout(timer)
  }, [drafts])
  return {
    read: (id: string) => drafts[id] ?? emptyDraft,
    write: (id: string, patch: Partial<Draft>) =>
      setDrafts((current) => ({
        ...current,
        [id]: { ...(current[id] ?? emptyDraft), ...patch },
      })),
    attach: (id: string, update: (current: Attachment[]) => Attachment[]) =>
      setDrafts((current) => {
        const draft = current[id] ?? emptyDraft
        return { ...current, [id]: { ...draft, attachments: update(draft.attachments) } }
      }),
  }
}

const initialDrafts = (): Record<string, Draft> =>
  Object.fromEntries(
    Object.entries(readStoredDrafts()).map(([id, stored]) => [id, { ...emptyDraft, ...stored }]),
  )

export type DraftStore = ReturnType<typeof useConversationDrafts>
