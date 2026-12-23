import { useEffect, useRef, useState, type FormEvent } from 'react'
import {
  taskSupplementLimit,
  type Task,
  type WorkspaceSnapshot,
} from '@linepin/agent-team-kernel/protocol'
import type { ComposerMode } from './composer-mode'
import {
  conversationCli,
  engineModel,
  roleDefaultModel,
  savedModelChoice,
  type EngineModel,
  type ModelChoice,
} from './conversation-engine'
import { useLaunchRequests } from './launch-requests'
import { latestVersions } from './object-versions'
import type { WorkspaceActions } from './use-workspace'

interface InputContext {
  task: Task
  state: WorkspaceSnapshot
  actions: WorkspaceActions
  mode: ComposerMode
}

/** 发送消息与改选模型共用一次提交；CLI 随对话固定，不在这里改变。 */
export const useTaskRunInput = (context: InputContext) => {
  const { task, actions, mode } = context
  const launches = useLaunchRequests()
  const [text, setText] = useState('')
  const [status, setStatus] = useState('')
  const model = useConversationModel(context)
  const supplement = useSupplement(task)
  const message = supplement.full ? '' : text.trim()
  // 已完成的对话只能由新消息重新开始，单独改模型没有可执行的内容。
  const canSave = Boolean(message) || (model.changed && task.status !== 'done')
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!canSave || actions.busy) return
    const entry = message ? supplement.entry(message) : undefined
    const receipt = await actions.execute({
      type: 'task.updateRunInput',
      taskId: task.id,
      expectedVersion: task.version,
      ...(entry ? { supplement: entry } : {}),
      ...(model.changed ? { model: model.selection } : {}),
    })
    if (!receipt) return setStatus('保存未确认，输入已保留')
    supplement.settle(entry?.id)
    setText('')
    model.reset()
    setStatus(savedStatus[mode])
    // 上次执行已结束时发送即继续；只改模型不替用户启动执行。
    if (mode === 'continue' && entry) launches.request(task.id)
  }
  return { ...model, text, setText, full: supplement.full, status, submit, canSave }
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
  const cli = conversationCli(state, task, role)
  const fallback = cli && roleDefaultModel(role, cli)
  const saved = savedModelChoice(task, fallback)
  const choice = draft ?? saved
  const changed = choice.model !== saved.model || choice.effort !== saved.effort
  const selection: EngineModel | null = engineModel(choice, fallback) ?? null
  return {
    cli,
    fallback,
    choice,
    changed,
    selection,
    setChoice: setDraft,
    reset: () => setDraft(undefined),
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
