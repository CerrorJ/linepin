import { useState } from 'react'
import type { NativeRequest } from '@linepin/agent-team-kernel/protocol'
import type { WorkspaceActions } from './use-workspace'
import { useI18n } from './preferences'

type Question = NonNullable<NativeRequest['questions']>[number]
type Reply = { selected: string[]; other: string }
const values = ({ selected, other }: Reply) => [
  ...new Set([...selected, ...(other.trim() ? [other.trim()] : [])]),
]

interface Props {
  request: NativeRequest
  actions: WorkspaceActions
  disabled: boolean
  engine: string
}

// 请求 ID 变化时父组件重建面板。答案仅在面板中编辑，不进入普通消息草稿。
export const NativeQuestions = ({ request, actions, disabled, engine }: Props) => {
  const { t } = useI18n()
  const questions = request.questions!
  const [replies, setReplies] = useState<Reply[]>(() =>
    questions.map(() => ({ selected: [], other: '' })),
  )
  const answers = replies.map(values)
  const submit = (skip: boolean) =>
    void actions.execute({
      type: 'run.native.resolve',
      runId: request.runId,
      requestId: request.id,
      ...(skip ? { decision: 'skip' as const } : { decision: 'answer' as const, answers }),
    })
  return (
    <section className="native-questions" aria-label={t('原生提问')}>
      <strong>
        {engine} · {t('原生提问')}
      </strong>
      <p className="field-note">{t('回答只补充信息，不能代替审批。请勿填写密码或密钥。')}</p>
      {questions.map((q, i) => (
        <QuestionField
          key={i}
          name={request.id + '-' + i}
          question={q}
          disabled={disabled}
          reply={replies[i]!}
          update={(next) => setReplies((prev) => prev.map((v, j) => (i === j ? next : v)))}
        />
      ))}
      <div>
        <small>
          {t('到期自动跳过')} {new Date(request.expiresAt).toLocaleTimeString()}
        </small>
        <button type="button" disabled={disabled} onClick={() => submit(true)}>
          {t('跳过问题')}
        </button>
        <button
          type="button"
          disabled={disabled || answers.some((row) => !row.length)}
          onClick={() => submit(false)}
        >
          {t('提交回答')}
        </button>
      </div>
    </section>
  )
}

interface FieldProps {
  name: string
  question: Question
  disabled: boolean
  reply: Reply
  update: (next: Reply) => void
}
const QuestionField = ({ name, question: q, reply, disabled, update }: FieldProps) => {
  const { t } = useI18n()
  const choose = (label: string, checked: boolean) => {
    if (!q.multiple) return update({ other: '', selected: [label] })
    const selected = checked
      ? [...reply.selected, label]
      : reply.selected.filter((v) => v !== label)
    update({ ...reply, selected })
  }
  return (
    <fieldset disabled={disabled}>
      <legend>
        {q.header && <small>{q.header} · </small>}
        {q.question}
      </legend>
      {q.options.map(({ label, description }) => (
        <label className="native-opt" key={label}>
          <input
            type={q.multiple ? 'checkbox' : 'radio'}
            name={name}
            checked={reply.selected.includes(label)}
            onChange={(e) => choose(label, e.target.checked)}
          />
          <span>
            {label}
            {description && <small>{description}</small>}
          </span>
        </label>
      ))}
      {q.free && (
        <textarea
          rows={2}
          maxLength={2000}
          aria-label={q.question}
          placeholder={t('填写回答')}
          onKeyDown={(e) => e.stopPropagation()}
          value={reply.other}
          onChange={(e) =>
            update({ selected: q.multiple ? reply.selected : [], other: e.target.value })
          }
        />
      )}
    </fieldset>
  )
}
