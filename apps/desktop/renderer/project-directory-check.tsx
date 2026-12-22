import type { FormEvent } from 'react'
import type { Project, ProjectInspection } from '@linepin/agent-team-kernel/protocol'
import type { WorkspaceActions } from './use-workspace'
import { useI18n } from './preferences'
import { useProjectInspection } from './use-project-inspection'
import './owner-confirmation.css'

type Directory = NonNullable<ProjectInspection['directory']>
type Identity = Extract<Directory, { current: unknown }>['current']

/** 执行被目录变化拦下时原位核对；确认后由调用方重新做执行前检查。 */
export const DirectoryBlocker = ({
  project,
  actions,
  confirmed,
}: {
  project: Project
  actions: WorkspaceActions
  confirmed: () => void
}) => {
  const { t } = useI18n()
  const { state } = useProjectInspection(project)
  if (state.status === 'loading') return <p role="status">{t('正在检查项目文件夹…')}</p>
  if (state.status === 'error') return <p role="alert">{t(state.message)}</p>
  return (
    <DirectoryCheck
      project={project}
      report={state.report}
      actions={actions}
      confirmed={confirmed}
    />
  )
}

/** 目录与登记一致时不显示任何内容；确认提交的正是界面上看到的那个位置。 */
export const DirectoryCheck = ({
  project,
  report,
  actions,
  confirmed,
}: {
  project: Project
  report: ProjectInspection
  actions: WorkspaceActions
  confirmed: (identity: Identity) => void
}) => {
  const { t } = useI18n()
  const { directory } = report
  if (!directory || directory.state === 'matched') return null
  if (directory.state === 'unavailable') return <p role="alert">{t(directory.code)}</p>
  const { current } = directory
  const moved = current.realPath !== project.repositoryPath
  const text = directoryText(directory.state, moved)
  // 作为表单提交，设置对话框据此显示本次操作的错误。
  const confirm = async (event: FormEvent) => {
    event.preventDefault()
    const receipt = await actions.execute({
      type: 'project.confirmDirectory',
      projectId: project.id,
      expectedVersion: report.projectVersion,
      expectedIdentity: current,
    })
    if (receipt) confirmed(current)
  }
  return (
    <section className="owner-confirmation directory-check" aria-label={t('确认项目文件夹')}>
      <h3>{t(text.title)}</h3>
      <p>{t(text.detail)}</p>
      <DirectoryFacts
        registered={project.repositoryPath}
        actual={moved ? current.realPath : undefined}
      />
      <form onSubmit={(event) => void confirm(event)}>
        <button disabled={actions.busy}>{t('确认使用此文件夹')}</button>
      </form>
    </section>
  )
}

/** 路径没变但文件夹换了一个时，单独说明；否则两行相同的路径看不出差别。 */
const directoryText = (state: 'changed' | 'unrecorded', moved: boolean) => {
  if (state === 'unrecorded')
    return {
      title: '请确认项目文件夹位置',
      detail: '这个项目登记时还没有记录文件夹身份。确认后，文件夹被替换时会先提醒你。',
    }
  if (!moved)
    return {
      title: '项目文件夹已被替换',
      detail: '这个路径下现在是另一个文件夹。确认后，执行会直接改动其中的文件。',
    }
  return {
    title: '项目文件夹已指向其他位置',
    detail: '原文件夹可能被移动、替换或改成了链接。确认后，执行会直接改动下面这个文件夹。',
  }
}

const DirectoryFacts = ({
  registered,
  actual,
}: {
  registered: string
  actual: string | undefined
}) => {
  const { t } = useI18n()
  return (
    <dl>
      <dt>{t('登记路径')}</dt>
      <dd className="code">{registered}</dd>
      {actual && (
        <>
          <dt>{t('实际位置')}</dt>
          <dd className="code">{actual}</dd>
        </>
      )}
    </dl>
  )
}
