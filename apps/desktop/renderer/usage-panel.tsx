import { useState } from 'react'
import type { WorkspaceSnapshot } from '@linepin/agent-team-kernel/protocol'
import { cliDisplayName } from './default-executors'
import { projectLabel } from './direct-workspace'
import { useI18n } from './preferences'
import { tokenText } from './run-usage-text'
import { readUsageLimit, saveUsageLimit } from './usage-reminder'
import { usagePeriods, usageSummary, type UsagePeriod } from './usage-summary'
import './usage-panel.css'

export const UsagePanel = ({ state }: { state: WorkspaceSnapshot | undefined }) => {
  const { t } = useI18n()
  const [period, setPeriod] = useState<UsagePeriod>('本月')
  if (!state) return <p role="status">{t('内核状态待刷新')}</p>
  const summary = usageSummary(state, period, new Date())
  return (
    <section className="usage-panel" aria-label={t('用量')}>
      <h2>{t('用量')}</h2>
      <p>{t('按 CLI 回报的数字统计，包含缓存读取。实际费用以服务商账单为准。')}</p>
      <PeriodField value={period} change={setPeriod} />
      <p className="usage-total">
        <strong>{tokenText(summary.total)}</strong> tokens ·{' '}
        {t('N 次执行').replace('N', String(summary.runs))}
      </p>
      {summary.unknown > 0 && (
        <p className="field-note">
          {t('另有 N 次执行没有可用的数字，未计入。').replace('N', String(summary.unknown))}
        </p>
      )}
      <UsageRows
        title="按 CLI"
        rows={summary.clis.map(([cli, tokens]) => [
          cliDisplayName[cli as keyof typeof cliDisplayName] ?? cli,
          tokens,
        ])}
        total={summary.total}
      />
      <UsageRows
        title="按项目"
        rows={summary.projects.map(([id, tokens]) => [
          projectLabel(
            state.projects.find((project) => project.id === id),
            t,
          ),
          tokens,
        ])}
        total={summary.total}
      />
      <UsageLimit />
    </section>
  )
}

const PeriodField = ({
  value,
  change,
}: {
  value: UsagePeriod
  change: (value: UsagePeriod) => void
}) => {
  const { t } = useI18n()
  return (
    <label>
      {t('时间范围')}
      <select
        value={value}
        onChange={(event) =>
          change(usagePeriods.find((item) => item === event.target.value) ?? '本月')
        }
      >
        {usagePeriods.map((item) => (
          <option key={item} value={item}>
            {t(item)}
          </option>
        ))}
      </select>
    </label>
  )
}

const UsageRows = ({
  title,
  rows,
  total,
}: {
  title: string
  rows: [string, number][]
  total: number
}) => {
  const { t } = useI18n()
  if (!rows.length) return null
  return (
    <>
      <h3>{t(title)}</h3>
      <ul className="usage-rows">
        {rows.map(([label, tokens], index) => (
          <li key={index}>
            <span>{label}</span>
            <progress aria-hidden="true" max={total || 1} value={tokens} />
            <span>{tokenText(tokens)}</span>
          </li>
        ))}
      </ul>
    </>
  )
}

const UsageLimit = () => {
  const { t } = useI18n()
  const [value, setValue] = useState(() => String(readUsageLimit() ?? ''))
  return (
    <label>
      {t('每月用量提醒（百万 tokens，留空不提醒）')}
      <input
        type="number"
        min={0}
        step="any"
        value={value}
        onChange={(event) => {
          setValue(event.target.value)
          saveUsageLimit(Number(event.target.value) || undefined)
        }}
      />
      <span className="field-note">
        {t('只在界面里提醒，不会停止执行，也不影响服务商的额度。')}
      </span>
    </label>
  )
}
