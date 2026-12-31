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
    <div className="scope-summary">
      <small className="execution-scope" title={project?.repositoryPath}>
        {t(place)} · {t(writable ? '可修改文件和运行命令' : '只读分析')}
        {shared && writable && <strong> · {t('直接修改原文件，退回不会撤销')}</strong>}
      </small>
      {writable && (
        <details className="scope-info">
          <summary>{t('权限说明')}</summary>
          <p>
            {t(
              '命令以你的账号执行，可联网及访问项目外文件。隔离分支只隔离代码改动。危险操作依赖模型主动申请审批。',
            )}
          </p>
        </details>
      )}
    </div>
  )
}
