import type { CliCheckResult } from '@linepin/agent-team-kernel/protocol'
import { useI18n } from './preferences'
type Profile = NonNullable<CliCheckResult['execution']>
const images = {
  native: '原生图片输入',
  negotiated: '图片输入需会话确认',
  file: '仅文件引用',
  unsupported: '暂不可用',
}
const modes = {
  once: '一次性执行',
  unsupported: '暂不可用',
  'app-server': 'app-server',
  acp: 'ACP',
  'stream-json': 'stream-json',
}
/** 版本探针没有打开真实会话，不能承诺模型支持图片或已登录。 */
export const ExecutionProfile = ({ profile }: { profile: Profile }) => {
  const { t } = useI18n()
  return (
    <section className="execution-profile">
      <h4>{t('按版本预估的执行能力')}</h4>
      <dl>
        <dt>{t('双向最低版本')}</dt>
        <dd>{profile.minimum}</dd>
        <dt>{t('可写执行')}</dt>
        <dd>{t(modes[profile.writable])}</dd>
        <dt>{t('只读执行')}</dt>
        <dd>{t(modes[profile.readOnly])}</dd>
        <dt>{t('图片')}</dt>
        <dd>{t(images[profile.images])}</dd>
        <dt>{t('整理上下文')}</dt>
        <dd>{t(profile.compact ? '已接入' : '暂不可用')}</dd>
      </dl>
      <p className="field-note">
        {t('以会话握手和模型支持为准。可写执行使用本机账号权限，业务审批依赖执行者主动申请。')}
      </p>
    </section>
  )
}
