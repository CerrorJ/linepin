import { useState } from 'react'
import {
  projectFilesSchema,
  taskSupplementLength,
  type WorkspaceSnapshot,
  type Task,
} from '@linepin/agent-team-kernel/protocol'
import { CreateDialog } from './create-dialog'
import { workflow } from './desktop-api'
import { useI18n } from './preferences'
import { PullPanel } from './pull-panel'

interface Context {
  state: WorkspaceSnapshot
  projectId: string
  task?: Task
  value: string
  change: (value: string) => void
}

/** 引用以可编辑文字进入草稿；只显示同项目的顶层对话，绝不隐式发送。 */
export const ContextPicker = (props: Context) => {
  const project = props.state.projects.find((p) => p.id === props.projectId)
  if (!project) return null
  return (
    <CreateDialog title="引用上下文" error="" primary={false} quiet trigger="@ 引用">
      {(close) => <PickerBody {...props} close={close} />}
    </CreateDialog>
  )
}

const PickerBody = ({
  state,
  task,
  projectId,
  value,
  change,
  close,
}: Context & { close: () => void }) => {
  const { t } = useI18n()
  const [filter, setFilter] = useState('')
  const [error, setError] = useState('')
  const matches = (text: string) => text.toLowerCase().includes(filter.trim().toLowerCase())
  const insert = (text: string) => {
    const next = [value, text].filter(Boolean).join('\n')
    if (next.length > (task ? taskSupplementLength : 20000))
      return setError('引用后内容过长，请先精简。')
    change(next)
    close()
  }
  return (
    <div
      className="context-picker"
      onKeyDown={(event) => {
        if (event.key === 'Enter' && event.target instanceof HTMLInputElement)
          event.preventDefault()
      }}
    >
      <input
        type="search"
        aria-label={t('筛选引用')}
        placeholder={t('筛选引用')}
        value={filter}
        onChange={(e) => setFilter(e.target.value)}
      />
      {error && <p role="alert">{t(error)}</p>}
      {state.projects.find((p) => p.id === projectId)?.gitAtRegistration && (
        <FileReferences projectId={projectId} matches={matches} insert={insert} />
      )}
      <h3>{t('同项目对话')}</h3>
      <ThreadReferences
        state={state}
        projectId={projectId}
        current={task?.id}
        matches={matches}
        insert={insert}
      />
      {task && <PullPanel state={state} task={task} insert={insert} />}
    </div>
  )
}

const ThreadReferences = ({
  state,
  projectId,
  current,
  matches,
  insert,
}: Pick<Context, 'state' | 'projectId'> & {
  current: string | undefined
  matches: (text: string) => boolean
  insert: (text: string) => void
}) => {
  const { t } = useI18n()
  const tasks = state.tasks
    .filter(
      (item) =>
        item.projectId === projectId &&
        item.id !== current &&
        !item.parentTaskId &&
        !item.archivedAt &&
        item.purpose !== 'role_trial' &&
        matches(item.title),
    )
    .reverse()
  return (
    <>
      {!tasks.length && <small>{t('没有匹配的对话')}</small>}
      {tasks.slice(0, 30).map((task) => {
        const last = state.deliveries.filter((d) => d.taskId === task.id).at(-1)
        const content = last?.answer || task.goal
        const quote = content.length > 1600 ? content.slice(0, 1600) + '…' : content
        return (
          <details key={task.id}>
            <summary>{task.title}</summary>
            <p>{quote}</p>
            <button
              type="button"
              onClick={() => insert(t('引用对话（仅作参考）') + ' · ' + task.title + '\n' + quote)}
            >
              {t('插入摘录')}
            </button>
          </details>
        )
      })}
    </>
  )
}

const FileReferences = ({
  projectId,
  matches,
  insert,
}: {
  projectId: string
  matches: (text: string) => boolean
  insert: (text: string) => void
}) => {
  const { t } = useI18n()
  const [files, setFiles] = useState<string[]>()
  const [notice, setNotice] = useState('')
  const load = async () => {
    setNotice('正在读取项目文件…')
    try {
      const result = projectFilesSchema.parse(await workflow().projectFiles(projectId))
      setFiles(result.files)
      setNotice(result.truncated ? '仅列出前 30000 个跟踪文件。' : '')
    } catch {
      setNotice('无法列出 Git 跟踪文件。')
    }
  }
  return (
    <>
      <button type="button" onClick={() => void load()}>
        {t('项目文件')}
      </button>
      {notice && <p role="status">{t(notice)}</p>}
      {files
        ?.filter(matches)
        .slice(0, 40)
        .map((file) => (
          <button key={file} type="button" onClick={() => insert('@' + JSON.stringify(file))}>
            {file}
          </button>
        ))}
    </>
  )
}
