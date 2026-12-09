import type { TaskTimelineEvent, WorkspaceSnapshot } from '@weftpilot/agent-team-kernel/protocol'
import { useLayoutEffect, useRef } from 'react'
import { CreateDialog } from './create-dialog'
import { CliIdentity } from './cli-identity'
import { runLabel } from './task-status'
import { useI18n } from './preferences'
import { useTaskTimeline } from './use-task-timeline'
import './team-timeline.css'

interface TimelineContext {
  taskId: string
  state: WorkspaceSnapshot
  openTask: (id: string) => void
}

export const TeamTimeline = (context: TimelineContext) => (
  <CreateDialog title="团队交接时间线" trigger="查看时间线" primary={false} error="" closeIcon>
    {(close) => (
      <TimelineContent
        {...context}
        openTask={(id) => {
          close()
          context.openTask(id)
        }}
      />
    )}
  </CreateDialog>
)

const TimelineContent = ({ taskId, state, openTask }: TimelineContext) => {
  const { t } = useI18n()
  const { page, loading, error, load, addedSequence } = useTaskTimeline(taskId)
  const anchor = useTimelineAnchor(addedSequence)
  return (
    <div className="team-timeline" ref={anchor}>
      <div className="team-timeline-toolbar">
        <button
          type="button"
          aria-disabled={loading}
          onClick={() => {
            if (loading) return
            anchor.current?.scrollTo({ top: 0 })
            void load()
          }}
        >
          {t('查看最新记录')}
        </button>
      </div>
      {loading && <p role="status">{t('正在读取团队时间线')}</p>}
      {error && <p role="alert">{t(error)}</p>}
      {page && (
        <ol aria-label={t('团队交接记录')}>
          {page.events.map((event) => (
            <TimelineRow key={event.sequence} event={event} state={state} openTask={openTask} />
          ))}
        </ol>
      )}
      {page?.nextBefore != null && (
        <button
          type="button"
          disabled={loading}
          onClick={() => void load(page.nextBefore ?? undefined)}
        >
          {t('加载更早的记录')}
        </button>
      )}
    </div>
  )
}

const TimelineRow = ({
  event,
  state,
  openTask,
}: {
  event: TaskTimelineEvent
  state: WorkspaceSnapshot
  openTask: (id: string) => void
}) => {
  const { t, language } = useI18n()
  const task = state.tasks.find((item) => item.id === event.taskId)
  return (
    <li tabIndex={-1} data-timeline-sequence={event.sequence}>
      <div className="team-timeline-event">
        {task && (
          <button type="button" onClick={() => openTask(task.id)}>
            {task.title}
          </button>
        )}
        <span>{t(timelineLabel(event))}</span>
        <time dateTime={event.occurredAt}>
          {new Date(event.occurredAt).toLocaleString(language)}
        </time>
      </div>
      {'actor' in event && (
        <p>
          {event.actor.name} · <CliIdentity cli={event.actor.cli} />
        </p>
      )}
      {event.kind === 'inputs_applied' && (
        <ul>
          {event.deliveryIds.map((id) => (
            <TimelineDelivery key={id} id={id} state={state} />
          ))}
        </ul>
      )}
    </li>
  )
}

const useTimelineAnchor = (sequence: number | undefined) => {
  const scrollArea = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    if (sequence === undefined) return
    const item = scrollArea.current?.querySelector<HTMLElement>(
      `[data-timeline-sequence="${sequence}"]`,
    )
    item?.focus({ preventScroll: true })
    item?.scrollIntoView({ block: 'center' })
  }, [sequence])
  return scrollArea
}

const TimelineDelivery = ({ id, state }: { id: string; state: WorkspaceSnapshot }) => {
  const delivery = state.deliveries.find((item) => item.id === id)
  const task = state.tasks.find((item) => item.id === delivery?.taskId)
  return (
    <li>
      {task?.title ?? id.slice(0, 8)}
      {delivery && ` · v${delivery.version}`}
    </li>
  )
}

const timelineLabel = (event: TaskTimelineEvent): string => {
  switch (event.kind) {
    case 'task_created':
      return '任务已建立'
    case 'run_state':
      return runLabel(event)
    case 'activity':
      return event.label
    case 'delivery':
      return '记录交付产物'
    case 'review':
      return event.decision === 'accepted' ? '通过验收' : '验收退回'
    case 'inputs_applied':
      return '已应用上游交付'
  }
}
