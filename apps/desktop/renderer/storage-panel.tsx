import { useCallback, useEffect, useState } from 'react'
import { workspaceStorageSchema, type WorkspaceStorage } from '@linepin/agent-team-kernel/protocol'
import { byteText } from './byte-text'
import { workflow } from './desktop-api'
import { projectLabel } from './direct-workspace'
import { useI18n } from './preferences'
import type { WorkspaceActions } from './use-workspace'
import './storage-panel.css'

type StorageItem = WorkspaceStorage['items'][number]

const useStorage = () => {
  const [items, setItems] = useState<StorageItem[]>()
  const [error, setError] = useState('')
  const refresh = useCallback(async () => {
    try {
      setItems(workspaceStorageSchema.parse(await workflow().storage()).items)
      setError('')
    } catch {
      setError('没有读到占用情况，请重试。')
    }
  }, [])
  useEffect(() => void refresh(), [refresh])
  return { items, error, refresh }
}

/** 每段对话的隔离目录会一直保留以便继续；这里由用户决定清理哪些。 */
export const StoragePanel = ({ actions }: { actions: WorkspaceActions }) => {
  const { t } = useI18n()
  const { items, error, refresh } = useStorage()
  const [releasing, setReleasing] = useState(false)
  const release = async (targets: StorageItem[]) => {
    setReleasing(true)
    for (const item of targets) {
      const task = actions.state?.tasks.find((entry) => entry.id === item.taskId)
      const receipt =
        task &&
        (await actions.execute({
          type: 'task.releaseWorkspace',
          taskId: task.id,
          expectedVersion: task.version,
        }))
      if (!receipt) break
    }
    await refresh()
    setReleasing(false)
  }
  return (
    <section className="setup-section storage-panel" aria-labelledby="storage-heading">
      <h2 id="storage-heading">{t('对话占用的磁盘空间')}</h2>
      <p>
        {t(
          '每段对话在自己的目录里修改代码。清理会删除该目录，包括安装的依赖和构建产物；改动保存在执行分支，之后仍可继续对话或合并。',
        )}
      </p>
      {error && <p role="alert">{t(error)}</p>}
      {actions.error && <p role="alert">{t(actions.error)}</p>}
      {!items && !error && <p role="status">{t('正在统计…')}</p>}
      {items && (
        <StorageList
          items={items}
          actions={actions}
          busy={releasing || actions.busy}
          release={(targets) => void release(targets)}
        />
      )}
    </section>
  )
}

const StorageList = ({
  items,
  actions,
  busy,
  release,
}: {
  items: StorageItem[]
  actions: WorkspaceActions
  busy: boolean
  release: (items: StorageItem[]) => void
}) => {
  const { t } = useI18n()
  if (!items.length) return <p className="muted">{t('没有需要清理的目录。')}</p>
  const merged = items.filter((item) => item.releasable && item.merged)
  const total = items.reduce((sum, item) => sum + item.bytes, 0)
  return (
    <>
      <div className="storage-total">
        <strong>{byteText(total)}</strong>
        {merged.length > 1 && (
          <button type="button" disabled={busy} onClick={() => release(merged)}>
            {t('清理 N 个已合并的').replace('N', String(merged.length))}
          </button>
        )}
      </div>
      <ul>
        {items.map((item) => (
          <li key={item.taskId}>
            <StorageRow item={item} project={projectName(actions, item, t)} />
            <button
              type="button"
              aria-label={`${t('清理')} · ${item.title}`}
              title={item.releasable ? undefined : t('对话完成后才能清理')}
              disabled={busy || !item.releasable}
              onClick={() => release([item])}
            >
              {t('清理')}
            </button>
          </li>
        ))}
      </ul>
    </>
  )
}

const StorageRow = ({ item, project }: { item: StorageItem; project: string | undefined }) => {
  const { t } = useI18n()
  const state = item.merged ? '已合并' : item.releasable ? '未合并' : '进行中'
  return (
    <div>
      <strong>{item.title}</strong>
      <small>
        {[project, t(state), `${item.partial ? '≥ ' : ''}${byteText(item.bytes)}`]
          .filter(Boolean)
          .join(' · ')}
      </small>
    </div>
  )
}

const projectName = ({ state }: WorkspaceActions, item: StorageItem, t: (text: string) => string) =>
  projectLabel(
    state?.projects.find((project) => project.id === item.projectId),
    t,
  )
