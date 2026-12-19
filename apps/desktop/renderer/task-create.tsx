import type { RoleVersion, TeamVersion } from '@linepin/agent-team-kernel/protocol'
import { cliDisplayName } from './default-executors'
import { executorGroups } from './executor-groups'
import type { WorkspaceActions } from './use-workspace'
import { useI18n } from './preferences'
import { formText } from './form-fields'

/**
 * 新对话的创建与提交。一次对话就是一个任务：标题取首行、验收条件沿用首条消息，
 * 不再关联需求版本（2026-12-16 用户确认“需求就是任务”）；内核的需求对象与已有关联保持不变。
 */
export const TaskRoleSelect = ({
  roles,
  teams = [],
  choice,
  select,
}: {
  roles: RoleVersion[]
  teams?: TeamVersion[]
  choice: string
  select: (choice: string) => void
}) => {
  const { t } = useI18n()
  return (
    <label className="task-role-select">
      <span>{t('执行者')}</span>
      <select
        value={choice}
        onChange={(event) => select(event.target.value)}
        required
        name="role"
        aria-label={t('执行者')}
        title={t('执行者')}
      >
        {!choice && <option value="">{t(roles.length ? '请选择执行者' : '请先创建角色')}</option>}
        {executorGroups(roles).map((group) => (
          <optgroup key={group.label} label={t(group.label)}>
            {group.roles.map((item) => (
              <option key={item.id} value={item.id}>
                {item.builtin ? item.name : `${item.name} · ${cliDisplayName[item.cli]}`}
              </option>
            ))}
          </optgroup>
        ))}
        {teams.length > 0 && (
          <optgroup label={t('团队协作')}>
            {teams.map((team) => (
              <option key={team.id} value={'team:' + team.id}>
                {team.name} · {t('团队')}
              </option>
            ))}
          </optgroup>
        )}
      </select>
    </label>
  )
}

export const submitTask = (
  event: React.FormEvent<HTMLFormElement>,
  { actions, projectId }: { actions: WorkspaceActions; projectId: string },
  saved: (id: string) => void,
) => {
  event.preventDefault()
  if (actions.busy) return
  const element = event.currentTarget
  const form = new FormData(element)
  const goal = formText(form, 'goal')
  void actions
    .execute({
      type: 'task.create',
      title: suggestedTitle(goal),
      goal,
      acceptanceCriteria: goal,
      projectId,
      roleId: formText(form, 'role'),
      requirementRef: null,
    })
    .then((result) => {
      if (result && element.isConnected) {
        element.reset()
        saved(result.id)
      }
    })
}

export const suggestedTitle = (goal: string) =>
  Array.from(goal.split(/\r?\n/, 1)[0] ?? '')
    .slice(0, 60)
    .join('')
