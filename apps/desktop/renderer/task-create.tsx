import type { RoleVersion } from '@linepin/agent-team-kernel/protocol'
import type { WorkspaceActions } from './use-workspace'
import { useI18n } from './preferences'
import { formText } from './form-fields'

/**
 * 新对话的创建与提交。一次对话就是一个任务：标题取首行、验收条件留空时沿用首条消息，
 * 不再关联需求版本（2026-12-16 用户确认“需求就是任务”）；内核的需求对象与已有关联保持不变。
 */
export const TaskRoleSelect = ({ roles }: { roles: RoleVersion[] }) => {
  const { t } = useI18n()
  return (
    <label>
      {t('执行角色')}
      <select required name="role" aria-label={t('执行角色')}>
        {!roles.length && <option value="">{t('请先创建角色')}</option>}
        {roles.map((item) => (
          <option key={item.id} value={item.id}>
            {item.name} · {item.cli === 'codex' ? 'Codex' : 'Claude Code'}
          </option>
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
