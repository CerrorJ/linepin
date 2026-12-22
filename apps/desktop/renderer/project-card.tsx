import type { Project, WorkspaceSnapshot } from '@linepin/agent-team-kernel/protocol'
import { useI18n } from './preferences'
import { Icon } from './icon'
import { taskGroups } from './task-views'
import { latestVersions } from './object-versions'

export const ProjectCard = ({
  project,
  state,
  open,
}: {
  project: Project
  state: WorkspaceSnapshot
  open: () => void
}) => {
  const { t } = useI18n()
  const groups = taskGroups(state)
  const tasks = groups.all.filter((task) => task.projectId === project.id && !task.parentTaskId)
  const done = tasks.filter((task) => task.status === 'done').length
  const running = groups.running.some((task) => task.projectId === project.id && !task.parentTaskId)
  const team = latestVersions(state.teams).find((item) => item.id === project.defaultTeamId)
  return (
    <article className="project-card" data-project-id={project.id}>
      <button
        type="button"
        className="surface-button project-card-main"
        aria-label={`${t('查看项目')} · ${project.name}`}
        onClick={open}
      >
        <span className="project-card-top">
          <span className="avatar" data-tone="0" aria-hidden="true">
            <Icon name="folder" size={18} />
          </span>
          <strong className="project-card-name">{project.name}</strong>
          {running && (
            <span className="badge" data-tone="active">
              {t('推进中')}
            </span>
          )}
        </span>
        <span className="project-card-context">
          {project.goal || project.description || t('点开即可开始新对话')}
        </span>
        <ProjectAcceptance done={done} total={tasks.length} team={team?.name} />
      </button>
    </article>
  )
}

const ProjectAcceptance = ({
  done,
  total,
  team,
}: {
  done: number
  total: number
  team: string | undefined
}) => {
  const { t } = useI18n()
  return (
    <span className="project-card-acceptance">
      <span>{total > 0 ? `${t('已验收')} ${done} / ${total}` : t('尚无任务')}</span>
      {total > 0 && <progress aria-label={t('项目任务验收')} max={total} value={done} />}
      {team && <span className="project-card-team">{team}</span>}
    </span>
  )
}
