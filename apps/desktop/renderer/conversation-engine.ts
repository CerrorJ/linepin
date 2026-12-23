import type {
  ModelProfile,
  RoleVersion,
  Task,
  WorkspaceSnapshot,
} from '@linepin/agent-team-kernel/protocol'
import type { ExecutorCli } from './default-executors'
import { latestVersions } from './object-versions'

export type EngineModel = NonNullable<NonNullable<Task['engine']>['selection']>
export type ReasoningEffort = EngineModel['reasoningEffort']

/**
 * 输入框里的模型选择。model 为空表示跟随角色或 CLI 默认值；
 * 其余为 `profile:<id>@<版本>`（已保存的模型配置）或 `model:<名称>`（CLI 自带模型）。
 */
export interface ModelChoice {
  model: string
  effort: ReasoningEffort
}

export const defaultModelChoice: ModelChoice = { model: '', effort: '' }

const profileKey = (ref: { id: string; version: number }) => `profile:${ref.id}@${ref.version}`

type DefaultModel = Pick<RoleVersion, 'cli' | 'model' | 'modelProfileSnapshot'>

/** 角色的默认模型只对它自己的默认 CLI 有意义；改选其他 CLI 后回到该 CLI 的默认模型。 */
export const roleDefaultModel = (
  role: DefaultModel | undefined,
  cli: ExecutorCli,
): DefaultModel | undefined => (role?.cli === cli ? role : undefined)

/** 未做任何选择时返回 undefined，由内核跟随角色当前的默认模型。 */
export const engineModel = (
  choice: ModelChoice,
  fallback: DefaultModel | undefined,
): EngineModel | undefined => {
  const { model, effort } = choice
  if (model.startsWith('profile:')) {
    const [id = '', version] = model.slice('profile:'.length).split('@')
    return {
      modelProfileRef: { id, version: Number(version) },
      model: '',
      reasoningEffort: effort,
    }
  }
  if (model.startsWith('model:'))
    return { modelProfileRef: null, model: model.slice('model:'.length), reasoningEffort: effort }
  if (!effort) return undefined
  // 只调强度时要把默认模型一并写明，否则内核会改用 CLI 默认模型。
  const profile = fallback?.modelProfileSnapshot
  return {
    modelProfileRef: profile ? { id: profile.id, version: profile.version } : null,
    model: fallback?.model ?? '',
    reasoningEffort: effort,
  }
}

/** 把已保存的选择还原为输入框状态；与默认模型相同的部分显示为“默认”。 */
export const savedModelChoice = (
  task: Pick<Task, 'engine' | 'runModelProfileRef'>,
  fallback: DefaultModel | undefined,
): ModelChoice => {
  const selection = task.engine?.selection
  if (!selection)
    return {
      model: task.runModelProfileRef ? profileKey(task.runModelProfileRef) : '',
      effort: '',
    }
  const effort = selection.reasoningEffort
  const inherited = engineModel({ model: '', effort }, fallback)
  if (inherited && JSON.stringify(inherited) === JSON.stringify(selection))
    return { model: '', effort }
  if (selection.modelProfileRef) return { model: profileKey(selection.modelProfileRef), effort }
  return { model: selection.model ? `model:${selection.model}` : '', effort }
}

export interface ModelOption {
  key: string
  label: string
  outdated?: boolean
}

/** 可选的模型配置只取各自最新版本；对话已固定的旧版本仍保留为可见选项。 */
export const profileOptions = (
  models: ModelProfile[],
  cli: ExecutorCli,
  selected: string,
): ModelOption[] => {
  const compatible = models.filter((profile) => profile.cli === cli)
  const latest = latestVersions(compatible)
  const pinned = compatible.find((profile) => profileKey(profile) === selected)
  const shown = pinned && !latest.includes(pinned) ? [...latest, pinned] : latest
  return shown.map((profile) => ({
    key: profileKey(profile),
    label: profile.model ? `${profile.name} · ${profile.model}` : profile.name,
    outdated: !latest.includes(profile),
  }))
}

/** 对话的 CLI 建立后不再改变；升级前的对话以实际执行过的 CLI 为准。 */
export const conversationCli = (
  state: Pick<WorkspaceSnapshot, 'runs'>,
  task: Task,
  role: Pick<RoleVersion, 'cli'> | undefined,
): ExecutorCli | undefined =>
  task.engine?.cli ??
  state.runs.filter((run) => run.taskId === task.id).at(-1)?.roleSnapshot.cli ??
  role?.cli
