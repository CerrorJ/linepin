import type { Project, WorkspaceSnapshot } from '@linepin/agent-team-kernel/protocol'
import type { WorkspaceActions } from './use-workspace'

/** 不选项目时的占位。默认工作目录到第一次发送才由内核建立，在那之前没有项目 ID。 */
export const directWorkspace = 'direct'

type Projects = Pick<WorkspaceSnapshot, 'projects'>

export const defaultProject = (state: Projects | undefined): Project | undefined =>
  state?.projects.find((project) => project.isDefault)

/** 用户自己添加的项目；默认工作目录由内核提供，不当作项目展示。 */
export const ownProjects = (state: Projects | undefined): Project[] =>
  (state?.projects ?? []).filter((project) => !project.isDefault)

/** 项目名是用户内容，原样显示；默认工作目录是界面文字，随语言切换。 */
export const projectLabel = (project: Project | undefined, t: (text: string) => string): string =>
  project?.isDefault ? t('默认工作目录') : (project?.name ?? '')

/** 占位在默认工作目录建立之前没有对应的项目。 */
export const workspaceProject = (state: Projects | undefined, choice: string) =>
  choice === directWorkspace
    ? defaultProject(state)
    : state?.projects.find((project) => project.id === choice)

/** 界面用占位表示默认工作目录，建立前后保持同一份草稿和同一个选中项。 */
export const projectChoice = (state: Projects | undefined, id: string): string =>
  id && id === defaultProject(state)?.id ? directWorkspace : id

/** 发送前换成内核认识的项目；刚建立的默认工作目录版本固定为 1。 */
export const resolveProject = async (
  actions: WorkspaceActions,
  choice: string,
): Promise<Pick<Project, 'id' | 'version'> | undefined> => {
  if (choice !== directWorkspace) return workspaceProject(actions.state, choice)
  const existing = defaultProject(actions.state)
  if (existing) return existing
  const receipt = await actions.execute({ type: 'project.ensureDefault' })
  return receipt && { id: receipt.id, version: 1 }
}
