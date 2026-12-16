import type {
  BusinessCommand,
  PreflightInput,
  Run,
  Task,
} from '@linepin/agent-team-kernel/protocol'

/** 页面只携带内核预检的原始意图与指纹；不根据最新快照静默替换确认版本。 */
export const confirmedPreflightCommand = (
  intent: PreflightInput,
  configurationFingerprint: string,
): BusinessCommand => {
  const shared = {
    expectedVersion: intent.expectedVersion,
    expectedConfigurationFingerprint: configurationFingerprint,
  }
  if (intent.operation === 'retry') return { type: 'run.retry', runId: intent.id, ...shared }
  return {
    type: intent.operation === 'team' ? 'team.start' : 'run.start',
    taskId: intent.id,
    ...shared,
  }
}

/** 启动意图在挂载时固定：已有 Run 时重试最新 Run，否则开始任务或团队计划。 */
export const launchIntent = (task: Task, run: Run | undefined): PreflightInput =>
  run
    ? { operation: 'retry', id: run.id, expectedVersion: run.version }
    : {
        operation: task.purpose === 'team_parent' ? 'team' : 'start',
        id: task.id,
        expectedVersion: task.version,
      }
