import type { KernelOptions } from '@linepin/agent-team-kernel/kernel'
import { command, prepareControlledFixture, waitForState } from './delivery-fixture'

const shanghai = 'Asia/Shanghai'

const roundAnswer: NonNullable<KernelOptions['execute']> = async (input) => {
  if (input.prompt.includes('核对依赖')) throw new Error('CONTROLLED_ROUND_FAILURE')
  return { answer: 'CONTROLLED_ROUND_RESULT', sessionId: 'controlled-schedule' }
}

/** 三种结果各一条：执行过的每日任务、失败过的每周任务、到点时应用没有运行的一次性任务。 */
export const prepareScheduleFixture = async () => {
  const runAt = new Date(Date.now() + 6000)
  const fixture = await prepareControlledFixture(async (kernel, projectId, roleId) => {
    const save = (title: string, rule: Parameters<typeof scheduleInput>[1]) =>
      command(kernel, {
        ...scheduleInput(title, rule),
        projectId,
        target: { type: 'role', roleId },
      })
    const dailyId = await save('检查昨天的提交', {
      kind: 'cron',
      expression: '0 9 * * *',
      timezone: shanghai,
    })
    const weeklyId = await save('核对依赖', {
      kind: 'cron',
      expression: '30 18 * * 1,5',
      timezone: shanghai,
    })
    for (const id of [dailyId, dailyId, weeklyId]) {
      await command(kernel, { type: 'schedule.run', id })
      await waitForState(
        kernel,
        (state) => !state.scheduleRuns.some((run) => run.status === 'running'),
      )
    }
    const missedId = await save('提醒整理发布说明', { kind: 'once', runAt: runAt.toISOString() })
    return { projectId, dailyId, weeklyId, missedId }
  }, roundAnswer)
  // 夹具内核已经退出；等到计划时间过去，再由应用启动时判定为错过。
  const remaining = runAt.getTime() - Date.now()
  if (remaining > 0) await new Promise((resolve) => setTimeout(resolve, remaining + 200))
  return fixture
}

const scheduleInput = (
  title: string,
  rule: { kind: 'cron'; expression: string; timezone: string } | { kind: 'once'; runAt: string },
) => ({ type: 'schedule.save' as const, expectedVersion: 0, title, prompt: title, rule })
