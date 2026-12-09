import type { ModelProfile, Task, WorkspaceSnapshot } from '@weftpilot/agent-team-kernel/protocol'
import { latestVersions } from './object-versions'

export const modelRefKey = (model: Pick<ModelProfile, 'id' | 'version'>) =>
  `${model.id}@${model.version}`

export const taskModelOptions = (state: WorkspaceSnapshot, task: Task, selection: string) => {
  const role = latestVersions(state.roles).find((item) => item.id === task.roleId)
  const compatible = state.models.filter((profile) => profile.cli === role?.cli)
  const options = latestVersions(compatible)
  const selected = compatible.find((profile) => modelRefKey(profile) === selection)
  if (selected && !options.includes(selected)) options.push(selected)
  return { role, options, selected }
}
