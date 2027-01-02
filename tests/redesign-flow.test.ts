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
import { acceptsSteer, composerMode, hasComposer } from '../apps/desktop/renderer/composer-mode'
import { selectableRoles } from '../apps/desktop/renderer/active-roles'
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

test('发送即执行：无 Run 时开始对话，有 Run 时接着最新 Run；只有旧固定分工走团队入口', () => {
  const single = task('ready')
  assert.deepEqual(launchIntent(single, undefined), {
    operation: 'start',
    id: single.id,
    expectedVersion: 4,
  })
  const team = task('ready', 'team_parent')
  assert.equal(launchIntent(team, undefined).operation, 'team')
  const autonomous = { ...team, collaboration: { maxRounds: 16 } }
  assert.equal(launchIntent(autonomous, undefined).operation, 'start')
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

test('输入框按任务阶段切换含义：待决定交付为要求修改，已结束可接着说，执行中只保存', () => {
  const review = task('in_review')
  assert.equal(composerMode(review, snapshotOf(review, runOf(review, 'succeeded'), true)), 'revise')
  const failed = task('ready')
  assert.equal(composerMode(failed, snapshotOf(failed, runOf(failed, 'failed'), false)), 'continue')
  const done = task('done')
  assert.equal(composerMode(done, snapshotOf(done, runOf(done, 'succeeded'), false)), 'continue')
  const running = task('in_progress')
  assert.equal(
    composerMode(running, snapshotOf(running, runOf(running, 'running'), false)),
    'queue',
  )
  const team = { ...task('in_progress', 'team_parent'), collaboration: { maxRounds: 16 } }
  const waiting = { ...runOf(team, 'succeeded'), status: 'waiting_team' as const }
  assert.equal(composerMode(team, snapshotOf(team, waiting, false)), 'team')
  assert.equal(hasComposer(team), true)
  assert.equal(hasComposer(task('ready', 'team_parent')), false)
})

test('只有正在进行且支持双向会话的执行能接收插话', () => {
  const owner = task('in_progress')
  const running = runOf(owner, 'running')
  const withRole = (patch: object) => ({
    ...running,
    roleSnapshot: { ...running.roleSnapshot, ...patch },
  })
  assert.equal(acceptsSteer(undefined), false)
  assert.equal(acceptsSteer(withRole({ cli: 'codex', permission: 'workspace-write' })), true)
  assert.equal(acceptsSteer(withRole({ cli: 'claude', permission: 'read-only' })), true)
  assert.equal(acceptsSteer(withRole({ cli: 'codex', permission: 'read-only' })), false)
  assert.equal(acceptsSteer({ ...running, processState: 'uncertain' }), false)
  assert.equal(acceptsSteer(runOf(owner, 'succeeded')), false)
})

test('内置角色只按内置标记去重；角色保存即可选，停用和内置的不列出', () => {
  const role = runOf(task('ready'), 'succeeded').roleSnapshot as unknown as RoleVersion
  // 同 CLI 的自建角色不算内置角色，内置角色仍会补上。
  assert.deepEqual(missingBuiltins({ roles: [role] }, ['claude', 'codex']), ['claude', 'codex'])
  const builtin = { ...role, id: randomUUID(), builtin: 'codex' as const }
  assert.deepEqual(missingBuiltins({ roles: [role, builtin] }, ['claude', 'codex']), ['claude'])
  const state = { roles: [role, builtin], roleReadiness: [] }
  assert.deepEqual(selectableRoles(state), [role])
  const disabled = {
    roleId: role.id,
    roleVersion: 1,
    version: 2,
    state: 'disabled' as const,
    enabled: false,
    latestTrialRunId: null,
    failureCode: null,
    updatedAt: now,
  }
  assert.deepEqual(selectableRoles({ ...state, roleReadiness: [disabled] }), [])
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
