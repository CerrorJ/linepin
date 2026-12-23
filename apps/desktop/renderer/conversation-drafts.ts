import { useState } from 'react'
import { emptyExecutorDraft, type ExecutorDraft } from './executor-choice'
import type { HistoryChoice } from './history-session'

export interface Draft extends ExecutorDraft {
  goal: string
  /** 仅团队使用：给负责人的分工说明，可不填。 */
  guidance: string
  /** 要接着继续的 CLI 历史会话；只对选它时的 CLI 有效。 */
  history?: HistoryChoice | undefined
}

const emptyDraft: Draft = { goal: '', guidance: '', ...emptyExecutorDraft }

/** 草稿只存当前窗口内存，以项目 ID 隔离。同名目录和同名项目也不能共用。 */
export const useConversationDrafts = () => {
  const [drafts, setDrafts] = useState<Record<string, Draft>>({})
  return {
    read: (id: string) => drafts[id] ?? emptyDraft,
    write: (id: string, patch: Partial<Draft>) =>
      setDrafts((current) => ({
        ...current,
        [id]: { ...(current[id] ?? emptyDraft), ...patch },
      })),
  }
}
export type DraftStore = ReturnType<typeof useConversationDrafts>
