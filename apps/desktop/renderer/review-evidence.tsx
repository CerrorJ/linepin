import { useState } from 'react'
import type { Run, Task, WorkspaceSnapshot } from '@linepin/agent-team-kernel/protocol'
import { useI18n } from './preferences'
import { teamSteps, teamReview, teamReviewLabels } from './team-progress'
import { RunActivity } from './run-activity'
import { parseUnifiedDiff } from './diff-summary'

/** 报告原文与工具证据分开显示。命令发起记录不能证明测试通过。 */
export const ReviewEvidence = ({
  task,
  run,
  state,
}: {
  task: Task
  run: Run
  state: WorkspaceSnapshot
}) => {
  const { t } = useI18n()
  const [show, setShow] = useState(false)
  const steps = task.collaboration
    ? teamSteps(state, task.id).filter((s) => s.task.dispatch?.leadRunId === run.id)
    : []
  return (
    <details className="review-evidence" onToggle={(event) => setShow(event.currentTarget.open)}>
      <summary>
        {t('复核与验证依据')}{' '}
        {task.collaboration && ' · ' + t(teamReviewLabels[teamReview(steps, run.id)])}
      </summary>
      {show && (
        <>
          <RunBasis run={run} />
          {steps.map(({ task: child, run: member, delivery }) => (
            <section key={child.id}>
              <strong>
                {member?.roleSnapshot.name} · {child.title}
              </strong>
              {delivery && (
                <p>
                  {parseUnifiedDiff(delivery.contributionDiff ?? delivery.diff)
                    .map((f) => f.path)
                    .join(' · ')}
                </p>
              )}
              <pre>{delivery?.answer || t('暂无交付说明')}</pre>
              {member && <RunActivity runId={member.id} cursor={member.version} />}
            </section>
          ))}
          <RunActivity runId={run.id} cursor={run.version} />
        </>
      )}
    </details>
  )
}
const RunBasis = ({ run }: { run: Run }) => {
  const { t } = useI18n()
  return (
    <>
      {' '}
      <p>
        {t('第 N 次执行').replace('N', String(run.attempt))} ·{' '}
        <code>
          {run.executionBranch} {run.baselineCommit.slice(0, 8)}
        </code>
      </p>
      <p>
        {t('验收条件')} · {run.acceptanceSnapshot}
      </p>
      <p>{t('以下为成员报告和命令记录，未独立确认测试结果。')}</p>
    </>
  )
}
