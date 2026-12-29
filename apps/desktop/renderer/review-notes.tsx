import { createContext, useContext, useMemo, useState, type ReactNode } from 'react'

export interface ReviewNote {
  id: string
  path: string
  /** 差异中的行序号，用来把意见放回原来的位置。 */
  row: number
  line: number | undefined
  removed: boolean
  code: string
  text: string
}

interface ReviewNotes {
  read: (runId: string) => ReviewNote[]
  add: (runId: string, note: Omit<ReviewNote, 'id'>) => void
  remove: (runId: string, id: string) => void
  clear: (runId: string) => void
}

const Context = createContext<ReviewNotes | null>(null)
const none: ReviewNote[] = []

/** 行评论先留在本窗口，随“要求修改”一次提交；按执行区分，新一轮改动不会带上旧意见。 */
export const ReviewNotesProvider = ({ children }: { children: ReactNode }) => {
  const [notes, setNotes] = useState<Record<string, ReviewNote[]>>({})
  const value = useMemo<ReviewNotes>(() => {
    const change = (runId: string, next: (current: ReviewNote[]) => ReviewNote[]) =>
      setNotes((current) => ({ ...current, [runId]: next(current[runId] ?? none) }))
    return {
      read: (runId) => notes[runId] ?? none,
      add: (runId, note) =>
        change(runId, (current) => [...current, { ...note, id: crypto.randomUUID() }]),
      remove: (runId, id) => change(runId, (current) => current.filter((note) => note.id !== id)),
      clear: (runId) => change(runId, () => none),
    }
  }, [notes])
  return <Context.Provider value={value}>{children}</Context.Provider>
}

export const useReviewNotes = (): ReviewNotes => {
  const context = useContext(Context)
  if (!context) throw new Error('REVIEW_NOTES_PROVIDER_MISSING')
  return context
}
