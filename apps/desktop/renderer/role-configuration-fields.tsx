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
      <TextField
        name="responsibility"
        label={t('职责')}
        value={draft.responsibility}
        placeholder={t('例如：负责前端开发。动手前先确认需求，交付时说明改动和测试结果。')}
        multiline
      />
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
      <p className="field-note">
        {t('Git 项目的修改只发生在该对话的隔离分支；普通文件夹会直接修改原文件。')}
      </p>
      <details className="role-optional" data-role-options="advanced">
        <summary>{t('高级执行设置')}</summary>
        <label>
          {t('分组（可选）')}
          <input
            name="group"
            maxLength={40}
            defaultValue={draft.group}
            placeholder={t('例如：开发')}
          />
        </label>
        <p className="field-note">{t('团队协作时，成员的模型服务受限会由同组的其他成员接替。')}</p>
      </details>
    </>
  )
}
