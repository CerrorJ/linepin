import type { Run } from '@linepin/agent-team-kernel/protocol'
import { Icon } from './icon'
import { useI18n } from './preferences'
import type { WorkspaceActions } from './use-workspace'

/** 输入框唯一的提交按钮；外观始终是“发送”，具体会发生什么由名称和悬停提示说明。 */
export const SendButton = ({ label, disabled }: { label: string; disabled: boolean }) => {
  const { t } = useI18n()
  return (
    <button
      type="submit"
      className="icon-button primary composer-send"
      aria-label={t(label)}
      title={t(label)}
      disabled={disabled}
    >
      <Icon name="arrowUp" />
    </button>
  )
}

export const StopButton = ({ run, actions }: { run: Run; actions: WorkspaceActions }) => {
  const { t } = useI18n()
  return (
    <button
      type="button"
      className="icon-button composer-stop"
      data-shortcut="stop"
      aria-label={t('停止')}
      title={t('停止')}
      disabled={actions.busy}
      onClick={() =>
        void actions.execute({ type: 'run.stop', runId: run.id, expectedVersion: run.version })
      }
    >
      <Icon name="stop" />
    </button>
  )
}
