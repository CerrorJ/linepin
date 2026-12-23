import { useI18n } from './preferences'
import { localDateTime, weekdays, type TimingDraft, type TimingKind } from './schedule-timing'

const kinds: { id: TimingKind; label: string }[] = [
  { id: 'daily', label: '每天' },
  { id: 'weekly', label: '每周' },
  { id: 'interval', label: '固定间隔' },
  { id: 'once', label: '只执行一次' },
  { id: 'cron', label: 'Cron 表达式' },
]

interface TimingContext {
  timing: TimingDraft
  change: (patch: Partial<TimingDraft>) => void
}

/** 什么时候执行：先选方式，再填该方式需要的内容。 */
export const ScheduleTimingFields = (context: TimingContext) => {
  const { t } = useI18n()
  const { timing, change } = context
  return (
    <fieldset className="schedule-timing">
      <legend>{t('执行时间')}</legend>
      <label>
        {t('重复方式')}
        <select
          value={timing.kind}
          onChange={(event) => change({ kind: event.target.value as TimingKind })}
        >
          {kinds.map((kind) => (
            <option key={kind.id} value={kind.id}>
              {t(kind.label)}
            </option>
          ))}
        </select>
      </label>
      {timing.kind === 'once' && <OnceField {...context} />}
      {timing.kind === 'interval' && <IntervalFields {...context} />}
      {timing.kind === 'weekly' && <WeekdayField {...context} />}
      {(timing.kind === 'daily' || timing.kind === 'weekly') && <ClockField {...context} />}
      {timing.kind === 'cron' && <CronField {...context} />}
    </fieldset>
  )
}

const OnceField = ({ timing, change }: TimingContext) => {
  const { t } = useI18n()
  return (
    <label>
      {t('时间')}
      <input
        type="datetime-local"
        min={localDateTime(new Date())}
        value={timing.runAt}
        onChange={(event) => change({ runAt: event.target.value })}
        required
      />
    </label>
  )
}

/** 与内核一致：最短 1 分钟，最长 24 小时。 */
const IntervalFields = ({ timing, change }: TimingContext) => {
  const { t } = useI18n()
  return (
    <div className="schedule-interval">
      <label>
        {t('间隔')}
        <input
          type="number"
          min={1}
          max={timing.unit === 'hour' ? 24 : 1440}
          step={1}
          value={timing.every || ''}
          onChange={(event) => change({ every: event.target.valueAsNumber || 0 })}
          required
        />
      </label>
      <label>
        {t('单位')}
        <select
          value={timing.unit}
          onChange={(event) => change({ unit: event.target.value as TimingDraft['unit'] })}
        >
          <option value="minute">{t('分钟')}</option>
          <option value="hour">{t('小时')}</option>
        </select>
      </label>
    </div>
  )
}

const WeekdayField = ({ timing, change }: TimingContext) => {
  const { t } = useI18n()
  const { days } = timing
  return (
    <div className="schedule-weekdays" role="group" aria-label={t('星期')}>
      {weekdays.map((day) => {
        const selected = days.includes(day.value)
        return (
          <button
            type="button"
            key={day.value}
            aria-pressed={selected}
            // 至少保留一天，否则这个计划永远不会触发。
            disabled={selected && days.length === 1}
            onClick={() =>
              change({
                days: selected ? days.filter((value) => value !== day.value) : [...days, day.value],
              })
            }
          >
            {t(day.label)}
          </button>
        )
      })}
    </div>
  )
}

const ClockField = ({ timing, change }: TimingContext) => {
  const { t } = useI18n()
  return (
    <label>
      {t('时间')}
      <input
        type="time"
        value={timing.time}
        onChange={(event) => change({ time: event.target.value })}
        required
      />
    </label>
  )
}

const CronField = ({ timing, change }: TimingContext) => {
  const { t } = useI18n()
  return (
    <label>
      {t('Cron 表达式')}
      <input
        value={timing.expression}
        maxLength={100}
        spellCheck={false}
        onChange={(event) => change({ expression: event.target.value })}
        required
      />
      <small className="field-note">
        {t('五段写法：分 时 日 月 周。时区')} {timing.timezone}
      </small>
    </label>
  )
}
