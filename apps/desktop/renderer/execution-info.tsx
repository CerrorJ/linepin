import type { ExecutionObservation, Run, RunPreview } from '@linepin/agent-team-kernel/protocol'
import { useI18n } from './preferences'
import './execution-info.css'

const stages = [
  ['spawnMs', '进程启动'],
  ['handshakeMs', '协议握手'],
  ['sessionMs', '会话就绪'],
  ['firstToolMs', '首次工具调用'],
  ['firstTextMs', '首次回复'],
  ['totalMs', '执行段结束'],
] as const

export const ExecutionInfo = ({ value }: { value: ExecutionObservation }) => {
  const { t } = useI18n()
  const modelLabel = value.source === 'reported' ? 'CLI 回报模型' : '配置模型'
  const mode = value.mode === 'once' ? t('一次性执行') : value.mode
  return (
    <details className="execution-info">
      <summary>
        {t('执行详情')} · {mode} · {value.model || t('模型未回报')}
      </summary>
      <dl>
        <div>
          <dt>{t('会话方式')}</dt>
          <dd>{t(value.resumed ? '续接会话' : '新会话')}</dd>
        </div>
        {value.model && (
          <div>
            <dt>{t(modelLabel)}</dt>
            <dd>{value.model}</dd>
          </div>
        )}
        <div>
          <dt>{t('会话推理档位')}</dt>
          <dd>{value.threadEffort || t('CLI 未回报')}</dd>
        </div>
        {value.fallback && (
          <div>
            <dt>{t('回退原因')}</dt>
            <dd>{value.fallback}</dd>
          </div>
        )}
        {value.toolLoadMs !== undefined && (
          <div>
            <dt>{t('宿主工具加载耗时')}</dt>
            <dd>{value.toolLoadMs} ms</dd>
          </div>
        )}
      </dl>
      <StageTimes value={value} />
    </details>
  )
}

export const ExecutionPreview = ({ preview }: { preview: RunPreview }) => {
  const { t } = useI18n()
  const { execution, plan, diff, workers } = preview
  return (
    <>
      {execution && <ExecutionInfo value={execution} />}
      {workers && (
        <small>
          {t('CLI 子任务与协作调用')} · {t('执行中')} {workers.running} · {t('已结束')}{' '}
          {workers.ended}
        </small>
      )}
      {!!plan?.length && (
        <details className="execution-info">
          <summary>
            {t('CLI 计划')} · {plan.length}
          </summary>
          <ol>
            {plan.map((line, i) => (
              <li key={i}>{line}</li>
            ))}
          </ol>
        </details>
      )}
      {diff && (
        <details className="execution-info">
          <summary>{t('CLI 差异片段')}</summary>
          <small>{t('仅供预览，最终改动请核对工作区。')}</small>
          <pre dir="ltr">{diff}</pre>
        </details>
      )}
    </>
  )
}

export const PermissionScope = ({ run }: { run: Run }) => {
  const { t } = useI18n()
  if (run.roleSnapshot.permission === 'read-only') return <>{t('只读')}</>
  if (!run.nativeApproval) return <>{t('可写，CLI 跳过权限询问')}</>
  return (
    <>
      {t(
        run.roleSnapshot.cli === 'codex'
          ? '工作区沙箱，按需询问命令权限'
          : '可写，接收 CLI 权限询问',
      )}
    </>
  )
}

const StageTimes = ({ value }: { value: ExecutionObservation }) => {
  const { t } = useI18n()
  return (
    <>
      {' '}
      {!!value.missingFiles?.length && (
        <p className="field-note">
          {t('源目录存在、隔离工作树缺少的文件')} · {value.missingFiles.join(', ')}
        </p>
      )}
      <small>{t('从本段启动准备起累计')}</small>
      <dl>
        {stages.map(
          ([key, label]) =>
            value[key] !== undefined && (
              <div key={key}>
                <dt>{t(label)}</dt>
                <dd>{value[key]} ms</dd>
              </div>
            ),
        )}
      </dl>
    </>
  )
}
