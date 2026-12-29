import type { WorkspaceSnapshot } from '@linepin/agent-team-kernel/protocol'
import type { IconName } from './icon-paths'
import { directWorkspace, ownProjects, projectLabel } from './direct-workspace'
import type { NavigationId } from './navigation'
import { shortcutHint } from './shortcuts'

export interface PaletteEntry {
  id: string
  group: '操作' | '对话' | '项目'
  label: string
  detail?: string
  hint?: string
  icon: IconName
  /** 只参与匹配、不显示的正文：对话目标、后续消息和回复。 */
  text?: string
  /** 团队子任务归在团队对话里，只在输入搜索词后出现。 */
  nested?: boolean
  run: () => void
}

export interface PaletteTargets {
  create: () => void
  navigate: (page: NavigationId) => void
  openTask: (id: string) => void
  openProject: (id: string) => void
  toggleTheme: () => void
}

const conversationLimit = 30

/** 操作在前，其次是对话（新的在前）和项目；用户输入的标题原样显示，不翻译。 */
export const paletteEntries = (
  state: WorkspaceSnapshot | undefined,
  targets: PaletteTargets,
  t: (text: string) => string,
): PaletteEntry[] => [
  ...actionEntries(targets, t),
  ...conversationEntries(state, targets, t),
  {
    id: `project:${directWorkspace}`,
    group: '项目',
    label: t('不选项目'),
    detail: t('新建对话'),
    icon: 'plus',
    run: () => targets.openProject(directWorkspace),
  },
  ...ownProjects(state).map((project) => ({
    id: `project:${project.id}`,
    group: '项目' as const,
    label: project.name,
    detail: t('新建对话'),
    icon: 'folder' as const,
    run: () => targets.openProject(project.id),
  })),
]

const actionEntries = (targets: PaletteTargets, t: (text: string) => string): PaletteEntry[] => {
  const page = (id: NavigationId, label: string, icon: IconName) => ({
    id: `page:${id}`,
    group: '操作' as const,
    label: t(label),
    icon,
    run: () => targets.navigate(id),
  })
  return [
    {
      id: 'create',
      group: '操作',
      label: t('新对话'),
      hint: shortcutHint('create'),
      icon: 'plus',
      run: targets.create,
    },
    page('attention', '需要你处理', 'inbox'),
    page('schedules', '定时任务', 'clock'),
    page('projects', '全部项目', 'folder'),
    page('roles', '角色', 'user'),
    page('teams', '团队', 'team'),
    page('skills', '技能', 'spark'),
    { ...page('settings', '设置', 'settings'), hint: shortcutHint('settings') },
    {
      id: 'theme',
      group: '操作',
      label: t('切换明暗主题'),
      icon: 'refresh',
      run: targets.toggleTheme,
    },
  ]
}

const conversationEntries = (
  state: WorkspaceSnapshot | undefined,
  targets: PaletteTargets,
  t: (text: string) => string,
): PaletteEntry[] => {
  const answers = answersByTask(state)
  const projects = new Map(state?.projects.map((item) => [item.id, projectLabel(item, t)]))
  return (state?.tasks ?? [])
    .filter((task) => !task.archivedAt && task.purpose !== 'role_trial')
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map((task) => ({
      id: `task:${task.id}`,
      group: '对话' as const,
      label: task.title,
      detail: projects.get(task.projectId) ?? '',
      text: [task.goal, ...(answers.get(task.id) ?? [])].join('\n'),
      nested: Boolean(task.parentTaskId),
      icon: 'file' as const,
      run: () => targets.openTask(task.id),
    }))
}

/** 后续消息和每次回复；用户常记得回复里的词，而不是自己起的标题。 */
const answersByTask = (state: WorkspaceSnapshot | undefined) => {
  const texts = new Map<string, string[]>()
  const add = (id: string, text: string) => {
    const list = texts.get(id)
    if (list) list.push(text)
    else texts.set(id, [text])
  }
  for (const task of state?.tasks ?? [])
    for (const note of task.supplements ?? []) add(task.id, note.text)
  for (const delivery of state?.deliveries ?? []) add(delivery.taskId, delivery.answer)
  return texts
}

/** 按空格分词，标题、项目名、目标或回复包含全部词即匹配；无输入时只列最近的对话。 */
export const filterEntries = (entries: PaletteEntry[], query: string): PaletteEntry[] => {
  const words = query.toLocaleLowerCase().split(/\s+/).filter(Boolean)
  const matched = entries.filter((entry) => {
    if (entry.nested && !words.length) return false
    const text = [entry.label, entry.detail, entry.text].join(' ').toLocaleLowerCase()
    return words.every((word) => text.includes(word))
  })
  let conversations = 0
  return matched.filter((entry) => entry.group !== '对话' || ++conversations <= conversationLimit)
}
