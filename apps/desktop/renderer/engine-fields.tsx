import type { WorkspaceSnapshot } from '@linepin/agent-team-kernel/protocol'
import { CliGlyph } from './cli-glyph'
import { profileOptions, type ModelChoice, type roleDefaultModel } from './conversation-engine'
import { cliDisplayName, executorClis, type ExecutorCli } from './default-executors'
import { EffortOptions } from './effort-options'
import { effortTarget, keepSupportedEffort, supportedEfforts } from './model-efforts'
import { useI18n } from './preferences'
import { readCliModels, useCliModels } from './use-cli-models'
import './engine-fields.css'

interface EngineContext {
  state: Pick<WorkspaceSnapshot, 'models'>
  cli: ExecutorCli
  choice: ModelChoice
  /** 角色在当前 CLI 上的默认模型；没有时“默认”就是 CLI 自己的默认模型。 */
  fallback: ReturnType<typeof roleDefaultModel>
  change: (choice: ModelChoice) => void
  disabled: boolean
}

/** 用什么做：CLI、模型和推理强度。运行中只允许准备下一轮模型。 */
export const EngineFields = ({
  changeCli,
  lockModel = false,
  ...context
}: EngineContext & { changeCli?: (cli: ExecutorCli) => void; lockModel?: boolean }) => (
  <div className="engine-fields">
    <CliField cli={context.cli} change={changeCli} disabled={context.disabled} />
    <ModelField key={context.cli} {...context} disabled={context.disabled || lockModel} />
    <EffortField {...context} disabled={context.disabled || lockModel} />
  </div>
)

const CliField = ({
  cli,
  change,
  disabled,
}: {
  cli: ExecutorCli
  change: ((cli: ExecutorCli) => void) | undefined
  disabled: boolean
}) => {
  const { t } = useI18n()
  if (!change)
    return (
      <span className="engine-cli" title={t('执行结束后可以切换 CLI')}>
        <CliGlyph cli={cli} size={14} />
        {cliDisplayName[cli]}
      </span>
    )
  return (
    <span className="engine-cli">
      <CliGlyph cli={cli} size={14} />
      <select
        name="cli"
        aria-label={t('执行 CLI')}
        value={cli}
        disabled={disabled}
        onChange={(event) => change(event.target.value as ExecutorCli)}
      >
        {executorClis.map((item) => (
          <option key={item} value={item}>
            {cliDisplayName[item]}
          </option>
        ))}
      </select>
    </span>
  )
}

const readOption = '$read'

const ModelField = ({ state, cli, choice, fallback, change, disabled }: EngineContext) => {
  const { t } = useI18n()
  const catalog = useCliModels(cli)
  const profiles = profileOptions(state.models, cli, choice.model)
  const native = catalog.models.map((model) => ({ key: `model:${model.id}`, label: model.name }))
  const known = [...profiles, ...native].some((option) => option.key === choice.model)
  return (
    <select
      name="model"
      aria-label={t('模型')}
      value={choice.model}
      disabled={disabled}
      onChange={(event) => {
        if (event.target.value === readOption) return void readCliModels(cli)
        // 各模型支持的档位不同，换模型后不沿用新模型没有的强度。
        const next = { ...choice, model: event.target.value }
        const target = effortTarget(next, fallback, state.models)
        change(keepSupportedEffort(next, supportedEfforts(catalog.models, target)))
      }}
    >
      <option value="">{defaultLabel(fallback, t)}</option>
      {choice.model && !known && (
        <option value={choice.model}>{unlistedLabel(choice.model, t)}</option>
      )}
      {profiles.length > 0 && (
        <optgroup label={t('模型配置')}>
          {profiles.map((option) => (
            <option key={option.key} value={option.key}>
              {option.label}
              {option.outdated && ` · ${t('旧版本')}`}
            </option>
          ))}
        </optgroup>
      )}
      <optgroup label={t('CLI 模型')}>
        {native.map((option) => (
          <option key={option.key} value={option.key}>
            {option.label}
          </option>
        ))}
        {cli !== 'agy' && catalog.state !== 'ready' && (
          <option value={readOption} disabled={catalog.state === 'reading'}>
            {t(catalogLabels[catalog.state])}
          </option>
        )}
      </optgroup>
    </select>
  )
}

const catalogLabels = {
  idle: '读取 CLI 模型列表',
  reading: '正在读取 CLI 模型列表…',
  failed: '读取失败，点此重试',
} as const

type Translate = (text: string) => string

const defaultLabel = (fallback: EngineContext['fallback'], t: Translate) => {
  const model = fallback?.modelProfileSnapshot?.name || fallback?.model
  return model ? `${t('角色默认')} · ${model}` : t('默认模型')
}

/** CLI 列表尚未读取时仍按原名称显示已选模型；模型配置被删除则如实说明。 */
const unlistedLabel = (model: string, t: Translate) =>
  model.startsWith('model:') ? model.slice('model:'.length) : t('原模型配置不可用')

const EffortField = ({ state, cli, choice, fallback, change, disabled }: EngineContext) => {
  const { t } = useI18n()
  const catalog = useCliModels(cli)
  const target = effortTarget(choice, fallback, state.models)
  const efforts = supportedEfforts(catalog.models, target)
  const unread = target.custom || catalog.state === 'ready' ? undefined : catalog.state
  return (
    <select
      name="effort"
      aria-label={t('推理强度')}
      title={efforts.length ? undefined : t('当前模型不能调整强度')}
      value={choice.effort}
      disabled={disabled}
      onChange={(event) => {
        if (event.target.value === readOption) return void readCliModels(cli)
        change({ ...choice, effort: event.target.value })
      }}
    >
      <EffortOptions efforts={efforts} selected={choice.effort} emptyLabel="默认强度" />
      {cli !== 'agy' && unread && (
        <option value={readOption} disabled={unread === 'reading'}>
          {t(effortCatalogLabels[unread])}
        </option>
      )}
    </select>
  )
}

const effortCatalogLabels = {
  idle: '读取模型支持的强度',
  reading: '正在读取 CLI 模型列表…',
  failed: '读取失败，点此重试',
} as const
