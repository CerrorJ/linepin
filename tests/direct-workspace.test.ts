import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { BusinessCommand, Run, WorkspaceSnapshot } from '@linepin/agent-team-kernel/protocol'
import {
  directWorkspace,
  ownProjects,
  projectChoice,
  projectLabel,
  resolveProject,
} from '../apps/desktop/renderer/direct-workspace'
import { paletteEntries } from '../apps/desktop/renderer/palette-entries'
import { previewContextText, usageDetail, usageText } from '../apps/desktop/renderer/run-usage-text'
import type { WorkspaceActions } from '../apps/desktop/renderer/use-workspace'

const english: Record<string, string> = { 默认工作目录: 'Default workspace' }
const t = (text: string) => english[text] ?? text
const own = { id: 'own', name: '默认工作目录', version: 4 }
const fallback = { id: 'default', name: '默认工作目录', version: 3, isDefault: true }
const workspace = (...projects: object[]) =>
  ({ projects, tasks: [], roles: [] }) as unknown as WorkspaceSnapshot

const actions = (state: WorkspaceSnapshot, id?: string) => {
  const commands: BusinessCommand[] = []
  const execute = async (command: BusinessCommand) => {
    commands.push(command)
    return id ? { id } : undefined
  }
  return { commands, actions: { state, execute } as unknown as WorkspaceActions }
}

test('不选项目时按需建立默认工作目录，已有就直接使用；建立失败不继续发送', async () => {
  const fresh = actions(workspace(own), 'created')
  assert.deepEqual(await resolveProject(fresh.actions, directWorkspace), {
    id: 'created',
    version: 1,
  })
  assert.deepEqual(fresh.commands, [{ type: 'project.ensureDefault' }])

  const existing = actions(workspace(own, fallback))
  assert.equal((await resolveProject(existing.actions, directWorkspace))?.version, 3)
  assert.equal((await resolveProject(existing.actions, 'own'))?.version, 4)
  assert.deepEqual(existing.commands, [])

  assert.equal(await resolveProject(actions(workspace()).actions, directWorkspace), undefined)
})

test('默认工作目录不当作用户的项目展示，名称随语言切换；同名的用户项目不受影响', (context) => {
  const state = workspace(own, fallback)
  assert.deepEqual(
    ownProjects(state).map((item) => item.id),
    ['own'],
  )
  assert.equal(projectChoice(state, 'default'), directWorkspace)
  assert.equal(projectChoice(state, 'own'), 'own')
  assert.equal(projectLabel(state.projects[0], t), '默认工作目录')
  assert.equal(projectLabel(state.projects[1], t), 'Default workspace')
  // 快捷键提示会读取平台标记，这里只需要一个空的页面根节点。
  Object.assign(globalThis, { document: { documentElement: { dataset: {} } } })
  context.after(() => Reflect.deleteProperty(globalThis, 'document'))
  const projects = paletteEntries(state, {} as never, t).filter((item) => item.group === '项目')
  assert.deepEqual(
    projects.map((item) => item.id),
    ['project:direct', 'project:own'],
  )
})

test('用量只显示 CLI 回报的数字：区分本次与会话累计，超过窗口不显示比例，没有回报就不显示', () => {
  const run = (cli: string, usage?: Run['usage']) =>
    ({ roleSnapshot: { cli }, usage }) as unknown as Run
  const usage = { totalTokens: 12345, contextUsedTokens: 90000, contextWindowTokens: 200000 }
  assert.equal(usageText(run('claude', usage), t), '本次用量 12.3K tokens · 上下文 45%')
  assert.equal(usageText(run('codex', { totalTokens: 63521 }), t), '会话累计 63.5K tokens')
  assert.equal(
    usageText(run('claude', { ...usage, contextUsedTokens: 200001 }), t),
    '本次用量 12.3K tokens',
  )
  assert.equal(usageText(run('claude'), t), '')
  assert.equal(usageDetail(usage, t), '上下文 90,000 / 200,000')
  assert.equal(previewContextText({ contextUsedTokens: 90000 } as never, t), '上下文约 90K tokens')
  assert.equal(previewContextText(null, t), '')
})
