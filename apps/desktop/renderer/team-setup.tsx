import { activeRoles } from './active-roles'
import type { WorkspaceSnapshot } from '@linepin/agent-team-kernel/protocol'
import type { WorkspaceActions } from './use-workspace'
import { useI18n } from './preferences'
import { latestVersions } from './object-versions'
import { EmptyState } from './empty-state'
import { PageHeading } from './page-heading'
import { TeamEditor } from './team-editor'
import { TeamCard } from './team-card'
import { useTeamCatalogFocus } from './use-team-catalog-focus'
import './team-catalog.css'

export const TeamSetup = ({
  state,
  actions,
}: {
  state: WorkspaceSnapshot
  actions: WorkspaceActions
}) => {
  const { t } = useI18n()
  const teams = latestVersions(state.teams)
  const selection = useTeamCatalogFocus(teams)
  return (
    <div className="team-page" ref={selection.root}>
      <PageHeading title="团队" description="选好成员，定义由谁负责、如何协作。">
        <TeamEditor
          roles={activeRoles(state)}
          actions={actions}
          saved={(team) => selection.created(team.id)}
        />
      </PageHeading>
      {actions.error && <p role="alert">{t(actions.error)}</p>}
      <section className="team-catalog" aria-label={t('团队列表')}>
        {teams.map((team) => (
          <TeamCard key={team.id} team={team} state={state} actions={actions} />
        ))}
      </section>
      {!teams.length && (
        <EmptyState
          icon="team"
          title="还没有团队"
          description="选择已有角色和负责人，组建第一个真实团队。"
        />
      )}
      <p className="field-note">
        {t(
          '在新对话里选择团队即可开始：负责人自行派活、收回结果并验收，只在需要你决定时才打断你。',
        )}
      </p>
    </div>
  )
}
