import type { Schedule } from '@linepin/agent-team-kernel/protocol'
import { Icon } from './icon'
import { useI18n } from './preferences'
import { ruleText } from './schedule-timing'

export const ConversationSchedules = ({
  schedules,
  open,
}: {
  schedules: Schedule[]
  open: () => void
}) => {
  const { t, language } = useI18n()
  if (!schedules.length) return null
  return (
    <ul className="conversation-schedules" aria-label={t('这段对话创建的定时任务')}>
      {schedules.map((schedule) => (
        <li key={schedule.id}>
          <Icon name="clock" />
          <span>
            <strong>{schedule.title}</strong>
            <small>{ruleText(schedule.rule, t, language)}</small>
          </span>
          <button type="button" className="quiet" onClick={open}>
            {t('查看定时任务')}
          </button>
        </li>
      ))}
    </ul>
  )
}
