import type { RoleDraft } from './role-draft'
import { TextField } from './form-fields'
import { useI18n } from './preferences'

export const RoleBasics = ({ draft }: { draft: RoleDraft }) => {
  const { t } = useI18n()
  return (
    <>
      <input type="hidden" name="slug" value={draft.slug} />
      <TextField
        name="name"
        label={t('角色名称')}
        value={draft.name}
        placeholder={t('例如：全栈开发')}
      />
      <TextField name="responsibility" label={t('职责')} value={draft.responsibility} multiline />
      <details className="role-optional">
        <summary>{t('角色工作要求')}</summary>
        <TextField
          name="inputRequirements"
          label={t('输入要求')}
          value={draft.inputRequirements}
          multiline
          optional
        />
        <TextField
          name="deliveryRequirements"
          label={t('交付要求')}
          value={draft.deliveryRequirements}
          multiline
          optional
        />
      </details>
    </>
  )
}

export const RolePermission = ({ draft }: { draft: RoleDraft }) => {
  const { t } = useI18n()
  return (
    <>
      <label>
        {t('允许角色做什么')}
        <select name="permission" defaultValue={draft.permission}>
          <option value="read-only">{t('只读分析')}</option>
          <option value="workspace-write">{t('允许修改项目文件')}</option>
        </select>
      </label>
      <p className="field-note">{t('修改只发生在当前任务的隔离工作目录。')}</p>
      <details className="role-optional" data-role-options="advanced">
        <summary>{t('高级执行设置')}</summary>
        <label>
          {t('最大并发任务数')}
          <select name="maxConcurrency" defaultValue={draft.maxConcurrency}>
            <option value="1">1</option>
            <option value="2">2</option>
          </select>
        </label>
        <p className="field-note">{t('本机最多同时执行2项任务；同一项目只有一个写者。')}</p>
      </details>
    </>
  )
}
