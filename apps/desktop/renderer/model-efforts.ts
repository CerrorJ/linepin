import type { ModelProfile } from '@linepin/agent-team-kernel/protocol'
import type { ModelChoice, roleDefaultModel } from './conversation-engine'
import type { CliModel } from './use-cli-models'

/** CLI 没有说明时提供的通用档位：两种 CLI 都接受，是否生效以实际执行为准。 */
const commonEfforts = ['low', 'medium', 'high', 'xhigh', 'max']

export interface EffortTarget {
  /** 自定义模型服务不在 CLI 的模型列表里，不能套用同名模型的档位。 */
  custom: boolean
  /** 空字符串表示 CLI 的默认模型。 */
  model: string
}

type Profile = Pick<ModelProfile, 'provider' | 'model'>

const profileTarget = (profile: Profile): EffortTarget => ({
  custom: profile.provider !== 'cli-managed',
  model: profile.model,
})

/** 找出这次选择实际会用的模型；“默认”先看角色，再看 CLI。 */
export const effortTarget = (
  choice: Pick<ModelChoice, 'model'>,
  fallback: ReturnType<typeof roleDefaultModel>,
  profiles: ModelProfile[],
): EffortTarget => {
  if (choice.model.startsWith('model:'))
    return { custom: false, model: choice.model.slice('model:'.length) }
  if (choice.model) {
    const profile = profiles.find((item) => choice.model === `profile:${item.id}@${item.version}`)
    return profile ? profileTarget(profile) : { custom: true, model: '' }
  }
  if (fallback?.modelProfileSnapshot) return profileTarget(fallback.modelProfileSnapshot)
  return { custom: false, model: fallback?.model ?? '' }
}

/** 档位以 CLI 对该模型的说明为准；空数组表示该模型不能调整强度。 */
export const supportedEfforts = (models: CliModel[], target?: EffortTarget): string[] => {
  if (!target || target.custom) return commonEfforts
  const model = models.find((item) => (target.model ? item.id === target.model : item.isDefault))
  return model?.efforts ?? commonEfforts
}

export const keepSupportedEffort = (choice: ModelChoice, efforts: string[]): ModelChoice =>
  efforts.includes(choice.effort) ? choice : { ...choice, effort: '' }

const labels = new Map([
  ['low', '低强度'],
  ['medium', '中强度'],
  ['high', '高强度'],
  ['xhigh', '超高强度'],
  ['max', '最高强度'],
  ['ultra', 'Ultra（自动拆分任务）'],
])

/** CLI 新增的档位先按原名显示，不等待界面更新。 */
export const effortLabel = (effort: string): string => labels.get(effort) ?? effort
