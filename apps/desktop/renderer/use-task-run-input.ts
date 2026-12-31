import { useEffect, useRef, useState, type FormEvent } from 'react'
import {
  taskSupplementLimit,
  taskSupplementLength,
  type Attachment,
  type Task,
  type WorkspaceSnapshot,
} from '@linepin/agent-team-kernel/protocol'
import type { ComposerMode } from './composer-mode'
import {
  conversationCli,
  defaultModelChoice,
  engineModel,
  roleDefaultModel,
  savedModelChoice,
  type EngineModel,
  type ModelChoice,
} from './conversation-engine'
import type { ExecutorCli } from './default-executors'
import { useReviewNotes } from './review-notes'
import { reviewReason } from './review-notes-text'
import { latestTaskRun } from './task-display'
import { useAttachments } from './use-attachments'
import { useLaunchRequests } from './launch-requests'
import { latestVersions } from './object-versions'
import type { WorkspaceActions } from './use-workspace'

interface InputContext {
  task: Task
  state: WorkspaceSnapshot
  actions: WorkspaceActions
  mode: ComposerMode
}

/** 发送消息与改选模型共用一次提交；切换 CLI 必须与新消息一并保存。 */
export const useTaskRunInput = (context: InputContext) => {
  const { task, actions, mode } = context
  const launches = useLaunchRequests()
  const [text, setText] = useState('')
  const [status, setStatus] = useState('')
  const model = useConversationModel(context)
  const supplement = useSupplement(task)
  const [files, setFiles] = useState<Attachment[]>([])
  const attachments = useAttachments(files, setFiles, !supplement.full)
  const review = useTeamFeedback(context)
  const message = supplement.full ? '' : reviewReason(text, review.notes)
  // 已完成的对话只能由新消息重新开始，单独改模型没有可执行的内容。
  const canSave = Boolean(message) || model.canUpdate
  /** content 缺省为输入框里的文字；带附件的修改意见由调用方拼好后传入。 */
  const send = async (content = message): Promise<boolean> => {
    if (actions.busy || attachments.uploading) return false
    if (content.length > taskSupplementLength) {
      setStatus('请先精简消息和行评论，再发送。')
      return false
    }
    const entry = content ? supplement.entry(content) : undefined
    const receipt = await actions.execute({
      type: 'task.updateRunInput',
      taskId: task.id,
      expectedVersion: task.version,
      ...withFiles(entry, files),
      ...model.update,
    })
    if (!receipt) {
      setStatus('保存未确认，输入已保留')
      return false
    }
    review.clear()
    supplement.settle(entry?.id)
    setText('')
    setFiles([])
    model.reset()
    setStatus(savedStatus[mode])
    // 上次执行已结束时发送即继续；只改模型不替用户启动执行。
    if (startsRun[mode] && entry) launches.request(task.id)
    return true
  }
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (canSave) await send()
  }
  return {
    ...model,
    notes: review.notes.length,
    ...{ text, setText, attachments, full: supplement.full, status, submit, send, canSave },
  }
}

const withFiles = (entry: { id: string; text: string } | undefined, files: Attachment[]) =>
  entry ? { supplement: { ...entry, attachmentIds: files.map((file) => file.id) } } : {}

/** 上次执行已结束的两种情况，新消息会立即开始下一次执行。 */
const startsRun: Record<ComposerMode, boolean> = {
  revise: true,
  continue: true,
  team: false,
  queue: false,
}

const savedStatus: Record<ComposerMode, string> = {
  revise: '',
  continue: '',
  team: '已发给负责人，下次接手时处理',
  queue: '已保存给下次执行',
}

/** 未保存的模型选择；与任务已保存的选择比较，判断是否需要提交。 */
const useConversationModel = ({ task, state }: InputContext) => {
  const [draft, setDraft] = useState<ModelChoice>()
  const role = latestVersions(state.roles).find((item) => item.id === task.roleId)
  const [target, setTarget] = useState<ExecutorCli>()
  const current = conversationCli(state, task, role)
  const cli = target ?? current
  const switching = cli !== current
  const fallback = cli && roleDefaultModel(role, cli)
  const saved = switching ? defaultModelChoice : savedModelChoice(task, fallback)
  const choice = draft ?? saved
  const selection: EngineModel | null = engineModel(choice, fallback) ?? null
  const changeCli = (next?: ExecutorCli) => {
    setTarget(next)
    setDraft(undefined)
  }
  const changed = switching || modelChanged(choice, saved)
  return {
    canUpdate: canUpdateModel(changed, switching, task),
    update: { ...(switching ? { cli } : {}), ...(changed ? { model: selection } : {}) },
    current,
    cli,
    switching,
    changeCli,
    fallback,
    choice,
    selection,
    changed,
    setChoice: setDraft,
    reset: () => changeCli(),
  }
}

/** 同一段文字重试时沿用原消息 ID，回执丢失也不会保存两份；保存后把新消息带入视口。 */
const useSupplement = (task: Task) => {
  const [savedId, setSavedId] = useState('')
  const pending = useRef<{ id: string; text: string } | undefined>(undefined)
  const persisted = task.supplements?.some((note) => note.id === savedId)
  useEffect(() => {
    if (persisted)
      document.getElementById(`task-supplement-${savedId}`)?.scrollIntoView({ block: 'nearest' })
  }, [persisted, savedId])
  return {
    full: (task.supplements?.length ?? 0) >= taskSupplementLimit,
    entry: (text: string) => {
      if (pending.current?.text !== text) pending.current = { id: crypto.randomUUID(), text }
      return pending.current
    },
    settle: (id: string | undefined) => {
      pending.current = undefined
      if (id) setSavedId(id)
    },
  }
}

const useTeamFeedback = ({ task, state }: InputContext) => {
  const store = useReviewNotes()
  const id =
    task.collaboration && task.status === 'done'
      ? latestTaskRun(state.runs, task.id)?.id
      : undefined
  return {
    notes: id ? store.read(id) : [],
    clear: () => {
      if (id) store.clear(id)
    },
  }
}

const modelChanged = (choice: ModelChoice, saved: ModelChoice) =>
  choice.model !== saved.model || choice.effort !== saved.effort
const canUpdateModel = (changed: boolean, switching: boolean, task: Task) =>
  changed && !switching && task.status !== 'done'
