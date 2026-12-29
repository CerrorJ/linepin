import { useRef } from 'react'
import type { Attachment } from '@linepin/agent-team-kernel/protocol'
import { byteText } from './byte-text'
import { Icon } from './icon'
import { useI18n } from './preferences'
import type { Attachments } from './use-attachments'
import './attachments.css'

/** 已添加的附件，可逐个移除。没有附件也没有提示时不占位置。 */
export const AttachmentList = ({ attachments }: { attachments: Attachments }) => {
  const { t } = useI18n()
  const { items, error, uploading, remove } = attachments
  if (!items.length && !error && !uploading) return null
  return (
    <div className="attachment-list">
      {items.length > 0 && (
        <ul aria-label={t('附件')}>
          {items.map((item) => (
            <li key={item.id}>
              <AttachmentName item={item} />
              <button
                type="button"
                className="icon-button"
                data-size="sm"
                aria-label={`${t('移除附件')} · ${item.name}`}
                title={t('移除附件')}
                onClick={() => remove(item.id)}
              >
                <Icon name="close" size={12} />
              </button>
            </li>
          ))}
        </ul>
      )}
      {uploading && <p role="status">{t('正在添加附件…')}</p>}
      {error && <p role="alert">{t(error)}</p>}
    </div>
  )
}

export const AttachButton = ({
  attachments,
  disabled,
}: {
  attachments: Attachments
  disabled: boolean
}) => {
  const { t } = useI18n()
  const input = useRef<HTMLInputElement>(null)
  if (!attachments.enabled) return null
  return (
    <>
      <button
        type="button"
        className="icon-button attach-button"
        aria-label={t('添加图片或文件')}
        title={t('添加图片或文件，也可以粘贴或拖入')}
        disabled={disabled || attachments.uploading}
        onClick={() => input.current?.click()}
      >
        <Icon name="attach" />
      </button>
      <input
        ref={input}
        type="file"
        multiple
        hidden
        data-testid="attachment-input"
        onChange={(event) => {
          void attachments.add([...(event.target.files ?? [])])
          // 清空后才能再次选择同一个文件。
          event.target.value = ''
        }}
      />
    </>
  )
}

const AttachmentName = ({ item }: { item: Attachment }) => (
  <>
    <Icon name={item.kind === 'image' ? 'image' : 'file'} />
    <span title={item.name}>{item.name}</span>
    <small>{byteText(item.size)}</small>
  </>
)

/** 已发送消息里的附件，只读。 */
export const SentAttachments = ({ items }: { items: Attachment[] | undefined }) => {
  const { t } = useI18n()
  if (!items?.length) return null
  return (
    <div className="attachment-list">
      <ul aria-label={t('附件')}>
        {items.map((item) => (
          <li key={item.id}>
            <AttachmentName item={item} />
          </li>
        ))}
      </ul>
    </div>
  )
}
