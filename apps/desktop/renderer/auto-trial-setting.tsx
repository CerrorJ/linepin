import { useState } from 'react'
import { useI18n } from './preferences'
import { autoTrialEnabled, setAutoTrialEnabled } from './role-auto-trial'

/** 方案A的开关：默认开启；关闭后新版本需在成员页手动试运行与启用。 */
export const AutoTrialSetting = () => {
  const { t } = useI18n()
  const [enabled, setEnabled] = useState(autoTrialEnabled)
  return (
    <section>
      <h2>{t('执行者')}</h2>
      <label>
        <input
          type="checkbox"
          checked={enabled}
          onChange={(event) => {
            setAutoTrialEnabled(event.target.checked)
            setEnabled(event.target.checked)
          }}
        />
        {t('保存角色后自动试运行，通过即启用')}
      </label>
      <p className="muted">{t('每次试运行会真实调用一次 CLI 与模型。')}</p>
    </section>
  )
}
