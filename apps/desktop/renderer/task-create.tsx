import type { RoleVersion, TeamVersion } from '@linepin/agent-team-kernel/protocol'
import { cliDisplayName } from './default-executors'
import { executorGroups, type ExecutorGroup } from './executor-groups'
import type { WorkspaceActions } from './use-workspace'
import { useI18n } from './preferences'
import { formText } from './form-fields'

/**
 * 新对话的创建与提交。一次对话就是一个任务：标题取首行、验收条件留空时沿用首条消息，
 * 不再关联需求版本（2026-12-16 用户确认“需求就是任务”）；内核的需求对象与已有关联保持不变。
 */
/** 执行者选择按“内置 / 团队「X」/ 其他角色”分组；内置执行者显示 CLI 名称，其余附上所用 CLI。 */
export const TaskRoleSelect = ({
  roles,
  teams,
}: {
  roles: RoleVersion[]
  teams: TeamVersion[]
}) => {
  const { t } = useI18n()
  const groupLabel = (group: ExecutorGroup) => {
    if (group.kind === 'builtin') return t('内置')
    if (group.kind === 'other') return t('其他角色')
    return t('团队「N」').replace('N', group.teamName ?? '')
  }
  return (
    <label className="task-role-select">
      <span>{t('执行者')}</span>
      <select required name="role" aria-label={t('执行者')} title={t('执行者')}>
        {!roles.length && <option value="">{t('请先创建角色')}</option>}
        {executorGroups(roles, teams).map((group) => (
          <optgroup key={`${group.kind}:${group.teamName ?? ''}`} label={groupLabel(group)}>
            {group.roles.map((item) => (
              <option key={item.id} value={item.id}>
                {item.builtin ? item.name : `${item.name} · ${cliDisplayName[item.cli]}`}
              </option>
            ))}
          </optgroup>
        ))}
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
  const title = formText(form, 'title')
  void actions
    .execute({
      type: 'task.create',
      title: title || suggestedTitle(goal),
      goal,
      acceptanceCriteria: formText(form, 'criteria') || goal,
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

const suggestedTitle = (goal: string) =>
  Array.from(goal.split(/\r?\n/, 1)[0] ?? '')
    .slice(0, 60)
    .join('')
