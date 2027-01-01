import { useEffect, useRef, useState } from 'react'
import {
  desktopStatusSchema,
  updateStatusSchema,
  type DesktopPreferencesUpdate,
  type UpdateStatus,
} from '../../../packages/system-bridge/desktop-contract'
import { desktop } from './desktop-api'
import { useI18n } from './preferences'

type DesktopStatus = ReturnType<typeof desktopStatusSchema.parse>

const readStatus = async () => desktopStatusSchema.parse(await desktop().status())

const useDesktopStatus = () => {
  const [status, setStatus] = useState<DesktopStatus>()
  const [failed, setFailed] = useState(false)
  const latest = useRef(0)
  useEffect(() => {
    readStatus().then(setStatus, () => setFailed(true))
  }, [])
  /** 先显示用户的选择，不等写盘；保存失败时恢复为实际值。连续操作只采用最后一次的结果。 */
  const save = async (input: DesktopPreferencesUpdate) => {
    const request = ++latest.current
    const isLatest = () => request === latest.current
    setStatus((current) => current && desktopStatusSchema.parse({ ...current, ...input }))
    try {
      const saved = desktopStatusSchema.parse(await desktop().save(input))
      if (!isLatest()) return
      setStatus(saved)
      setFailed(false)
    } catch {
      const actual = await readStatus().catch(() => undefined)
      if (!isLatest()) return
      if (actual) setStatus(actual)
      setFailed(true)
    }
  }
  return { status, failed, save: (input: DesktopPreferencesUpdate) => void save(input) }
}

/** 后台运行相关的系统选项；勾选即保存。 */
export const BackgroundSettings = () => {
  const { t } = useI18n()
  const { status, failed, save } = useDesktopStatus()
  return (
    <section className="notification-settings" aria-label={t('后台运行')}>
      <h2>{t('后台运行')}</h2>
      {failed && <p role="alert">{t('设置没有保存，请重试。')}</p>}
      {status && (
        <>
          <CheckLine
            label={t('执行期间防止电脑自动睡眠')}
            checked={status.keepAwake}
            change={(keepAwake) => save({ keepAwake })}
          />
          {status.loginSupported && (
            <CheckLine
              label={t('登录系统后自动打开拾线')}
              checked={status.openAtLogin}
              change={(openAtLogin) => save({ openAtLogin })}
            />
          )}
        </>
      )}
      <p className="field-note">
        {t('定时任务只在拾线运行且电脑没有睡眠时触发。合上笔记本屏幕仍会睡眠。')}
      </p>
    </section>
  )
}

const updateText: Record<Exclude<UpdateStatus['state'], 'available' | 'unknown'>, string> = {
  latest: '已是最新版本。',
  unpublished: '还没有公开发布的版本。',
  failed: '没有查到，请检查网络后重试。',
}

export const UpdateSettings = () => {
  const { t } = useI18n()
  const { status, failed, save } = useDesktopStatus()
  const [result, setResult] = useState<UpdateStatus>()
  const [checking, setChecking] = useState(false)
  const check = async () => {
    setChecking(true)
    try {
      setResult(updateStatusSchema.parse(await desktop().checkUpdate()))
    } catch {
      setResult({ state: 'failed' })
    }
    setChecking(false)
  }
  return (
    <section className="notification-settings" aria-label={t('更新')}>
      <h2>{t('更新')}</h2>
      {failed && <p role="alert">{t('设置没有保存，请重试。')}</p>}
      {status && (
        <CheckLine
          label={t('每天检查一次新版本')}
          checked={status.checkUpdates}
          change={(checkUpdates) => save({ checkUpdates })}
        />
      )}
      <p className="field-note">{t('只向 GitHub 查询最新版本号，不发送项目或对话内容。')}</p>
      <div className="settings-actions">
        <button type="button" disabled={checking} onClick={() => void check()}>
          {t(checking ? '正在检查…' : '检查更新')}
        </button>
        <UpdateResult result={result} />
      </div>
    </section>
  )
}

const UpdateResult = ({ result }: { result: UpdateStatus | undefined }) => {
  const { t } = useI18n()
  if (!result || result.state === 'unknown') return null
  if (result.state !== 'available') return <span role="status">{t(updateText[result.state])}</span>
  return (
    <>
      <span role="status">{t('拾线 N 已发布。').replace('N', result.version)}</span>
      <button type="button" onClick={() => void desktop().openRelease()}>
        {t('查看并下载')}
      </button>
    </>
  )
}

const CheckLine = ({
  label,
  checked,
  change,
}: {
  label: string
  checked: boolean
  change: (checked: boolean) => void
}) => (
  <label className="check-line">
    <input type="checkbox" checked={checked} onChange={(event) => change(event.target.checked)} />
    {label}
  </label>
)
