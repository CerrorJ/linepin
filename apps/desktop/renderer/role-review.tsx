import { Fragment, type ReactNode } from 'react'
import type { RoleVersion, WorkspaceSnapshot } from '@linepin/agent-team-kernel/protocol'
import { useI18n } from './preferences'

export const RoleConfigurationReview = ({
  role,
  state,
}: {
  role: RoleVersion
  state: WorkspaceSnapshot | undefined
}) => {
  const { t } = useI18n()
  const model = role.modelProfileSnapshot
  const skills = role.skills.map(
    (ref) =>
      state?.skills.find((item) => item.id === ref.id && item.digest === ref.digest)?.name ??
      t('固定技能版本不可用'),
  )
  const fields: [string, ReactNode][] = [
    ['角色', role.name],
    [
      '执行配置',
      `${role.cli === 'codex' ? 'Codex' : 'Claude Code'} · ${model ? `${model.name} · v${model.version}` : role.model || t('由 CLI 决定')}`,
    ],
    ['Skills', skills.join('、') || t('未绑定')],
    [
      '权限范围',
      `${t(role.permission === 'read-only' ? '只读分析' : '允许修改项目文件')} · ${t('最大并发任务数')} ${role.maxConcurrency ?? 1}`,
    ],
    ['飞书连接', channelReview(role, t)],
  ]
  return (
    <dl className="role-review">
      {fields.map(([label, value]) => (
        <Fragment key={label}>
          <dt>{t(label)}</dt>
          <dd>{value}</dd>
        </Fragment>
      ))}
    </dl>
  )
}

const channelReview = (role: RoleVersion, t: (value: string) => string): string => {
  if (role.feishuBinding) return t(role.feishuBinding.enabled ? '飞书绑定已配置' : '飞书绑定未启用')
  return t(role.feishuBinding === undefined ? '保留旧工作空间渠道' : '不关联飞书')
}
