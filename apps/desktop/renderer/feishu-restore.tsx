import { useState, type FormEvent } from 'react'
import type { FeishuRestoreImpact, FeishuRestoreStatus } from '@linepin/agent-team-kernel/protocol'
import { useI18n } from './preferences'
import { useFeishuRestore } from './use-feishu-restore'
import './owner-confirmation.css'

type Pending = FeishuRestoreStatus['pending'][number]

const kinds: Record<Pending['target']['kind'], string> = {
  workspace: '工作台私聊',
  role: '角色私聊',
  project: '项目话题群',
}

const targetKey = ({ target }: Pending): string => {
  if (target.kind === 'workspace') return 'workspace'
  return target.kind === 'role' ? target.roleId : target.projectId
}

/** 恢复前说明旧关联的去向，避免所有者以为恢复会立即向群里发消息。 */
export const RestoreFeishuImpact = ({ impact }: { impact: FeishuRestoreImpact }) => {
  const { t } = useI18n()
  if (!impact.requiresConfirmation) return null
  return (
    <div className="owner-confirmation">
      <h4>{t('备份里有飞书关联')}</h4>
      <p>{t('恢复后这些关联先保持断开，由你逐项确认后才继续同步。')}</p>
      <dl>
        <dt>{t('工作台私聊')}</dt>
        <dd>{impact.workspace ? 1 : 0}</dd>
        <dt>{t('角色私聊')}</dt>
        <dd>{impact.roles}</dd>
        <dt>{t('项目话题群')}</dt>
        <dd>{impact.projects}</dd>
        <dt>{t('可继续更新的旧消息')}</dt>
        <dd>{impact.deliveredMessages}</dd>
        <dt>{t('送达情况不明的旧消息')}</dt>
        <dd>{impact.missingReceipts}</dd>
      </dl>
    </div>
  )
}

/** 默认不勾选：原工作台可能仍在使用同一批群，继续同步必须由所有者明确选择。 */
export const FeishuRestoreConfirm = () => {
  const { t } = useI18n()
  const { status, error, busy, confirm } = useFeishuRestore()
  const [selected, select] = useState<string[]>([])
  const pending = status?.pending ?? []
  const submit = async (event: FormEvent) => {
    event.preventDefault()
    const chosen = pending.filter((item) => selected.includes(targetKey(item)))
    await confirm(chosen.map((item) => item.target))
    select([])
  }
  if (!pending.length) return error ? <p role="alert">{t(error)}</p> : null
  return (
    <section className="owner-confirmation feishu-restore" aria-label={t('确认恢复的飞书关联')}>
      <h3>{t('确认恢复的飞书关联')}</h3>
      <p>
        {t(
          '以下关联来自备份，目前保持断开。确认后只同步之后的变化，不回放旧状态；送达情况不明的旧消息不会自动补发。',
        )}
      </p>
      <form onSubmit={(event) => void submit(event)}>
        {pending.map((item) => (
          <PendingTarget
            key={targetKey(item)}
            item={item}
            busy={busy}
            checked={selected.includes(targetKey(item))}
            toggle={(checked) =>
              select((current) =>
                checked
                  ? [...current, targetKey(item)]
                  : current.filter((key) => key !== targetKey(item)),
              )
            }
          />
        ))}
        <button className="primary" disabled={busy || !selected.length}>
          {t('继续同步所选关联')}
        </button>
      </form>
      {error && <p role="alert">{t(error)}</p>}
    </section>
  )
}

const PendingTarget = ({
  item,
  checked,
  busy,
  toggle,
}: {
  item: Pending
  checked: boolean
  busy: boolean
  toggle: (checked: boolean) => void
}) => {
  const { t } = useI18n()
  return (
    <label className="owner-consent">
      <input
        type="checkbox"
        checked={checked}
        disabled={busy}
        onChange={(event) => toggle(event.target.checked)}
      />
      <span>
        {t(kinds[item.target.kind])}
        {item.target.kind !== 'workspace' && ` · ${item.name}`}
        <small>
          {t('可继续更新的旧消息')} {item.deliveredMessages} · {t('送达情况不明的旧消息')}{' '}
          {item.missingReceipts}
        </small>
      </span>
    </label>
  )
}
