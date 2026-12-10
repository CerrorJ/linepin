import { useEffect, useRef, useState } from 'react'
import type { TeamVersion } from '@weftpilot/agent-team-kernel/protocol'
import {
  parseProjectFolder,
  type ProjectFolder,
} from '../../../packages/kernel-client/project-selection'
import { latestVersions } from './object-versions'
import { ProjectContextFields, projectFormContext } from './project-context-fields'
import type { WorkspaceActions } from './use-workspace'
import { useI18n } from './preferences'
import { CreateDialog } from './create-dialog'
import { CreationMark } from './creation-mark'
import { formText, TextField } from './form-fields'
import { workflow } from './desktop-api'

interface Context {
  actions: WorkspaceActions
  created: (id: string) => void
  teams: TeamVersion[]
}

export const ProjectCreate = ({ actions, created, teams }: Context) => (
  <CreateDialog title="新建项目" triggerIcon={<CreationMark />} error={actions.error} closeIcon>
    {(close, resetError) => (
      <ProjectCreateForm
        actions={actions}
        teams={teams}
        cancel={close}
        resetError={resetError}
        created={(id) => {
          close()
          created(id)
        }}
      />
    )}
  </CreateDialog>
)

const ProjectCreateForm = ({
  actions,
  created,
  teams,
  cancel,
  resetError,
}: Context & { cancel: () => void; resetError: () => void }) => {
  const { t } = useI18n()
  const source = useProjectFolder(resetError)
  const [basisTeams] = useState(() => latestVersions(teams))
  const submit = useProjectCreation({ actions, created, folder: source.folder })
  return (
    <form className="project-create-form" onSubmit={(event) => void submit(event)}>
      <label>
        {t('项目名称')}
        <input
          name="name"
          required
          value={source.name}
          maxLength={200}
          onChange={(event) => source.setName(event.target.value)}
        />
      </label>
      <ProjectFolderField source={source} disabled={actions.busy} />
      <ProjectOptions folder={source.folder} teams={basisTeams} />
      <div className="project-create-actions">
        <button type="button" onClick={cancel}>
          {t('取消')}
        </button>
        <button className="primary" disabled={source.picking || actions.busy || !source.folder}>
          {t(actions.busy ? '正在添加项目…' : '创建项目')}
        </button>
      </div>
    </form>
  )
}

const ProjectOptions = ({
  folder,
  teams,
}: {
  folder: ProjectFolder | undefined
  teams: TeamVersion[]
}) => {
  const { t } = useI18n()
  const details = useRef<HTMLDetailsElement>(null)
  useEffect(() => {
    if (folder && !folder.defaultBranch && details.current) details.current.open = true
  }, [folder])
  return (
    <details ref={details}>
      <summary>{t('可选设置')}</summary>
      <TextField
        key={folder?.ticket}
        label={t('默认分支')}
        name="branch"
        value={folder?.defaultBranch ?? ''}
        optional={Boolean(folder?.defaultBranch)}
      />
      <ProjectContextFields teams={teams} />
    </details>
  )
}

const useProjectFolder = (resetError: () => void) => {
  const { language } = useI18n()
  const [folder, setFolder] = useState<ProjectFolder>()
  const [name, setName] = useState('')
  const [error, setError] = useState('')
  const [picking, setPicking] = useState(false)
  const choose = async () => {
    setError('')
    resetError()
    setPicking(true)
    try {
      const selected = parseProjectFolder(await workflow().selectProjectFolder(language))
      if (!selected) return
      setName((value) =>
        !value.trim() || value === folder?.name ? selected.name.slice(0, 200) : value,
      )
      setFolder(selected)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : '操作未完成')
    } finally {
      setPicking(false)
    }
  }
  return { folder, name, setName, error, choose, picking }
}

const ProjectFolderField = ({
  source,
  disabled,
}: {
  source: ReturnType<typeof useProjectFolder>
  disabled: boolean
}) => {
  const { t } = useI18n()
  const folder = source.folder
  return (
    <section className="project-folder-field" aria-label={t('仓库文件夹')}>
      <div className="project-folder-heading">
        <strong>{t('仓库文件夹')}</strong>
        <button
          type="button"
          disabled={disabled || source.picking}
          onClick={() => void source.choose()}
        >
          {t(folder ? '更换文件夹' : '选择文件夹')}
        </button>
      </div>
      {folder ? (
        <div className="project-folder-path">
          <code>{folder.directory}</code>
          <small>
            {t('当前分支')} · {folder.currentBranch ?? t('分离 HEAD')}
          </small>
        </div>
      ) : (
        <p>{t('选择本机已有的 Git 仓库。')}</p>
      )}
      {source.error && <p role="alert">{t(source.error)}</p>}
    </section>
  )
}

const useProjectCreation = ({
  actions,
  created,
  folder,
}: Pick<Context, 'actions' | 'created'> & { folder: ProjectFolder | undefined }) => {
  const submitting = useRef(false)
  return async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (submitting.current || !folder) return
    const form = event.currentTarget
    const values = new FormData(form)
    submitting.current = true
    try {
      const result = await actions.createProject({
        ticket: folder.ticket,
        name: formText(values, 'name'),
        defaultBranch: formText(values, 'branch') || folder.defaultBranch,
        ...projectFormContext(values),
      })
      if (result && form.isConnected) created(result.id)
    } finally {
      submitting.current = false
    }
  }
}
