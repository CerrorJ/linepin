import type { CliCheckInput, CliUsage } from '@weftpilot/agent-team-kernel/protocol'
import { useI18n } from './preferences'
import { cliCheckLabels } from './role-environment'
import type { useCliCheck } from './use-cli-check'

export const CliAccountUsage = ({
  cli,
  checks,
}: {
  cli: CliCheckInput['cli']
  checks: ReturnType<typeof useCliCheck>
}) => {
  const { t, language } = useI18n()
  const result = checks.results.usage
  const usage = result?.usage
  const isClaude = cli === 'claude'
  const title = t(isClaude ? 'Claude 上次回传的额度' : '默认 CLI 账户额度')
  const blocked = Object.values(checks.results).some((item) => item?.processState === 'uncertain')
  return (
    <section aria-label={title}>
      <div className="cli-usage-heading">
        <h4>{title}</h4>
        <button
          type="button"
          disabled={checks.busy || blocked}
          onClick={() => void checks.check('usage')}
        >
          {t(isClaude ? '读取上次额度' : '刷新额度')}
        </button>
      </div>
      {usage ? (
        <>
          <QuotaWindows usage={usage} />
          <small className="muted">
            {t('数据时间')} {new Date(usage.observedAt).toLocaleString(language)}
          </small>
        </>
      ) : (
        <p className="muted" role="status">
          {t(result ? cliCheckLabels[result.code] : '尚未检查')}
          {isClaude && ' · ' + t('额度随默认账户执行回传')}
        </p>
      )}
    </section>
  )
}

const QuotaWindows = ({ usage }: { usage: CliUsage }) => {
  const { t, language } = useI18n()
  return (
    <ul className="cli-usage-windows">
      {usage.windows.map((window, index) => (
        <li key={index}>
          <div className="cli-usage-row">
            <span>{quotaWindowLabel(window.minutes, language)}</span>
            <strong>{formatUsedQuota(window.usedPercent, language)}</strong>
          </div>
          <meter
            min={0}
            max={100}
            value={window.usedPercent}
            aria-label={formatUsedQuota(window.usedPercent, language)}
          />
          {window.resetsAt && (
            <small>
              {t(window.resetsAt * 1000 <= Date.now() ? '重置时间已过' : '重置')}{' '}
              {new Date(window.resetsAt * 1000).toLocaleString(language)}
            </small>
          )}
        </li>
      ))}
    </ul>
  )
}

export const quotaWindowLabel = (minutes: number, language: 'zh-CN' | 'en') => {
  const periods = [
    { size: 1440, unit: 'day' },
    { size: 60, unit: 'hour' },
    { size: 1, unit: 'minute' },
  ] as const
  const period = periods.find((item) => minutes % item.size === 0) ?? periods[2]
  return new Intl.NumberFormat(language, { style: 'unit', unit: period.unit }).format(
    minutes / period.size,
  )
}

export const formatUsedQuota = (usedPercent: number, language: 'zh-CN' | 'en') => {
  const display = new Intl.NumberFormat(language, {
    style: 'percent',
    maximumFractionDigits: 1,
  }).format(usedPercent / 100)
  return language === 'zh-CN' ? '已用 ' + display : display + ' used'
}
