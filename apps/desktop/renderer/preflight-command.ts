import { isFixedPlanTeam } from './team-progress'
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

/** 比较检查时与当前的意图；对象、操作或版本任一不同，旧检查结果都不能再用于确认。 */
export const sameIntent = (left: PreflightInput, right: PreflightInput): boolean =>
  left.operation === right.operation &&
  left.id === right.id &&
  left.expectedVersion === right.expectedVersion

/** 按传入的最新快照生成启动意图：已有 Run 时重试最新 Run，否则开始对话；升级前的固定分工仍从团队入口启动。 */
export const launchIntent = (task: Task, run: Run | undefined): PreflightInput =>
  run
    ? { operation: 'retry', id: run.id, expectedVersion: run.version }
    : {
        operation: isFixedPlanTeam(task) ? 'team' : 'start',
        id: task.id,
        expectedVersion: task.version,
      }
