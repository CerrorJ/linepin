import { useState } from 'react'
import { desktop } from './desktop-api'
import { useI18n } from './preferences'

/** 报告就是本页展示的诊断内容，先看后导出；由用户自己决定是否附到反馈里。 */
export const FeedbackPanel = ({ ticket }: { ticket: string }) => {
  const { t, language } = useI18n()
  const [status, setStatus] = useState<{ text: string; failed: boolean }>()
  const run = async (action: () => Promise<string>) => {
    try {
      const text = await action()
      setStatus(text ? { text, failed: false } : undefined)
    } catch (reason) {
      const stale = reason instanceof Error && reason.message.includes('DIAGNOSTIC_PREVIEW_STALE')
      setStatus({
        text: stale ? '诊断已过期，请重新检测后再导出。' : '操作没有完成，请重试。',
        failed: true,
      })
    }
  }
  const save = () =>
    run(async () => {
      const result = await window.weftpilot?.exportDiagnostics({ ticket, language })
      const canceled = typeof result === 'object' && result !== null && 'canceled' in result
      return canceled && result.canceled ? '' : '诊断报告已导出。'
    })
  const feedback = () =>
    run(async () =>
      desktop()
        .openFeedback()
        .then(() => ''),
    )
  return (
    <section className="setup-section" aria-label={t('反馈')}>
      <h2>{t('反馈')}</h2>
      <p>
        {t(
          '反馈会在浏览器中打开公开的 GitHub 页面，请不要填写密钥或私有代码。诊断报告只包含上面这些环境信息，不含对话、代码或凭据，需要时请自行附上。',
        )}
      </p>
      <div className="settings-actions">
        <button type="button" onClick={() => void feedback()}>
          {t('反馈问题')}
        </button>
        <button type="button" onClick={() => void save()}>
          {t('导出诊断报告')}
        </button>
      </div>
      {status && <p role={status.failed ? 'alert' : 'status'}>{t(status.text)}</p>}
    </section>
  )
}
