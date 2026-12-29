import { useI18n } from './preferences'
import { useEffect, useState } from 'react'
import { diagnosticPreviewSchema } from '../../../packages/kernel-client/diagnostics-contract'
import { UpdateSettings } from './desktop-settings'
import { FeedbackPanel } from './feedback-panel'
import { EnvironmentPanel } from './environment-panel'
type Diagnostics = ReturnType<typeof diagnosticPreviewSchema.parse>
const useDiagnostics = () => {
  const [diagnostics, setDiagnostics] = useState<Diagnostics>()
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const refresh = async () => {
    setLoading(true)
    setError('')
    try {
      if (!window.weftpilot) throw new Error('桌面桥接不可用，请从拾线应用打开')
      setDiagnostics(diagnosticPreviewSchema.parse(await window.weftpilot.diagnostics()))
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : '连接失败')
    } finally {
      setLoading(false)
    }
  }
  useEffect(() => {
    void refresh()
  }, [])
  return { diagnostics, error, loading, refresh }
}
export const DiagnosticsPanel = () => {
  const { t } = useI18n()
  const { diagnostics, error, loading, refresh } = useDiagnostics()
  return (
    <>
      <header>
        <h2>{t('关于与诊断')}</h2>
        <button
          disabled={loading}
          onClick={() => {
            void refresh()
          }}
        >
          {loading ? t('正在连接…') : t('重新检测')}
        </button>
      </header>
      {!diagnostics && !error && <p role="status">{t('正在检查本机环境…')}</p>}
      {error && <p role="alert">{t(error)}</p>}
      {diagnostics && !error && (
        <>
          <DiagnosticsSummary diagnostics={diagnostics} />
          <details className="diagnostics-details">
            <summary>{t('详细诊断')}</summary>
            <EnvironmentPanel diagnostics={diagnostics} />
            <KernelDetails diagnostics={diagnostics} />
          </details>
          <FeedbackPanel ticket={diagnostics.ticket} />
        </>
      )}
      <UpdateSettings />
    </>
  )
}

/** 默认展示应用版本与本机检查摘要，技术明细按需展开。 */
const DiagnosticsSummary = ({ diagnostics }: { diagnostics: Diagnostics }) => {
  const { t } = useI18n()
  const { checks, tools } = diagnostics.environment
  const checkProblems = checks.filter(
    (check) => check.state === 'attention' || check.state === 'failed',
  ).length
  // 两种 CLI 可任选其一，缺少未使用的 CLI 无需提示为故障。
  const gitMissing = tools.some((tool) => tool.id === 'git' && !tool.found)
  const executionMissing = !tools.some((tool) => tool.id !== 'git' && tool.found)
  const problems =
    checkProblems +
    Number(gitMissing) +
    Number(executionMissing) +
    Number(!diagnostics.credentialsAvailable)
  return (
    <dl className="diagnostics-summary">
      <div>
        <dt>{t('应用版本')}</dt>
        <dd>{diagnostics.desktop.version}</dd>
      </div>
      <div>
        <dt>{t('本机环境')}</dt>
        <dd role="status" className={problems ? 'check-attention' : undefined}>
          {problems
            ? t('N 项需要检查，展开详细诊断查看').replace('N', String(problems))
            : t('未发现问题')}
        </dd>
      </div>
    </dl>
  )
}
const KernelDetails = ({ diagnostics }: { diagnostics: Diagnostics }) => {
  const { t } = useI18n()
  const { handshake, desktop, credentialsAvailable } = diagnostics
  return (
    <section aria-labelledby="kernel-heading" className="details">
      <h2 id="kernel-heading">{t('版本信息')}</h2>
      <dl>
        <div>
          <dt>{t('内核版本')}</dt>
          <dd>{handshake.kernelVersion}</dd>
        </div>
        <div>
          <dt>{t('内核源提交')}</dt>
          <dd className="code" data-testid="source-commit">
            {handshake.sourceCommit}
          </dd>
        </div>
        <div>
          <dt>{t('协议 / 数据版本')}</dt>
          <dd>
            {handshake.protocolVersion} / {handshake.dataSchemaVersion}
          </dd>
        </div>
        <div>
          <dt>{t('运行环境')}</dt>
          <dd>
            Node {handshake.runtime.node} · Electron {desktop.electron} ·{' '}
            {handshake.runtime.platform} / {handshake.runtime.arch}
          </dd>
        </div>
        <div>
          <dt>{t('系统凭据存储')}</dt>
          <dd>{credentialsAvailable ? t('可用') : t('不可用 · 凭据写入已阻止')}</dd>
        </div>
      </dl>
    </section>
  )
}
