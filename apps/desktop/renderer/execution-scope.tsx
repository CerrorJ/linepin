import type { Project } from '@linepin/agent-team-kernel/protocol'
import { useI18n } from './preferences'

/** 发送前说明在哪里执行、能做什么；普通文件夹写入后无法自动撤销，必须提前说清。 */
export const ExecutionScope = ({
  project,
  writable,
}: {
  project: Project | undefined
  writable: boolean
}) => {
  const { t } = useI18n()
  const direct = !project || project.isDefault
  const shared = !direct && project.gitAtRegistration === false
  const place = direct ? '默认工作目录' : shared ? '原文件夹' : '隔离分支'
  return (
    <small className="execution-scope" title={project?.repositoryPath}>
      {t(place)} · {t(writable ? '可修改文件和运行命令' : '只读分析')}
      {shared && writable && <strong> · {t('直接修改原文件，退回不会撤销')}</strong>}
    </small>
  )
}
