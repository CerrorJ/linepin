import type { CliCheckInput, CliCheckResult } from '@linepin/agent-team-kernel/protocol'
import { ExecutionProfile } from './execution-profile'
import { useI18n } from './preferences'
import type { useCliCheck } from './use-cli-check'
import './cli-checks.css'

export const RoleEnvironment = ({
  cli,
  checks,
}: {
  cli: CliCheckInput['cli']
  checks: ReturnType<typeof useCliCheck>
}) => {
  const { t } = useI18n()
  return (
    <section className="role-environment" aria-label={t('CLI分项检查')}>
      <h4>
        {cli} · {t('CLI分项检查')}
      </h4>
      <CliCheckFields checks={checks} />
      <p className="field-note">{t('登录检查使用 CLI 默认账户。')}</p>
    </section>
  )
}

export const CliCheckFields = ({ checks }: { checks: ReturnType<typeof useCliCheck> }) => {
  const { t } = useI18n()
  const { results, busy, error, check } = checks
  const uncertain = Object.values(results).some((result) => result?.processState === 'uncertain')
  return (
    <>
      {busy && <p role="status">{t('检查中，正在等待CLI返回。')}</p>}
      <div className="cli-check-list">
        {(['version', 'sign-in'] as const)
          .filter((kind) => kind === 'version' || checks.cli !== 'agy')
          .map((kind) => (
            <CliCheckRow
              key={kind}
              kind={kind}
              result={results[kind]}
              busy={busy || uncertain}
              check={() => void check(kind)}
            />
          ))}
      </div>
      {checks.cli === 'agy' && (
        <p className="field-note">{t('Antigravity 仅支持可写角色，登录状态未验证。')}</p>
      )}
      {results.version?.execution && <ExecutionProfile profile={results.version.execution} />}
      {error && <p role="alert">{t(error)}</p>}
    </>
  )
}

const CliCheckRow = ({
  kind,
  result,
  busy,
  check,
}: {
  kind: CliCheckInput['check']
  result: CliCheckResult | undefined
  busy: boolean
  check: () => void
}) => {
  const { t, language } = useI18n()
  return (
    <div className="cli-check-row">
      <strong>{t(kind === 'version' ? 'CLI版本' : 'CLI登录状态')}</strong>
      <span role="status">
        {result?.code === 'CLI_VERSION_READ' && result.version
          ? result.version
          : t(result ? cliCheckLabels[result.code] : '尚未检查')}
      </span>
      {result && (
        <time dateTime={result.checkedAt}>
          {new Date(result.checkedAt).toLocaleTimeString(language)}
        </time>
      )}
      <button type="button" onClick={check} disabled={busy}>
        {t(kind === 'version' ? '读取版本' : '检查登录状态')}
      </button>
    </div>
  )
}

export const cliCheckLabels: Record<CliCheckResult['code'], string> = {
  CLI_MODELS_READ: '已读取 CLI 模型列表',
  CLI_MODELS_UNAVAILABLE: '暂时无法读取列表，可使用 CLI 默认模型。',
  CLI_USAGE_READ: '已读取额度',
  CLI_USAGE_UNAVAILABLE: 'CLI 未提供额度',
  CLI_VERSION_READ: '已读取版本',
  CLI_SIGNED_IN: '已登录',
  CLI_SIGNED_OUT: '未登录',
  CLI_UNAVAILABLE: '未找到可用的 CLI',
  CLI_CHECK_FAILED: '检查失败',
  CLI_CHECK_OUTPUT_INVALID: 'CLI输出无法识别，请核对版本',
  CLI_CHECK_OUTPUT_LIMIT: '输出超限，检查进程已结束',
  CLI_CHECK_TIMEOUT: '检查超时，进程已结束',
  CLI_CHECK_STOP_UNCERTAIN: '状态待确认，禁止重复检查',
}
