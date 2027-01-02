import type { Run, WorkspaceSnapshot } from '@linepin/agent-team-kernel/protocol'
import { sourceLabels, useLocalSkills } from './local-skill-inventory'
import { useI18n } from './preferences'

/** 历史只按原始 ID 与内容摘要关联，不能拿最新同名包补齐历史。 */
export const PinnedSkills = ({ run, state }: { run: Run; state: WorkspaceSnapshot }) => {
  const { t } = useI18n()
  const { items, failed, loading } = useLocalSkills()
  return (
    <section className="pinned-skills" aria-label={t('角色固定技能')}>
      <h4>{t('角色固定技能')}</h4>
      <p className="field-note">
        {t('同名时，执行指令指定使用固定版本。本机列表反映当前安装情况。')}
      </p>
      {loading && <small>{t('正在扫描本机技能…')}</small>}
      {failed && <small>{t('本机技能读取失败，请重试。')}</small>}
      {run.roleSnapshot.skills.map((ref) => {
        const skill = state.skills.find((s) => s.id === ref.id && s.digest === ref.digest)
        if (!skill)
          return (
            <p key={ref.id}>
              {t('来源记录不可用')} · {ref.digest}
            </p>
          )
        return (
          <details className="execution-info" key={ref.id}>
            <summary>
              {skill.name} · {skill.source.name} @ {skill.source.commit.slice(0, 12)}
            </summary>
            <p>
              {skill.source.repository} · {skill.directory}
            </p>
            <p>
              Git · <code>{skill.source.commit}</code>
            </p>
            <p>
              {t('技能包摘要')} · SHA-256 · <code>{ref.digest}</code>
            </p>
            {items
              ?.filter((i) => i.name === skill.name)
              .map((i, n) => (
                <p key={n}>
                  {t('本机同名技能')} · {i.sources.map((s) => t(sourceLabels[s])).join(' · ')} ·{' '}
                  {t('声明版本')} {i.declaredVersion || t('未声明')}
                </p>
              ))}
          </details>
        )
      })}
    </section>
  )
}
