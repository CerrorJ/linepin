import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { test } from 'node:test'
import {
  runSchema,
  type RoleVersion,
  type Task,
  type WorkspaceSnapshot,
} from '@linepin/agent-team-kernel/protocol'
import { parseUnifiedDiff, visibleDiffLines } from '../apps/desktop/renderer/diff-summary'
import { launchIntent } from '../apps/desktop/renderer/preflight-command'
import { composerMode } from '../apps/desktop/renderer/composer-mode'
import { enabledRoles, readinessStep } from '../apps/desktop/renderer/default-executors'
import { missingBuiltins } from '../apps/desktop/renderer/builtin-executors'
import { runWorkspaceMode } from '../apps/desktop/renderer/run-workspace-mode'
import { sidebarTaskStates } from '../apps/desktop/renderer/sidebar-task-state'

const diff = [
  'diff --git a/src/csv.ts b/src/csv.ts',
  'new file mode 100644',
  'index 0000000..1111111',
  '--- /dev/null',
  '+++ b/src/csv.ts',
  '@@ -0,0 +1,2 @@',
  '+export const csv = 1',
  '+export const tsv = 2',
  'diff --git a/README.md b/README.md',
  'index 2222222..3333333 100644',
  '--- a/README.md',
  '+++ b/README.md',
  '@@ -1,2 +1,2 @@',
  ' 标题',
  '-旧说明',
  '+新说明',
  'diff --git a/logo.png b/logo.png',
  'Binary files a/logo.png and b/logo.png differ',
].join('\n')

test('改动卡片按文件统计增删行，忽略文件头，二进制文件单独标记', () => {
  const files = parseUnifiedDiff(diff)
  assert.deepEqual(
    files.map(({ path, added, removed, binary }) => ({ path, added, removed, binary })),
    [
      { path: 'src/csv.ts', added: 2, removed: 0, binary: false },
      { path: 'README.md', added: 1, removed: 1, binary: false },
      { path: 'logo.png', added: 0, removed: 0, binary: true },
    ],
  )
  assert.equal(visibleDiffLines(files[1]!)[0], '@@ -1,2 +1,2 @@')
  assert.deepEqual(visibleDiffLines(files[2]!), [])
  assert.deepEqual(parseUnifiedDiff(''), [])
  assert.deepEqual(parseUnifiedDiff('无法识别的输出'), [])
})

const now = new Date().toISOString()
const task = (status: Task['status'], purpose?: Task['purpose']): Task => ({
  id: randomUUID(),
  projectId: randomUUID(),
  roleId: randomUUID(),
  version: 4,
  title: '改版夹具',
  goal: '目标',
  acceptanceCriteria: '标准',
  status,
  createdAt: now,
  ...(purpose ? { purpose } : {}),
})

const runOf = (
  owner: Task,
  status: 'succeeded' | 'failed' | 'running' | 'stopped' | 'waiting_input',
) =>
  runSchema.parse({
    id: randomUUID(),
    version: 6,
    taskId: owner.id,
    projectId: owner.projectId,
    attempt: 1,
    retryOfRunId: null,
    status,
    roleSnapshot: {
      id: owner.roleId,
      version: 1,
      name: '夹具角色',
      responsibility: '夹具职责',
      cli: 'codex',
      model: '',
      permission: 'workspace-write',
      skills: [],
      createdAt: now,
    },
    baselineCommit: 'a'.repeat(40),
    goalSnapshot: '目标',
    acceptanceSnapshot: '标准',
    feedbackSnapshot: '',
    executionBranch: 'fixture',
    workDirectory: 'fixture',
    createdAt: now,
    startedAt: now,
    endedAt: status === 'running' ? null : now,
    failureCode: null,
    processState: status === 'running' ? 'active' : 'confirmed_ended',
  })

test('发送即执行：无 Run 时开始任务或团队计划，有 Run 时重试最新 Run', () => {
  const single = task('ready')
  assert.deepEqual(launchIntent(single, undefined), {
    operation: 'start',
    id: single.id,
    expectedVersion: 4,
  })
  const team = task('ready', 'team_parent')
  assert.equal(launchIntent(team, undefined).operation, 'team')
  const run = runOf(single, 'failed')
  assert.deepEqual(launchIntent(single, run), {
    operation: 'retry',
    id: run.id,
    expectedVersion: 6,
  })
})

