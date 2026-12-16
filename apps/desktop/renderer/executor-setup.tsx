import type { RoleVersion, WorkspaceSnapshot } from '@linepin/agent-team-kernel/protocol'
import type { WorkspaceActions } from './use-workspace'
import { useI18n } from './preferences'
import { cliDisplayName, executorClis, readinessStep } from './default-executors'
import { useCliDetection, type CliAvailability } from './use-cli-detection'
import { useDefaultExecutors } from './use-default-executors'
import './executor-setup.css'

const availabilityLabels: Record<CliAvailability, string> = {
  unknown: '尚未检测',
  checking: '正在检测…',
  ready: '已安装并登录',
  missing: '未安装',
  'signed-out': '未登录，请在终端完成登录',
  error: '检测失败',
}

const stepLabels = {
  trial: '准备试运行…',
  running: '正在确认能正常工作…',
  enable: '试运行通过，正在启用…',
  ready: '已就绪',
  failed: '试运行未通过，请到成员页查看',
} as const

/**
 * 没有可用执行者时在输入框上方原位给出修复入口：检测CLI → 创建默认执行者 → 自动试运行并启用。
 * 试运行会真实调用CLI，因此只在所有者点击后开始。
 */
export const ExecutorSetup = ({
  actions,
  projectId,
  openMembers,
}: {
  actions: WorkspaceActions
  projectId: string
  openMembers: () => void
}) => {
  const { t } = useI18n()
  const detection = useCliDetection()
  const executors = useDefaultExecutors(actions, projectId)
  const busy = detection.checking || executors.creating
  const start = async () => {
    const ready = await detection.run()
    if (ready.length) await executors.prepare(ready)
  }
  return (
    <section className="executor-setup" aria-label={t('准备执行者')}>
      <header>
        <strong>{t('还没有可用的执行者')}</strong>
        <p>{t('自动检测本机的 Claude Code 与 Codex，并为可用的 CLI 准备默认执行者。')}</p>
      </header>
      <ul>
        {executorClis.map((cli) => (
          <li key={cli} data-state={detection.status[cli]}>
            <span>{cliDisplayName[cli]}</span>
            <small>{t(availabilityLabels[detection.status[cli]])}</small>
          </li>
        ))}
        {executors.roles.map((role) => (
          <ExecutorProgress key={role.id} role={role} state={actions.state} />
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

const ExecutorProgress = ({
  role,
  state,
}: {
  role: RoleVersion
  state: WorkspaceSnapshot | undefined
}) => {
  const { t } = useI18n()
  if (!state) return null
  const step = readinessStep(state, role)
  return (
    <li data-state={step}>
      <span>{role.name}</span>
      <small>{t(stepLabels[step])}</small>
    </li>
  )
}
