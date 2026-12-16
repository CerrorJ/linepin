import { useSyncExternalStore } from 'react'
import type { RoleVersion, WorkspaceSnapshot } from '@linepin/agent-team-kernel/protocol'
import { useI18n } from './preferences'
import { autoReadinessKeys, subscribeAutoReadiness } from './role-auto-trial'
import { readinessStep } from './default-executors'

const notes = {
  trial: '保存后会自动试运行，通过即启用。',
  running: '正在自动试运行，通过后自动启用。',
  enable: '试运行通过，正在启用…',
  ready: '已自动启用。',
  failed: '自动试运行未通过，请查看试运行记录后手动重试。',
} as const

/** 只对本次窗口内保存并登记的新版本显示自动推进进度。 */
export const AutoReadinessNote = ({
  role,
  state,
}: {
  role: RoleVersion
  state: WorkspaceSnapshot
}) => {
  const { t } = useI18n()
  const keys = useSyncExternalStore(subscribeAutoReadiness, autoReadinessKeys)
  if (!keys.includes(`${role.id}@${role.version}`)) return null
  const step = readinessStep(state, role)
  return (
    <p className="field-note" role="status" data-step={step}>
      {t(state.projects.length ? notes[step] : '添加项目后会自动试运行。')}
    </p>
  )
}
