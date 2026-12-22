import type { Run } from '@linepin/agent-team-kernel/protocol'

/** Git 项目的 Run 省略此字段，内核按隔离工作树处理；界面统一从这里取值，不直接比较原字段。 */
export const runWorkspaceMode = (
  run: Pick<Run, 'workspaceMode'>,
): NonNullable<Run['workspaceMode']> => run.workspaceMode ?? 'isolated'
