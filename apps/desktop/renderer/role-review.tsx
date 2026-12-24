import { Fragment, type ReactNode } from 'react'
import type { RoleVersion, WorkspaceSnapshot } from '@linepin/agent-team-kernel/protocol'
import { useI18n } from './preferences'
import { cliNames } from './cli-identity'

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
      '默认引擎',
      role.cli
        ? `${cliNames[role.cli]} · ${model ? `${model.name} · v${model.version}` : role.model || t('由 CLI 决定')}`
        : t('对话时选择 CLI'),
    ],
    ['Skills', skills.join('、') || t('未绑定')],
    ['权限范围', t(role.permission === 'read-only' ? '只读分析' : '可修改文件和运行命令')],
    ...(role.group ? [['分组', role.group] as [string, ReactNode]] : []),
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
