import type { TeamVersion, WorkspaceSnapshot } from '@linepin/agent-team-kernel/protocol'
import type { WorkspaceActions } from './use-workspace'
import { useI18n } from './preferences'
import { latestVersions } from './object-versions'
import { TeamMembers } from './team-members'
import { TeamDetail } from './team-detail'

export const TeamCard = ({
  team,
  state,
  actions,
}: {
  team: TeamVersion
  state: WorkspaceSnapshot
  actions: WorkspaceActions
}) => {
  const { t } = useI18n()
  const roles = latestVersions(state.roles)
  const projects = state.projects.filter((project) => project.defaultTeamId === team.id)
  return (
    <article className="team-card" data-team-id={team.id} data-team-version={team.version}>
      <div className="team-card-heading">
        <h2>{team.name}</h2>
        <span className="badge">
          {team.roleIds.length === 1 ? t('1 位成员') : `${team.roleIds.length} ${t('位成员')}`}
        </span>
      </div>
      {team.description && <p className="team-description">{team.description}</p>}
      <TeamMembers team={team} roles={roles} />
      <div className="team-card-actions">
        <span>
          {projects.length === 1
            ? t('1 个项目使用此团队')
            : `${projects.length} ${t('个项目使用此团队')}`}
        </span>
        <TeamDetail
          team={team}
          versions={state.teams.filter((item) => item.id === team.id)}
          roles={roles}
          actions={actions}
        />
      </div>
    </article>
  )
}
