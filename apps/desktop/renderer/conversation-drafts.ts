import { useState } from 'react'

export interface Draft {
  goal: string
  executor: string
}

/** 草稿只存当前窗口内存，以项目 ID 隔离。同名目录和同名项目也不能共用。 */
export const useConversationDrafts = () => {
  const [drafts, setDrafts] = useState<Record<string, Draft>>({})
  return {
    read: (id: string) => drafts[id] ?? { goal: '', executor: '' },
    write: (id: string, value: Draft) => setDrafts((current) => ({ ...current, [id]: value })),
  }
}
export type DraftStore = ReturnType<typeof useConversationDrafts>
