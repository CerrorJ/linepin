import type { Project, RoleVersion } from '@linepin/agent-team-kernel/protocol'
import { useI18n } from './preferences'

export const ExecutionScope = ({ project, roles }: { project: Project; roles: RoleVersion[] }) => {
  const { t } = useI18n()
  const shared = project.gitAtRegistration === false
  const writable = roles.some((role) => role.permission === 'workspace-write')
  return (
    <small className="execution-scope" title={project.repositoryPath}>
      {project.name} · {t(shared ? '原文件夹' : '隔离分支')} ·{' '}
      {t(!roles.length ? '请选择执行者' : writable ? '可写入' : '只读分析')}
      {shared && writable && <strong> · {t('直接修改原文件，退回不会撤销')}</strong>}
    </small>
  )
}
