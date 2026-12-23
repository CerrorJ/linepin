import type { TeamVersion, RoleVersion } from '@linepin/agent-team-kernel/protocol'
import { RoleAvatar } from './avatar'
import { cliNames } from './cli-identity'
import { useI18n } from './preferences'

/** 团队固定成员ID；名称及CLI来自当前角色资料，不能冒充过去Run的配置。 */
export const TeamMembers = ({ team, roles }: { team: TeamVersion; roles: RoleVersion[] }) => {
  const { t } = useI18n()
  return (
    <ul className="team-members">
      {team.roleIds.map((id) => {
        const role = roles.find((item) => item.id === id)
        return (
          <li key={id}>
            <RoleAvatar role={role} />
            <div>
              <strong>{role?.name ?? t('角色不可用')}</strong>
              {role && !role.builtin && (
                <small>{role.cli ? cliNames[role.cli] : t('跟随负责人的 CLI')}</small>
              )}
            </div>
            {id === team.coordinatorRoleId && <span className="badge">{t('负责人')}</span>}
          </li>
        )
      })}
    </ul>
  )
}
