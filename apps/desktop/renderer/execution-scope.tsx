import type { Project } from '@linepin/agent-team-kernel/protocol'
import { useI18n } from './preferences'

/** 发送前说明在哪里执行、能不能改文件；普通文件夹写入后无法自动撤销，必须提前说清。 */
export const ExecutionScope = ({ project, writable }: { project: Project; writable: boolean }) => {
  const { t } = useI18n()
  const shared = project.gitAtRegistration === false
  return (
    <small className="execution-scope" title={project.repositoryPath}>
      {project.name} · {t(shared ? '原文件夹' : '隔离分支')} · {t(writable ? '可写入' : '只读分析')}
      {shared && writable && <strong> · {t('直接修改原文件，退回不会撤销')}</strong>}
    </small>
  )
}
