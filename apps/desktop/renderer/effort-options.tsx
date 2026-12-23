import { effortLabel } from './model-efforts'
import { useI18n } from './preferences'

/** 已保存但当前模型没有的档位仍然列出并注明，不悄悄改成别的强度。 */
export const EffortOptions = ({
  efforts,
  selected,
  emptyLabel,
}: {
  efforts: string[]
  selected: string
  emptyLabel: string
}) => {
  const { t } = useI18n()
  return (
    <>
      <option value="">{t(emptyLabel)}</option>
      {efforts.map((effort) => (
        <option key={effort} value={effort}>
          {t(effortLabel(effort))}
        </option>
      ))}
      {selected && !efforts.includes(selected) && (
        <option value={selected}>
          {t(effortLabel(selected))} · {t('当前模型不支持')}
        </option>
      )}
    </>
  )
}
