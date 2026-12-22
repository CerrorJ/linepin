import type { FormEvent } from 'react'
import type { Run } from '@linepin/agent-team-kernel/protocol'
import type { WorkspaceActions } from './use-workspace'
import { useI18n } from './preferences'
import './owner-confirmation.css'

/**
 * 待确认执行的唯一出口：所有者核对进程后把它归入“已中断”。
 * 内核会再次检查进程，仍在运行时拒绝；对账不会自动重新执行。错误由所在页面或对话框统一显示。
 */
export const RunReconcile = ({ run, actions }: { run: Run; actions: WorkspaceActions }) => {
  const { t, language } = useI18n()
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const note = String(new FormData(event.currentTarget).get('note') ?? '').trim()
    await actions.execute({
      type: 'run.reconcile',
      runId: run.id,
      expectedVersion: run.version,
      confirmation: 'process_ended',
      ...(note ? { note } : {}),
    })
  }
  return (
    <section className="owner-confirmation run-reconcile" aria-label={t('确认执行已结束')}>
      <h3>{t('无法确认上次执行是否已经结束')}</h3>
      <p>{t('为避免两个进程同时改动文件，新的执行已暂停。请核对下面的执行是否还在运行。')}</p>
      <dl>
        <dt>{t('执行者')}</dt>
        <dd>
          {run.roleSnapshot.name} · {run.roleSnapshot.cli}
        </dd>
        <dt>{t('开始时间')}</dt>
        <dd>{run.startedAt ? new Date(run.startedAt).toLocaleString(language) : '—'}</dd>
        <dt>{t('工作目录')}</dt>
        <dd className="code">{run.workDirectory}</dd>
      </dl>
      <form onSubmit={(event) => void submit(event)}>
        <label className="owner-consent">
          <input type="checkbox" required />
          <span>{t('我已核对，这次执行的 CLI 和它启动的程序都已结束。')}</span>
        </label>
        <label>
          {t('备注（可选）')}
          <input name="note" maxLength={500} />
        </label>
        <button className="primary" disabled={actions.busy}>
          {t(actions.busy ? '正在核对进程…' : '确认已结束')}
        </button>
      </form>
    </section>
  )
}
