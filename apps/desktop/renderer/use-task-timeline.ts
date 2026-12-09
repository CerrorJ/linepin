import { useCallback, useEffect, useRef, useState } from 'react'
import {
  taskTimelinePageSchema,
  type TaskTimelinePage,
} from '@weftpilot/agent-team-kernel/protocol'
import { workflow } from './desktop-api'

export const useTaskTimeline = (taskId: string) => {
  const [page, setPage] = useState<TaskTimelinePage>()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [addedSequence, setAddedSequence] = useState<number>()
  const active = useRef(true)
  const pending = useRef(false)
  const load = useCallback(
    async (before?: number) => {
      if (pending.current) return
      pending.current = true
      setLoading(true)
      setError('')
      try {
        const response = taskTimelinePageSchema.parse(
          await workflow().taskTimeline({ taskId, ...(before ? { before } : {}) }),
        )
        if (active.current) {
          setAddedSequence(before ? response.events[0]?.sequence : undefined)
          setPage((current) =>
            before && current
              ? { ...response, events: [...current.events, ...response.events] }
              : response,
          )
        }
      } catch {
        if (active.current) setError('读取团队时间线失败')
      } finally {
        pending.current = false
        if (active.current) setLoading(false)
      }
    },
    [taskId],
  )
  useEffect(() => {
    active.current = true
    void load()
    return () => {
      active.current = false
    }
  }, [load])
  return { page, loading, error, load, addedSequence }
}
