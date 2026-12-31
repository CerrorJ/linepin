import { useState } from 'react'
import {
  pullStatusSchema,
  type Task,
  type WorkspaceSnapshot,
} from '@linepin/agent-team-kernel/protocol'
import { desktop, workflow } from './desktop-api'
import { latestTaskRun } from './task-display'
import { useI18n } from './preferences'

type Pull = NonNullable<ReturnType<typeof pullStatusSchema.parse>>

/** 远端状态只按需读取。发布请求先写入草稿，由所有者核对分支后发送。 */
export const PullPanel = ({
  state,
  task,
  insert,
}: {
  state: WorkspaceSnapshot
  task: Task
  insert: (text: string) => void
}) => {
  const { t } = useI18n()
  const run = latestTaskRun(state.runs, task.id)
  const { pull, notice, busy, check } = usePullStatus()
  if (!run?.executionBranch) return null
  return (
    <section>
      <h3>GitHub · {run.executionBranch}</h3>
      <button type="button" disabled={busy} onClick={() => void check(run.id)}>
        {t('查看 PR 和 CI')}
      </button>
      {task.status === 'done' && run.roleSnapshot.permission === 'workspace-write' && (
        <button
          type="button"
          onClick={() =>
            insert(
              t(
                '请核对分支和改动，检查现有 PR。若尚无 PR，请先向我确认目标、提交和推送范围，经批准后再创建草稿 PR，返回链接。',
              ) +
                ' ' +
                run.executionBranch,
            )
          }
        >
          {t('起草创建 PR 的请求')}
        </button>
      )}
      {notice && <p role="status">{t(notice)}</p>}
      {pull && <PullChecks pull={pull} insert={insert} />}
    </section>
  )
}

const PullChecks = ({ pull, insert }: { pull: Pull; insert: (text: string) => void }) => {
  const { t, language } = useI18n()
  const failed = pull.checks.filter((check) =>
    ['FAILURE', 'ERROR', 'TIMED_OUT', 'CANCELLED', 'ACTION_REQUIRED'].includes(check.state),
  )
  return (
    <div>
      <button
        type="button"
        onClick={() =>
          void desktop()
            .openLink({ url: pull.url, language })
            .catch(() => undefined)
        }
      >
        #{pull.number} · {pull.state} · {pull.head.slice(0, 8)}
      </button>
      {!pull.checks.length && <p>{t('暂无检查结果')}</p>}
      {pull.checks.map((check, i) => (
        <p key={i}>
          {check.state} · {check.name}
        </p>
      ))}
      {failed.length > 0 && (
        <button
          type="button"
          onClick={() =>
            insert(
              t('请核实并修复以下 CI 问题，检查名称仅作参考。') +
                '\n' +
                pull.url +
                '\n' +
                JSON.stringify(failed),
            )
          }
        >
          {t('带回对话修复')}
        </button>
      )}
    </div>
  )
}

const usePullStatus = () => {
  const [pull, setPull] = useState<Pull>()
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const check = async (runId: string) => {
    setBusy(true)
    setPull(undefined)
    try {
      const result = pullStatusSchema.parse(await workflow().pullStatus(runId))
      setPull(result ?? undefined)
      setNotice(result ? '' : '当前执行分支未找到 PR。')
    } catch {
      setNotice('查询失败，请检查 GitHub origin、gh 安装和登录状态。')
    } finally {
      setBusy(false)
    }
  }
  return { pull, notice, busy, check }
}
