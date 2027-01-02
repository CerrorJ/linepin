import { useId, useState } from 'react'
import type { useCliCheck } from './use-cli-check'
import { useI18n } from './preferences'

export const CliModelCatalog = ({
  model,
  disabled,
  checks,
  changed,
}: {
  model: string
  disabled: boolean
  /** 所选模型变化时通知，供强度等随模型变化的选项使用。 */
  changed?: (model: string) => void
  checks: ReturnType<typeof useCliCheck>
}) => {
  const { check, results, busy, checking, errorCheck } = checks
  const list = useId()
  const models = results.models?.models ?? []
  const failed = errorCheck === 'models' || Boolean(results.models && !models.length)
  const showRead = checks.cli !== 'agy' && !disabled && !models.length
  return (
    <fieldset className="field-group cli-model-catalog" disabled={disabled}>
      <ModelPicker
        model={model}
        models={models}
        describedBy={showRead ? list : undefined}
        changed={changed}
      />
      {showRead && (
        <ModelStatus
          id={list}
          busy={busy}
          reading={checking === 'models'}
          failed={failed}
          read={() => void check('models')}
        />
      )}
    </fieldset>
  )
}

const ModelPicker = ({
  model,
  models,
  describedBy,
  changed,
}: {
  model: string
  models: { id: string; name: string }[]
  describedBy: string | undefined
  changed: ((model: string) => void) | undefined
}) => {
  const { t } = useI18n()
  const [value, store] = useState(model)
  const setValue = (next: string) => {
    store(next)
    changed?.(next)
  }
  const [custom, setCustom] = useState(false)
  const unlisted = value && !models.some((item) => item.id === value)
  return (
    <>
      <label>
        {t('模型')}
        <select
          aria-describedby={describedBy}
          name={custom ? undefined : 'model'}
          value={custom ? '$custom' : value}
          onChange={(event) => {
            if (event.target.value === '$custom') setCustom(true)
            else {
              setValue(event.target.value)
              setCustom(false)
            }
          }}
        >
          <option value="">{t('由 CLI 决定')}</option>
          {unlisted && <option value={value}>{value}</option>}
          {models.map((model) => (
            <option value={model.id} key={model.id}>
              {model.name}
              {model.name !== model.id && ' · ' + model.id}
            </option>
          ))}
          <option value="$custom">{t('手动输入模型')}</option>
        </select>
      </label>
      {custom && <CustomModelField value={value} change={setValue} />}
    </>
  )
}

const CustomModelField = ({
  value,
  change,
}: {
  value: string
  change: (value: string) => void
}) => {
  const { t } = useI18n()
  return (
    <label>
      {t('模型名称')}
      <input
        name="model"
        value={value}
        maxLength={200}
        onChange={(event) => change(event.target.value)}
      />
    </label>
  )
}

const ModelStatus = ({
  id,
  busy,
  failed,
  reading,
  read,
}: {
  id: string
  busy: boolean
  failed: boolean
  reading: boolean
  read: () => void
}) => {
  const { t } = useI18n()
  return (
    <div id={id} className="field-note" role="status">
      {failed && <p>{t('暂时无法读取列表，可使用 CLI 默认模型。')}</p>}
      <button type="button" disabled={busy} onClick={read}>
        {t(reading ? '正在读取 CLI 模型列表…' : '读取 CLI 模型列表')}
      </button>
    </div>
  )
}
