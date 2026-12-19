import { CreateDialog } from './create-dialog'
import { useI18n } from './preferences'
import type { MarketPreset } from './skill-market-sources'

interface MarketDetailProps {
  preset: MarketPreset
  busy: boolean
  error: string
  dismiss: () => void
  download: () => Promise<string | undefined>
  imported: (id: string) => void
}

export const MarketSkillDetail = ({
  preset,
  busy,
  error,
  dismiss,
  download,
  imported,
}: MarketDetailProps) => {
  const { t, language } = useI18n()
  return (
    <CreateDialog
      title="市场技能详情"
      error={error}
      autoOpen
      hideTrigger
      closeIcon
      onClosed={dismiss}
    >
      {(close) => (
        <form
          onSubmit={(event) => {
            event.preventDefault()
            const form = event.currentTarget
            void download().then((id) => {
              if (!id || !form.isConnected) return
              close()
              imported(id)
            })
          }}
        >
          <h3>{preset.title}</h3>
          <p>{preset.summary[language === 'en' ? 1 : 0]}</p>
          <dl className="object-facts">
            <dt>{t('来源名称')}</dt>
            <dd>{t(preset.source.label ?? preset.source.name)}</dd>
            <dt>{t('许可证')}</dt>
            <dd>{preset.license}</dd>
          </dl>
          <p className="field-note">{t('下载后可查看完整技能说明、许可证原文和文件清单。')}</p>
          <button type="submit" className="primary" disabled={busy}>
            {t(busy ? '正在准备预览…' : '下载预览')}
          </button>
        </form>
      )}
    </CreateDialog>
  )
}
