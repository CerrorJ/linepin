import type { WorkspaceActions } from './use-workspace'
import { useI18n } from './preferences'
import { cliDisplayName, executorClis } from './default-executors'
import { useCliDetection, type CliAvailability } from './use-cli-detection'
import { ensureBuiltins, missingBuiltins } from './builtin-executors'
import './executor-setup.css'

const availabilityLabels: Record<CliAvailability, string> = {
  unknown: '尚未检测',
  checking: '正在检测…',
  ready: '已安装并登录',
  missing: '未安装',
  'signed-out': '未登录，请在终端完成登录',
  error: '检测失败',
}

/**
 * 没有可用执行者时在输入框上方原位给出修复入口：检测本机 CLI，为找到的 CLI 准备内置执行者。
 * 内置执行者配置固定、无需试运行；只读检测由所有者点击后才开始。
 */
export const ExecutorSetup = ({
  actions,
  openMembers,
}: {
  actions: WorkspaceActions
  openMembers: () => void
}) => {
  const { t } = useI18n()
  const detection = useCliDetection()
  const busy = detection.checking || actions.busy
  const start = async () => {
    const installed = await detection.run()
    if (actions.state) await ensureBuiltins(actions, missingBuiltins(actions.state, installed))
  }
  return (
    <section className="executor-setup" aria-label={t('准备执行者')}>
      <header>
        <strong>{t('还没有可用的执行者')}</strong>
        <p>{t('检测本机的 Claude Code 与 Codex，找到后直接作为内置执行者使用。')}</p>
      </header>
      <ul>
        {executorClis.map((cli) => (
          <li key={cli} data-state={detection.status[cli]}>
            <span>{cliDisplayName[cli]}</span>
            <small>{t(availabilityLabels[detection.status[cli]])}</small>
          </li>
        ))}
      </ul>
      <div className="executor-setup-actions">
        <button type="button" onClick={openMembers}>
          {t('手动配置')}
        </button>
        <button type="button" className="primary" disabled={busy} onClick={() => void start()}>
          {t(busy ? '正在准备…' : '检测并准备')}
        </button>
      </div>
    </section>
  )
}
