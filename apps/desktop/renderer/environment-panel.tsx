import type { diagnosticPreviewSchema } from '../../../packages/kernel-client/diagnostics-contract'
import { useI18n } from './preferences'
import { diagnosticLabels, diagnosticStates } from './english-diagnostics'
import './environment.css'

type Preview = ReturnType<typeof diagnosticPreviewSchema.parse>

export const EnvironmentPanel = ({ diagnostics }: { diagnostics: Preview }) => {
  const { t } = useI18n()
  const { environment } = diagnostics
  return (
    <section className="setup-section environment-panel" aria-labelledby="environment-heading">
      <h2 id="environment-heading">{t('环境检查')}</h2>
      <ul className="environment-checks">
        {environment.checks.map((check) => (
          <li key={check.id} data-check={check.id}>
            <span>
              {t(diagnosticLabels[check.code] ?? check.code)}
              {check.objectId && <code> · {check.objectId.slice(0, 8)}</code>}
            </span>
            <strong className={`check-${check.state}`}>
              {t(diagnosticStates[check.state] ?? check.state)}
              {check.count !== undefined && ` · ${check.count}`}
            </strong>
          </li>
        ))}
        {environment.tools.map((tool) => (
          <li key={tool.id} data-tool={tool.id}>
            <span>
              {tool.id === 'git'
                ? 'Git'
                : tool.id === 'agy'
                  ? 'Antigravity CLI'
                  : tool.id === 'codex'
                    ? 'Codex CLI'
                    : 'Claude Code'}
            </span>
            <strong className={tool.found ? 'check-passed' : 'check-attention'}>
              {tool.found ? t('程序可定位') : t('未找到受支持入口')}
            </strong>
          </li>
        ))}
      </ul>
      <p className="field-note">{t('只检查程序能否找到；登录状态在“执行环境”中检查。')}</p>
    </section>
  )
}
