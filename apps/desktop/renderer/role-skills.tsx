import type { SkillPackage, SkillReference } from '@linepin/agent-team-kernel/protocol'
import { useI18n } from './preferences'
import './skills.css'

export const RoleSkills = ({
  skills,
  selected,
}: {
  skills: SkillPackage[]
  selected: SkillReference[]
}) => {
  const { t } = useI18n()
  const visible = skills.filter(
    (skill) => skill.available || selected.some((ref) => ref.id === skill.id),
  )
  return (
    <fieldset className="role-skills">
      <legend>{t('固定技能版本')}</legend>
      {!visible.length && <p>{t('在“技能”中添加并安装后，可在此绑定。')}</p>}
      {visible.map((skill) => (
        <label key={skill.id}>
          <input
            name="skills"
            type="checkbox"
            value={`${skill.id}@${skill.digest}`}
            defaultChecked={selected.some(
              (ref) => ref.id === skill.id && ref.digest === skill.digest,
            )}
          />
          <span>
            {skill.name} · {skill.source.commit.slice(0, 10)}
            {!skill.available && <> · {t('已卸载，请取消或选择新版本')}</>}
          </span>
        </label>
      ))}
      <p className="field-note">
        {t('可修改文件的角色还会用到本机 CLI 已安装的技能，不必在这里重复绑定。')}
      </p>
    </fieldset>
  )
}