const snapshotOf = (owner: Task, run: ReturnType<typeof runOf>, delivered: boolean) =>
  ({
    tasks: [owner],
    runs: [run],
    deliveries: delivered
      ? [
          {
            id: randomUUID(),
            version: 1,
            runId: run.id,
            taskId: owner.id,
            answer: '完成',
            diff: '',
            headCommit: 'a'.repeat(40),
            createdAt: now,
          },
        ]
      : [],
    acceptances: [],
  }) as unknown as WorkspaceSnapshot

test('输入框按任务阶段切换含义：待决定交付为要求修改，结束可重试为重新执行，其余只保存', () => {
  const review = task('in_review')
  assert.equal(composerMode(review, snapshotOf(review, runOf(review, 'succeeded'), true)), 'revise')
  const failed = task('ready')
  assert.equal(composerMode(failed, snapshotOf(failed, runOf(failed, 'failed'), false)), 'retry')
  const running = task('in_progress')
  assert.equal(
    composerMode(running, snapshotOf(running, runOf(running, 'running'), false)),
    'queue',
  )
})

test('内置执行者只按内置标记去重；自建角色就绪按试运行→启用→就绪推进', () => {
  const owner = task('ready')
  const role = runOf(owner, 'succeeded').roleSnapshot as unknown as RoleVersion
  const roles = [role]
  // 同 CLI 的自建角色不算内置执行者，内置执行者仍会补上。
  assert.deepEqual(missingBuiltins({ roles }, ['claude', 'codex']), ['claude', 'codex'])
  const builtin = { ...role, id: randomUUID(), builtin: 'codex' as const }
  assert.deepEqual(missingBuiltins({ roles: [role, builtin] }, ['claude', 'codex']), ['claude'])
  const view = (readiness: unknown[], runs: unknown[] = []) =>
    ({ roles, roleReadiness: readiness, runs }) as unknown as WorkspaceSnapshot
  const readiness = (state: string, enabled: boolean, latestTrialRunId: string | null = null) => ({
    roleId: role.id,
    roleVersion: role.version,
    state,
    enabled,
    latestTrialRunId,
    version: 1,
  })
  assert.equal(readinessStep(view([]), role), 'trial')
  const running = runOf(owner, 'running')
  assert.equal(
    readinessStep(view([readiness('trial_running', false, running.id)], [running]), role),
    'running',
  )
  const passed = runOf(owner, 'succeeded')
  assert.equal(
    readinessStep(view([readiness('ready', false, passed.id)], [passed]), role),
    'enable',
  )
  const failed = runOf(owner, 'failed')
  assert.equal(
    readinessStep(view([readiness('draft', false, failed.id)], [failed]), role),
    'failed',
  )
  assert.equal(readinessStep(view([readiness('ready', true, passed.id)], [passed]), role), 'ready')
  assert.equal(enabledRoles(view([readiness('ready', true)])).length, 1)
})

test('侧栏圆点：失败标红、待验收与待回答标橙、运行中、已完成与主动停止', () => {
  const failed = task('ready')
  const review = task('in_review')
  const running = task('in_progress')
  const done = task('done')
  const stopped = task('ready')
  const waiting = task('ready')
  const runs = [
    runOf(failed, 'failed'),
    runOf(review, 'succeeded'),
    runOf(running, 'running'),
    runOf(done, 'succeeded'),
    runOf(stopped, 'stopped'),
    runOf(waiting, 'waiting_input'),
  ]
  const states = sidebarTaskStates({
    tasks: [failed, review, running, done, stopped, waiting],
    runs,
    humanRequests: [{ taskId: waiting.id, status: 'pending' }],
  } as unknown as WorkspaceSnapshot)
  assert.equal(states.get(failed.id), 'failed')
  assert.equal(states.get(review.id), 'attention')
  assert.equal(states.get(running.id), 'running')
  assert.equal(states.get(done.id), 'done')
  assert.equal(states.get(stopped.id), 'idle')
  assert.equal(states.get(waiting.id), 'attention')
})

test('Git 执行省略执行方式时按隔离处理，普通文件夹与试运行保持原值', () => {
  const git = runOf(task('in_review'), 'succeeded')
  assert.equal(git.workspaceMode, undefined)
  assert.equal(runWorkspaceMode(git), 'isolated')
  assert.equal(runWorkspaceMode({ ...git, workspaceMode: 'shared' }), 'shared')
  assert.equal(runWorkspaceMode({ ...git, workspaceMode: 'scratch' }), 'scratch')
})
