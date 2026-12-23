import type { HumanRequest } from '@linepin/agent-team-kernel/protocol'
import { Markdown } from './markdown'
import { useI18n } from './preferences'

type SpecPayload = Extract<HumanRequest['payload'], { kind: 'spec' }>

/** 确认的是提交时固定下来的原文；之后文件再改动不影响这里显示的内容。 */
export const SpecDocuments = ({ payload }: { payload: SpecPayload }) => {
  const { t } = useI18n()
  return (
    <>
      <Markdown text={payload.summary} />
      <div className="spec-documents">
        <SpecDocument label={t('方案全文')} document={payload.spec} />
        {payload.tickets.map((ticket, index) => (
          <SpecDocument
            key={ticket.path}
            label={t('实现任务 N').replace('N', String(index + 1))}
            document={ticket}
          />
        ))}
      </div>
    </>
  )
}

const SpecDocument = ({ label, document }: { label: string; document: SpecPayload['spec'] }) => (
  <details>
    <summary>
      <span>{label}</span> <code>{document.path}</code>
    </summary>
    <Markdown text={document.content} />
  </details>
)
