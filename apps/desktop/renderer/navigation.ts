export const navigation = [
  { id: 'projects', label: '项目' },
  { id: 'attention', label: '需要你处理' },
  { id: 'schedules', label: '定时任务' },
  { id: 'roles', label: '角色' },
  { id: 'teams', label: '团队' },
  { id: 'skills', label: '技能' },
  { id: 'settings', label: '设置' },
] as const

export type NavigationId = (typeof navigation)[number]['id']

/** 侧栏底部只放低频配置入口；角色与团队合并为“成员”，进入后用页签切换。 */
export const footerNavigation = [
  { id: 'roles', label: '成员', pages: ['roles', 'teams'] },
  { id: 'skills', label: '技能', pages: ['skills'] },
  { id: 'settings', label: '设置', pages: ['settings'] },
] as const satisfies readonly { id: NavigationId; label: string; pages: readonly NavigationId[] }[]

export interface TaskEntry {
  taskId: string
  projectId: string
  visit: number
}
