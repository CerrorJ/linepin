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
  installed: '已安装，登录状态未验证',
  'signed-out': '未登录，请在终端完成登录',
  error: '检测失败',
}

/**
 * 本机还没有找到 CLI、也没有角色时，在输入框上方原位给出修复入口。
 * 只读检测由所有者点击后才开始。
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
    <section className="executor-setup" aria-label={t('准备 CLI')}>
      <header>
        <strong>{t(setupTitle(Object.values(detection.status)))}</strong>
        <p>{t('检测本机的 Claude Code 与 Codex，找到后就能直接对话。')}</p>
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
          {t('创建角色')}
        </button>
        <button type="button" className="primary" disabled={busy} onClick={() => void start()}>
          {t(busy ? '正在准备…' : '检测并准备')}
        </button>
      </div>
    </section>
  )
}

const setupTitle = (states: CliAvailability[]) => {
  if (states.includes('checking')) return '正在检测…'
  if (states.includes('unknown')) return '检测本机执行环境'
  if (states.includes('ready')) return '已安装并登录'
  if (states.includes('installed')) return '已安装，登录状态未验证'
  return '还没有找到可用的 CLI'
}
