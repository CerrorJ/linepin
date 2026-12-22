import { activeRoles } from './active-roles'
import { useEffect, useRef, useState } from 'react'
import type { RoleVersion, Task } from '@linepin/agent-team-kernel/protocol'
import type { WorkspaceActions } from './use-workspace'
import { useI18n } from './preferences'
import { readinessStep, type ReadinessStep } from './default-executors'
import { readinessAttempts, useReadinessDriver } from './use-readiness-driver'
import { SubmissionError } from './submission-error'

type Snapshot = NonNullable<WorkspaceActions['state']>

/** 本次执行涉及、但当前版本还没启用的执行者；团队任务取各子任务的执行者。 */
const pendingRoles = (state: Snapshot | null | undefined, task: Task): RoleVersion[] => {
  if (!state) return []
  const children = state.tasks.filter((item) => item.parentTaskId === task.id)
  const ids = new Set((children.length ? children : [task]).map((item) => item.roleId))
  return activeRoles(state).filter(
    (role) => ids.has(role.id) && readinessStep(state, role) !== 'ready',
  )
}

const notes: Record<Exclude<ReadinessStep, 'ready'>, string> = {
  trial: '执行者「N」的当前版本还没有试运行。试运行会真实调用一次 CLI 与模型，通过后自动启用。',
  running: '执行者「N」正在试运行，通过后会自动启用并开始执行。',
  enable: '执行者「N」已通过试运行，还没有启用。',
  failed: '执行者「N」上次试运行没有通过，可以在成员页查看试运行记录，或重新试运行。',
}

const actionLabel = (steps: ReadinessStep[]) => {
  if (steps.includes('failed')) return '重新试运行'
  if (steps.includes('trial')) return '试运行并启用'
  if (steps.includes('enable')) return '启用并开始'
  return undefined
}

/**
 * 执行者未就绪时，在拦截卡片里直接给出下一步：试运行并启用，完成后重新检查并自动开始。
 * 试运行与启用仍由内核命令完成；界面不绕过就绪规则，失败时停住交给用户。
 */
export const RoleReadinessBlocker = ({
  task,
  actions,
  recheck,
  settle,
}: {
  task: Task
  actions: WorkspaceActions
  recheck: () => void
  settle: () => void
}) => {
  const { t } = useI18n()
  const state = actions.state
  const roles = pendingRoles(state, task)
  const steps = state ? roles.map((role) => readinessStep(state, role)) : []
  const [driving, setDriving] = useState(false)
  // 内核拒绝或试运行失败后停住并重新给出按钮；试运行仍在进行时继续跟随。
  const parked = Boolean(state && roles.some((role) => readinessAttempts.parked(state, role)))
  const stopped = parked || steps.includes('failed')
  const following = (driving && !stopped) || steps.includes('running')
  useReadinessDriver(actions, following ? roles : [], task.projectId)
  useRecheckWhenReady({ following, ready: Boolean(state) && !roles.length, recheck })
  const label = actionLabel(steps)
  const start = () => {
    for (const role of roles) readinessAttempts.release(role.id)
    setDriving(true)
    retryFailedTrials(actions, task.projectId, roles, steps)
  }
  return (
    <>
      {roles.map((role, index) => (
        <p key={role.id} role={steps[index] === 'running' ? 'status' : 'alert'}>
          {t(notes[steps[index] as Exclude<ReadinessStep, 'ready'>]).replace('N', role.name)}
        </p>
      ))}
      <SubmissionError message={actions.error} />
      <div className="inline-launch-actions">
        <button type="button" onClick={settle} disabled={actions.busy}>
          {t('取消')}
        </button>
        {label && !following && (
          <button type="button" className="primary" disabled={actions.busy} onClick={start}>
            {t(label)}
          </button>
        )}
      </div>
    </>
  )
}

/** 上次试运行失败的执行者需要重新发起试运行；其余步骤交给驱动按快照推进。 */
const retryFailedTrials = (
  actions: WorkspaceActions,
  projectId: string,
  roles: RoleVersion[],
  steps: ReadinessStep[],
) => {
  for (const [index, role] of roles.entries()) {
    if (steps[index] !== 'failed') continue
    void actions.execute({
      type: 'role.trial',
      roleId: role.id,
      expectedRoleVersion: role.version,
      projectId,
    })
  }
}

/**
 * 跟随到全部就绪后只重新检查一次；检查通过时由发送即执行流程自动开始。
 * 就绪那一刻已没有“试运行中”的执行者，因此要记住曾经跟随过。
 */
const useRecheckWhenReady = (progress: {
  following: boolean
  ready: boolean
  recheck: () => void
}) => {
  const { following, ready, recheck } = progress
  const followed = useRef(false)
  const done = useRef(false)
  useEffect(() => {
    if (following) followed.current = true
    if (!ready || !followed.current || done.current) return
    done.current = true
    recheck()
  })
}
