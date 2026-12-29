import { Component, type ReactNode } from 'react'
import { useI18n } from './preferences'

interface Props {
  children: ReactNode
  /** 变化时清除错误：切换到其他页面或对话后不再停留在出错界面。 */
  resetKey: string
  fallback: (message: string, retry: () => void) => ReactNode
}

/** React 只支持用类组件捕获渲染错误；出错时保留其余界面，不让整个窗口变成空白。 */
class Boundary extends Component<Props, { message: string | undefined }> {
  override state = { message: undefined }

  static getDerivedStateFromError(error: unknown) {
    return { message: error instanceof Error ? error.message : String(error) }
  }

  override componentDidUpdate(previous: Props) {
    if (previous.resetKey !== this.props.resetKey) this.setState({ message: undefined })
  }

  override render() {
    const { message } = this.state
    if (message === undefined) return this.props.children
    return this.props.fallback(message, () => this.setState({ message: undefined }))
  }
}

export const ErrorBoundary = ({
  children,
  resetKey = '',
}: {
  children: ReactNode
  resetKey?: string
}) => (
  <Boundary
    resetKey={resetKey}
    fallback={(message, retry) => <PageError message={message} retry={retry} />}
  >
    {children}
  </Boundary>
)

const PageError = ({ message, retry }: { message: string; retry: () => void }) => {
  const { t } = useI18n()
  return (
    <section className="page-error" role="alert">
      <h1>{t('这个页面出错了')}</h1>
      <p>{t('正在进行的执行不受影响。可以重试，或重新载入整个界面。')}</p>
      <p>
        <code>{message}</code>
      </p>
      <div className="page-error-actions">
        <button type="button" className="primary" onClick={retry}>
          {t('重试')}
        </button>
        <button type="button" onClick={() => location.reload()}>
          {t('重新载入界面')}
        </button>
      </div>
    </section>
  )
}
