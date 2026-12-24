import type { WorkspaceSnapshot } from '@linepin/agent-team-kernel/protocol'
import { directWorkspace, ownProjects, workspaceProject } from './direct-workspace'
import { ExecutionScope } from './execution-scope'
import { useI18n } from './preferences'

/** 在哪里执行：默认不选项目，也可以改到任一项目；每处各有自己的草稿。 */
export const ConversationWorkspace = ({
  state,
  value,
  select,
  writable,
  disabled,
}: {
  state: WorkspaceSnapshot
  value: string
  select: (workspace: string) => void
  writable: boolean
  disabled: boolean
}) => {
  const { t } = useI18n()
  return (
    <div className="conversation-workspace">
      <select
        aria-label={t('在哪里执行')}
        value={value}
        disabled={disabled}
        onChange={(event) => select(event.target.value)}
      >
        <option value={directWorkspace}>{t('不选项目')}</option>
        {ownProjects(state).map((project) => (
          <option key={project.id} value={project.id}>
            {project.name}
          </option>
        ))}
      </select>
      <ExecutionScope project={workspaceProject(state, value)} writable={writable} />
    </div>
  )
}
