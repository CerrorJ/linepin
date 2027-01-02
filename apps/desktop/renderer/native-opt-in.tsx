import { useId, useState, type ReactNode } from 'react'
import { Icon } from './icon'
import { useI18n } from './preferences'
import './menu.css'
import './execution-scope.css'
import './native-approvals.css'

/**
 * 新对话的试用选项，默认关闭。平时只是一个图标；开启后会改变 CLI 的询问方式，
 * 所以不点开也要能看出已经开启。选项留在表单内，由提交时的 FormData 读取。
 */
export const NativeOptIn = ({ disabled, claude }: { disabled: boolean; claude: boolean }) => {
  const { t } = useI18n()
  const id = useId()
  const [approval, setApproval] = useState(false)
  const [tools, setTools] = useState(false)
  return (
    <>
      <Trigger id={id} active={approval || (claude && tools)} />
      <div
        id={id}
        popover="auto"
        className="menu-popover native-opt-popover"
        role="group"
        aria-label={t('试用选项')}
      >
        <Option name="nativeApproval" checked={approval} change={setApproval} disabled={disabled}>
          {t('接收 CLI 原生权限请求（试用）')}
          <small>
            {t('仅本对话执行者或团队负责人。需在桌面答复，未询问的操作仍遵循 CLI 自身规则。')}
          </small>
          <small>
            {t('可接收 Claude Code 和 Codex 发来的提问。Codex 普通模式可能未开启提问。')}
          </small>
        </Option>
        {claude && (
          <Option name="claudeTools" checked={tools} change={setTools} disabled={disabled}>
            {t('Claude 自由回复与宿主工具（试用）')}
            <small>
              {t(
                '本对话使用 Claude 时，通过工具提交业务请求。工具不可用时不会从回复文字生成审批。',
              )}
            </small>
          </Option>
        )}
      </div>
    </>
  )
}

const Trigger = ({ id, active }: { id: string; active: boolean }) => {
  const { t } = useI18n()
  const name = active ? `${t('试用选项')} · ${t('已开启')}` : t('试用选项')
  return (
    <button
      type="button"
      className={active ? 'quiet scope-trigger' : 'icon-button scope-trigger'}
      data-size="sm"
      aria-label={name}
      title={t('试用选项')}
      popoverTarget={id}
    >
      <Icon name="settings" />
      {active && <span>{name}</span>}
    </button>
  )
}

const Option = ({
  name,
  checked,
  change,
  disabled,
  children,
}: {
  name: string
  checked: boolean
  change: (checked: boolean) => void
  disabled: boolean
  children: ReactNode
}) => (
  <label className="native-opt">
    <input
      type="checkbox"
      name={name}
      checked={checked}
      disabled={disabled}
      onChange={(event) => change(event.target.checked)}
    />
    <span>{children}</span>
  </label>
)
