import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { WorkspaceSnapshot } from '@linepin/agent-team-kernel/protocol'
import {
  filterEntries,
  paletteEntries,
  type PaletteEntry,
  type PaletteTargets,
} from '../apps/desktop/renderer/palette-entries'
import { matchShortcut } from '../apps/desktop/renderer/shortcuts'
import { attentionItems, resolvedItems } from '../apps/desktop/renderer/attention-items'

const entry = (group: PaletteEntry['group'], label: string, detail = ''): PaletteEntry => ({
  id: `${group}:${label}`,
  group,
  label,
  detail,
  icon: 'file',
  run: () => undefined,
})
const key = (value: string, held: Partial<KeyboardEvent> = {}) => ({
  key: value,
  ctrlKey: false,
  metaKey: false,
  altKey: false,
  shiftKey: false,
  ...held,
})

test('命令面板按空格分词匹配标题与项目名，不区分大小写', () => {
  const entries = [entry('对话', '增加 CSV 导出', '报表服务'), entry('项目', '报表服务')]
  const labels = (query: string) => filterEntries(entries, query).map((item) => item.label)
  assert.deepEqual(labels('csv 报表'), ['增加 CSV 导出'])
  assert.deepEqual(labels('  '), ['增加 CSV 导出', '报表服务'])
  assert.deepEqual(labels('不存在'), [])
})

test('对话过多时只列前 30 条，操作与项目不受影响', () => {
  const entries = [
    ...Array.from({ length: 40 }, (_, index) => entry('对话', `对话 ${index}`)),
    entry('项目', '报表服务'),
  ]
  assert.equal(filterEntries(entries, '').length, 31)
  assert.equal(filterEntries(entries, '对话 39')[0]?.label, '对话 39')
})

test('对话目标也能搜到；团队子任务只在有搜索词时出现', () => {
  const entries = [
    { ...entry('对话', '修复登录'), text: '验证码过期后无法重试' },
    { ...entry('对话', '复核登录'), nested: true },
  ]
  const labels = (query: string) => filterEntries(entries, query).map((item) => item.label)
  assert.deepEqual(labels(''), ['修复登录'])
  assert.deepEqual(labels('验证码'), ['修复登录'])
  assert.deepEqual(labels('登录'), ['修复登录', '复核登录'])
})

test('快捷键只认平台主修饰键，不抢占输入法、Alt 与 Shift 组合', () => {
  assert.equal(matchShortcut(key('K', { ctrlKey: true }), false), 'palette')
  assert.equal(matchShortcut(key('k', { metaKey: true }), true), 'palette')
  assert.equal(matchShortcut(key('k', { metaKey: true }), false), undefined)
  assert.equal(matchShortcut(key('k', { ctrlKey: true }), true), undefined)
  assert.equal(matchShortcut(key('k', { ctrlKey: true, shiftKey: true }), false), undefined)
  assert.equal(matchShortcut(key('n', { ctrlKey: true, altKey: true }), false), undefined)
  assert.equal(matchShortcut(key('n'), false), undefined)
  assert.equal(matchShortcut(key('ArrowDown', { ctrlKey: true }), false), 'next')
})

test('待处理先列提问与审批，同一对话不重复出现；已处理的请求单独保留', () => {
  const task = (id: string, status: string) => ({
    id,
    status,
    title: id,
    projectId: 'p',
    createdAt: id,
    dependsOn: [],
  })
  const request = (id: string, taskId: string, status: string) => ({
    id,
    taskId,
    runId: 'r',
    status,
  })
  const state = {
    projects: [{ id: 'p', name: '项目' }],
    tasks: [task('1', 'in_review'), task('2', 'in_progress'), task('3', 'todo')],
    runs: [],
    humanRequests: [request('a', '2', 'pending'), request('b', '3', 'approved')],
    deliveries: [],
    acceptances: [],
  } as unknown as WorkspaceSnapshot
  assert.deepEqual(
    attentionItems(state).map((item) => [item.kind, item.task.id, item.project?.name]),
    [
      ['request', '2', '项目'],
      ['task', '1', '项目'],
    ],
  )
  assert.deepEqual(
    resolvedItems(state).map((item) => item.key),
    ['b'],
  )
})

test('回复和后续消息里的词能搜到对话', (context) => {
  // 快捷键提示要读取平台标记。
  Object.assign(globalThis, { document: { documentElement: { dataset: {} } } })
  context.after(() => Reflect.deleteProperty(globalThis, 'document'))
  const state = {
    projects: [],
    tasks: [
      {
        id: 't1',
        title: '登录',
        goal: '修复',
        projectId: 'p',
        createdAt: '1',
        supplements: [{ text: '加上重试' }],
      },
      { id: 't2', title: '导出', goal: '修复', projectId: 'p', createdAt: '2' },
    ],
    deliveries: [{ taskId: 't2', answer: '根因是时区换算' }],
  } as unknown as WorkspaceSnapshot
  const entries = paletteEntries(state, {} as PaletteTargets, (text) => text)
  const labels = (query: string) => filterEntries(entries, query).map((item) => item.label)
  assert.deepEqual(labels('时区'), ['导出'])
  assert.deepEqual(labels('重试'), ['登录'])
})
