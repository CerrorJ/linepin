import type { Run, WorkspaceSnapshot } from '@weftpilot/agent-team-kernel/protocol'
import { useI18n } from './preferences'
import { CliIdentity } from './cli-identity'
import { TeamTimeline } from './team-timeline'

export const TeamActivity = ({
  state,
  runs,
  taskId,
  openTask,
}: {
  state: WorkspaceSnapshot
  runs: Run[]
  taskId: string
  openTask: (id: string) => void
}) => {
  const { t, language } = useI18n()
  const runById = new Map(runs.map((run) => [run.id, run]))
  const recent = state.logs
    .filter((item) => runById.has(item.runId))
    .slice(-8)
    .reverse()
  return (
    <>
      <section className="activity">
        <div className="team-activity-heading">
          <h3>{t('团队执行动态')}</h3>
          <TeamTimeline taskId={taskId} state={state} openTask={openTask} />
        </div>
        {recent.length === 0 && <p className="muted">{t('最近记录中没有该团队的执行日志')}</p>}
        <ol className="team-activity">
          {recent.map((item) => {
            const run = runById.get(item.runId)
            return (
              <li key={item.sequence}>
                {run && (
                  <strong>
                    {run.roleSnapshot.name} · <CliIdentity cli={run.roleSnapshot.cli} />
                  </strong>
                )}
                <span>{item.label}</span>
                <time dateTime={item.occurredAt}>
                  {new Date(item.occurredAt).toLocaleTimeString(language)}
                </time>
              </li>
            )
          })}
        </ol>
      </section>
      <PinnedHandoffs state={state} runs={runs} />
    </>
  )
}

const PinnedHandoffs = ({ state, runs }: { state: WorkspaceSnapshot; runs: Run[] }) => {
  const { t } = useI18n()
  const deliveries = new Map(state.deliveries.map((delivery) => [delivery.id, delivery]))
  const handoffs = runs
    .filter((run) => run.inputTree)
    .flatMap((run) =>
      (run.inputDeliveryIds ?? []).flatMap((id) => {
        const delivery = deliveries.get(id)
        const upstream = state.runs.find((item) => item.id === delivery?.runId)
        return delivery && upstream ? [{ delivery, upstream, downstream: run }] : []
      }),
    )
  if (!handoffs.length) return null
  return (
    <section className="activity">
      <h3>{t('已接收的交付')}</h3>
      <ul className="team-activity">
        {handoffs.map(({ delivery, upstream, downstream }) => (
          <li key={`${downstream.id}:${delivery.id}`}>
            <strong>
              {upstream.roleSnapshot.name} → {downstream.roleSnapshot.name}
            </strong>
            <span>
              <CliIdentity cli={upstream.roleSnapshot.cli} /> →{' '}
              <CliIdentity cli={downstream.roleSnapshot.cli} /> · v{delivery.version}
            </span>
          </li>
        ))}
      </ul>
    </section>
  )
}
