import { useEffect, useState } from 'react'
import { activitySchema, type Activity } from '@linepin/agent-team-kernel/protocol'
import { useI18n } from './preferences'
import { workflow } from './desktop-api'
import { ExecutionInfo } from './execution-info'
import { activityLines } from './activity-lines'

const useRunActivity = (runId: string, cursor: number) => {
  const [result, setResult] = useState<{ runId: string; items: Activity[] }>()
  const [error, setError] = useState('')
  useEffect(() => {
    let current = true
    void workflow()
      .activity(runId)
      .then((value) => {
        const items = activitySchema.array().parse(value)
        if (current) {
          setResult({ runId, items })
          setError('')
        }
      })
      .catch(() => {
        if (current) setError('日志读取失败，请刷新重试')
      })
    return () => {
      current = false
    }
  }, [runId, cursor])
  return { items: result?.runId === runId ? result.items : [], error }
}

export const RunActivity = ({ runId, cursor }: { runId: string; cursor: number }) => {
  const { t, language } = useI18n()
  const { items, error } = useRunActivity(runId, cursor)
  const lines = activityLines(items)
  return (
    <section className="activity">
      <h3>{t('执行日志')}</h3>
      {items.map(
        (item) => item.execution && <ExecutionInfo key={item.sequence} value={item.execution} />,
      )}
      {error && <p role="alert">{t(error)}</p>}
      {!lines.length && !error && <p className="muted">{t('执行日志尚未产生')}</p>}
      <ol>
        {lines.map((line) => (
          <li key={line.key}>
            <time dateTime={line.occurredAt}>
              {new Date(line.occurredAt).toLocaleTimeString(language)}
            </time>{' '}
            {t(line.label)}
            {line.tool && ` ${line.tool}`}
            {line.count > 1 && <span className="activity-count"> ×{line.count}</span>}
            {line.details.map((detail, index) => (
              <code key={index}>{detail}</code>
            ))}
          </li>
        ))}
      </ol>
    </section>
  )
}
