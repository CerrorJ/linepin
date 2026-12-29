import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { readFile, rename, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import {
  createKernel,
  type EmbeddedKernel,
  type KernelOptions,
} from '@linepin/agent-team-kernel/kernel'
import { workspaceSnapshotSchema, type BusinessCommand } from '@linepin/agent-team-kernel/protocol'
import { createFixture } from './workflow-helpers'
import { teamLeadSteps } from './team-fixture-steps'

// 受控执行端口仅生成可审计的展示夹具；不作为真实CLI/认证/模型或进程终止证明。
const controlledAnswer: NonNullable<KernelOptions['execute']> = async () => ({
  answer: 'CONTROLLED_DELIVERY_ONLY · 不代表真实CLI执行。',
})

export const command = async (kernel: EmbeddedKernel, command: BusinessCommand) => {
  const response = await kernel.dispatch({
    protocolVersion: 1,
    requestId: randomUUID(),
    method: 'workspace.command',
    key: randomUUID(),
    command,
  })
  if (response.status === 'rejected') throw new Error(response.error.code)
  return (response.result as { id: string }).id
}

export const readKernelState = async (kernel: EmbeddedKernel) => {
  const response = await kernel.dispatch({
    protocolVersion: 1,
    requestId: randomUUID(),
    method: 'workspace.snapshot',
  })
  if (response.status === 'rejected') throw new Error(response.error.code)
  return workspaceSnapshotSchema.parse(response.result)
}

const waitForRun = async (kernel: EmbeddedKernel, id: string) => {
  for (let attempt = 0; attempt < 200; attempt++) {
    const state = await readKernelState(kernel)
    const run = state.runs.find((item) => item.id === id)
    if (run?.processState === 'confirmed_ended') {
      assert.equal(run.status, 'succeeded')
      return state
    }
    await new Promise((resolve) => setTimeout(resolve, 25))
  }
  throw new Error('CONTROLLED_FIXTURE_TIMEOUT')
}

export const waitForState = async (
  kernel: EmbeddedKernel,
  ready: (state: Awaited<ReturnType<typeof readKernelState>>) => boolean,
) => {
  for (let attempt = 0; attempt < 200; attempt++) {
    if (ready(await readKernelState(kernel))) return
    await new Promise((resolve) => setTimeout(resolve, 25))
  }
  throw new Error('CONTROLLED_FIXTURE_TIMEOUT')
}

const saveRole = (kernel: EmbeddedKernel, cli: 'codex' | 'claude' = 'codex') =>
  command(kernel, {
    type: 'role.save',
    expectedVersion: 0,
    name: cli === 'codex' ? '固定历史角色' : '下游验收角色',
    responsibility: '只用于受控展示夹具',
    cli,
    model: '',
    permission: 'read-only',
    ...(cli === 'claude' ? { slug: 'reviewer' } : {}),
  })

const createHistory = async (
  kernel: EmbeddedKernel,
  input: { roleId: string; projectId: string },
) => {
  const taskId = await command(kernel, {
    type: 'task.create',
    ...input,
    title: '受控历史任务',
    goal: '只测试展示与决定绑定，不证明CLI执行。',
    acceptanceCriteria: '核对交付目标\n核对变更与证据',
  })
  const firstId = await command(kernel, { type: 'run.start', taskId, expectedVersion: 1 })
  let state = await waitForRun(kernel, firstId)
  const first = state.runs.find((run) => run.id === firstId)!
  const delivery = state.deliveries.find((item) => item.runId === first.id)!
  await command(kernel, {
    type: 'delivery.accept',
    deliveryId: delivery.id,
    expectedTaskVersion: state.tasks.find((task) => task.id === taskId)!.version,
    decision: 'returned',
    reason: '第一版退回原因必须保留',
  })
  const secondId = await command(kernel, {
    type: 'run.retry',
    runId: first.id,
    expectedVersion: first.version,
  })
  state = await waitForRun(kernel, secondId)
  return { taskId, firstId, secondId, state }
}

/** 复制此刻的数据库，等价于应用意外退出：不经过正常退出时停止等待中协作的步骤。 */
const crashCopy = (directory: string) => {
  const database = new DatabaseSync(join(directory, 'kernel.sqlite'))
  database.prepare('VACUUM INTO ?').run(join(directory, 'crashed.sqlite'))
  database.close()
}

const restoreCrash = async (directory: string) => {
  for (const suffix of ['-wal', '-shm'])
    await rm(join(directory, `kernel.sqlite${suffix}`), { force: true })
  await rename(join(directory, 'crashed.sqlite'), join(directory, 'kernel.sqlite'))
}

export const prepareControlledFixture = async <Result>(
  seed: (kernel: EmbeddedKernel, projectId: string, roleId: string) => Promise<Result>,
  execute = controlledAnswer,
  options: { crash?: boolean } & Pick<KernelOptions, 'skillFetch' | 'sessions'> = {},
) => {
  const { crash, ...ports } = options
  const fixture = await createFixture()
  const lock = JSON.parse(await readFile('config/kernel-lock.json', 'utf8')) as {
    sourceCommit: string
  }
  const directory = join(fixture.data, 'kernel')
  const kernel = createKernel({
    dataDirectory: directory,
    sourceCommit: lock.sourceCommit,
    execute,
    ...ports,
  })
  let completed = false
  try {
    const projectId = await command(kernel, {
      type: 'project.create',
      name: '受控展示项目',
      repositoryPath: fixture.repository,
      defaultBranch: 'main',
    })
    const roleId = await saveRole(kernel)
    const result = await seed(kernel, projectId, roleId)
    if (crash) crashCopy(directory)
    completed = true
    return { ...fixture, ...result, roleId }
  } finally {
    await kernel.shutdown()
    if (!completed) await fixture.cleanup()
    else if (crash) await restoreCrash(directory)
  }
}

export const prepareDeliveryFixture = () =>
  prepareControlledFixture((kernel, projectId, roleId) =>
    createHistory(kernel, { projectId, roleId }),
  )

/** 任务执行真实写入隔离工作树，由内核收集差异；用于核对改动卡的分支与合并说明。 */
export const prepareChangedDeliveryFixture = () =>
  prepareControlledFixture(
    async (kernel, projectId, roleId) => {
      const taskId = await command(kernel, {
        type: 'task.create',
        projectId,
        roleId,
        title: '受控改动任务',
        goal: '生成一个文件差异',
        acceptanceCriteria: '改动卡显示分支与合并边界',
      })
      const runId = await command(kernel, { type: 'run.start', taskId, expectedVersion: 1 })
      const state = await waitForRun(kernel, runId)
      return { taskId, run: state.runs.find((item) => item.id === runId)! }
    },
    async (input) => {
      if (input.prompt.includes('生成一个文件差异'))
        await writeFile(join(input.cwd, 'hello.txt'), 'LINEPIN_CHANGE\n')
      return controlledAnswer(input)
    },
  )

export const prepareTeamHandoffFixture = () =>
  prepareControlledFixture(async (kernel, projectId, roleId) => {
    const reviewerId = await saveRole(kernel, 'claude')
    const teamId = await command(kernel, {
      type: 'team.save',
      expectedVersion: 0,
      name: '受控交接测试团队',
      description: '',
      roleIds: [roleId, reviewerId],
      coordinatorRoleId: roleId,
    })
    const taskId = await command(kernel, {
      type: 'team.createTask',
      teamId,
      expectedTeamVersion: 1,
      projectId,
      title: '受控双 CLI 交接',
      goal: '核验已接收交付与成员日志投影',
      acceptanceCriteria: '上游实际通过验收后再继续',
      steps: [
        {
          key: 'draft',
          roleId,
          title: '形成交付',
          goal: '生成证据',
          acceptanceCriteria: '可验收',
          dependsOn: [],
        },
        {
          key: 'review',
          roleId: reviewerId,
          title: '核对交付',
          goal: '读取上游交付',
          acceptanceCriteria: '可核对',
          dependsOn: ['draft'],
        },
      ],
    })
    await command(kernel, { type: 'team.start', taskId, expectedVersion: 1 })
    const initial = await readKernelState(kernel)
    const sourceTask = initial.tasks.find(
      (task) => task.parentTaskId === taskId && task.roleId === roleId,
    )!
    const sourceRun = initial.runs.find((run) => run.taskId === sourceTask.id)!
    const downstreamTask = initial.tasks.find(
      (task) => task.parentTaskId === taskId && task.roleId === reviewerId,
    )!
    const downstreamRun = initial.runs.find((run) => run.taskId === downstreamTask.id)!
    const ready = await waitForRun(kernel, sourceRun.id)
    const delivery = ready.deliveries.find((item) => item.runId === sourceRun.id)!
    await command(kernel, {
      type: 'delivery.accept',
      deliveryId: delivery.id,
      expectedTaskVersion: ready.tasks.find((item) => item.id === sourceTask.id)!.version,
      decision: 'accepted',
      reason: '已核对交接夹具',
    })
    const complete = await waitForRun(kernel, downstreamRun.id)
    assert.deepEqual(complete.runs.find((item) => item.id === downstreamRun.id)?.inputDeliveryIds, [
      delivery.id,
    ])
    return { taskId }
  }, controlledTeamAnswer)

const controlledTeamAnswer: NonNullable<KernelOptions['execute']> = async (input) => {
  if (input.prompt.includes('任务：读取上游交付')) {
    for (let index = 0; index < 26; index++) {
      input.onEvent?.({
        type: 'tool_start',
        toolUseId: `timeline-${index}`,
        toolName: 'controlled_timeline_check',
        label: '受控时间线夹具',
      })
    }
  }
  return controlledAnswer(input)
}

/** 自主协作：负责人派活、成员交回、再派人复核后汇总；只有模型输出受控，派活与验收都由内核完成。 */
export const prepareAutonomousTeamFixture = (options: { asking?: boolean; file?: string } = {}) => {
  // 正常退出会停止等待中的协作；成员提问要留到下次启动，只能来自意外退出。
  return prepareControlledFixture(
    async (kernel, projectId, roleId) => {
      const reviewerId = await saveRole(kernel, 'claude')
      const teamId = await command(kernel, {
        type: 'team.save',
        expectedVersion: 0,
        name: '受控自主团队',
        description: '',
        roleIds: [roleId, reviewerId],
        coordinatorRoleId: roleId,
      })
      const taskId = await command(kernel, {
        type: 'team.createTask',
        teamId,
        expectedTeamVersion: 1,
        projectId,
        title: '受控自主协作',
        goal: '产出一份说明并复核',
        acceptanceCriteria: '说明经过复核',
      })
      const runId = await command(kernel, { type: 'run.start', taskId, expectedVersion: 1 })
      // 等待成员期间负责人的进程也已结束，不能用单次执行的进程状态判断整段对话完成。
      await waitForState(kernel, (state) =>
        options.asking
          ? state.humanRequests.length > 0
          : state.tasks.find((task) => task.id === taskId)?.status === 'done',
      )
      return { taskId, runId, reviewerId }
    },
    teamLeadSteps(options),
    { crash: Boolean(options.asking) },
  )
}
