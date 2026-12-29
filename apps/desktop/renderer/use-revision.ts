import { useRef, useState, type FormEvent } from 'react'
import {
  taskSupplementLength,
  type Task,
  type WorkspaceSnapshot,
} from '@linepin/agent-team-kernel/protocol'
import type { WorkspaceActions } from './use-workspace'
import { deliveryReviewView, taskRuns } from './task-run-history'
import { useLaunchRequests } from './launch-requests'
import { useReviewNotes } from './review-notes'
import { reviewReason } from './review-notes-text'

/** 与内核的退回理由上限一致。 */
const reasonLimit = 20_000

/** 退回理由由内核写入新 Run 的反馈快照；回执确认后才登记重新执行意图。 */
export const useRevision = (task: Task, state: WorkspaceSnapshot, actions: WorkspaceActions) => {
  const launches = useLaunchRequests()
  const [text, setText] = useState('')
  const [status, setStatus] = useState('')
  const pending = useRef(false)
  const run = taskRuns(state, task.id).at(-1)
  const delivery = run ? deliveryReviewView(state, run).delivery : undefined
  const store = useReviewNotes()
  const notes = run ? store.read(run.id) : []
  const reason = reviewReason(text, notes)
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!reason || !run || !delivery || pending.current || actions.busy) return
    if (reason.length > reasonLimit) return setStatus('意见太长，请精简后再提交。')
    pending.current = true
    try {
      const receipt = await actions.execute({
        type: 'delivery.accept',
        deliveryId: delivery.id,
        expectedTaskVersion: task.version,
        decision: 'returned',
        reason,
      })
      if (!receipt) return setStatus('提交未确认，输入已保留')
      setText('')
      store.clear(run.id)
      setStatus('')
      launches.request(task.id)
    } finally {
      pending.current = false
    }
  }
  /** 退回记录不能带附件；有附件时作为一条新消息发送，内核同样会让对话接着执行。 */
  const submitWithFiles = async (
    event: FormEvent<HTMLFormElement>,
    send: (content: string) => Promise<boolean>,
  ) => {
    event.preventDefault()
    if (!reason || !run) return
    if (reason.length > taskSupplementLength) return setStatus('意见太长，请精简后再提交。')
    if (!(await send(reason))) return setStatus('提交未确认，输入已保留')
    setText('')
    setStatus('')
    store.clear(run.id)
  }
  return {
    ...{ text, setText, status, submit, submitWithFiles },
    canSave: Boolean(reason),
    notes: notes.length,
  }
}
