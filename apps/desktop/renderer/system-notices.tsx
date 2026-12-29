import { useState, type ReactNode } from 'react'
import type { WorkspaceSnapshot } from '@linepin/agent-team-kernel/protocol'
import {
  kernelStatusSchema,
  updateStatusSchema,
} from '../../../packages/system-bridge/desktop-contract'
import { notificationStatusSchema } from '../../../packages/system-bridge/notification-contract'
import { desktop } from './desktop-api'
import { useI18n } from './preferences'
import { usePolled } from './use-polled'

/** 内核意外退出后的恢复情况；自动恢复成功也要说明，因为未结束的执行需要核对。 */
export const KernelNotice = () => {
  const { t } = useI18n()
  const status = usePolled(async () => kernelStatusSchema.parse(await desktop().kernel()), 2000)
  const [seen, setSeen] = useState(0)
  const [retrying, setRetrying] = useState(false)
  if (!status) return null
  if (status.state === 'restarting') return <Notice text={t('执行内核意外退出，正在重新启动…')} />
  if (status.state === 'failed') {
    const restart = async () => {
      setRetrying(true)
      await desktop()
        .restartKernel()
        .catch(() => undefined)
      setRetrying(false)
    }
    return (
      <Notice alert text={t('执行内核多次意外退出，已停止自动重启。数据没有丢失。')}>
        <button type="button" disabled={retrying} onClick={() => void restart()}>
          {t('重新启动内核')}
        </button>
      </Notice>
    )
  }
  if (status.restarts <= seen) return null
  return (
    <Notice text={t('执行内核意外退出后已重新启动。当时正在进行的执行请打开对话核对。')}>
      <button type="button" className="quiet" onClick={() => setSeen(status.restarts)}>
        {t('知道了')}
      </button>
    </Notice>
  )
}

const promptKey = 'weftpilot.notification-prompt'
const promptAnswered = () => {
  try {
    return localStorage.getItem(promptKey) === 'answered'
  } catch {
    return true
  }
}

/** 通知默认关闭，等审批时容易错过；第一次有执行时问一次，不自行开启。 */
export const NotificationPrompt = ({ state }: { state: WorkspaceSnapshot | undefined }) => {
  const [answered, setAnswered] = useState(promptAnswered)
  const running = state?.runs.some((run) => run.processState === 'active')
  if (answered || !running) return null
  const answer = () => {
    try {
      localStorage.setItem(promptKey, 'answered')
    } catch {
      /* 本次窗口内不再询问。 */
    }
    setAnswered(true)
  }
  return <NotificationQuestion answer={answer} />
}

const NotificationQuestion = ({ answer }: { answer: () => void }) => {
  const { t } = useI18n()
  const [failed, setFailed] = useState(false)
  const bridge = window.weftpilot?.notifications
  const status = usePolled(async () => notificationStatusSchema.parse(await bridge?.status()), 5000)
  if (!bridge || !status?.supported || status.preferences.enabled || status.preferences.version)
    return null
  const enable = async () => {
    const { version, ...options } = status.preferences
    try {
      await bridge.save({ ...options, enabled: true, expectedVersion: version })
      answer()
    } catch {
      setFailed(true)
    }
  }
  return (
    <Notice
      text={t(
        failed
          ? '没有开启成功，请到“设置 › 通知与后台”重试。'
          : '需要你确认、等待验收或执行失败时，用系统通知提醒你？',
      )}
    >
      <button type="button" onClick={() => void enable()}>
        {t('开启通知')}
      </button>
      <button type="button" className="quiet" onClick={answer}>
        {t('不用')}
      </button>
    </Notice>
  )
}

export const UpdateNotice = () => {
  const { t } = useI18n()
  const [dismissed, setDismissed] = useState('')
  const status = usePolled(async () => updateStatusSchema.parse(await desktop().update()), 60_000)
  if (status?.state !== 'available' || status.version === dismissed) return null
  return (
    <Notice text={t('拾线 N 已发布。').replace('N', status.version)}>
      <button type="button" onClick={() => void desktop().openRelease()}>
        {t('查看并下载')}
      </button>
      <button type="button" className="quiet" onClick={() => setDismissed(status.version)}>
        {t('稍后')}
      </button>
    </Notice>
  )
}

const Notice = ({
  text,
  alert = false,
  children,
}: {
  text: string
  alert?: boolean
  children?: ReactNode
}) => (
  <div className="workspace-notice" role={alert ? 'alert' : 'status'}>
    <p>{text}</p>
    {children}
  </div>
)
