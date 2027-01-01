import { Icon } from './icon'
import { useEffect, useState } from 'react'
import {
  localSkillsSchema,
  type LocalSkill,
  type LocalSkillSource,
} from '@linepin/agent-team-kernel/protocol'
import { workflow } from './desktop-api'
import { useI18n } from './preferences'

export const sourceLabels: Record<LocalSkillSource, string> = {
  agents: '共享技能目录',
  codex: 'Codex',
  claude: 'Claude Code',
}

export const LocalSkillInventory = ({ query }: { query: string }) => {
  const { t } = useI18n()
  const { items, failed, loading, refresh } = useLocalSkills()
  const search = query.trim().toLocaleLowerCase()
  const visible = items?.filter((item) =>
    [
      item.name,
      item.declaredVersion,
      item.description,
      ...item.sources.map((source) => t(sourceLabels[source])),
    ]
      .join(' ')
      .toLocaleLowerCase()
      .includes(search),
  )
  return (
    <section className="local-skill-inventory" aria-label={t('本机发现')}>
      <div className="local-skill-heading">
        <h2>{t('本机发现')}</h2>
        <LocalSkillRefresh loading={loading} refresh={refresh} />
      </div>
      <p className="field-note">{t('读取用户级技能目录。各 CLI 仍按自己的配置加载技能。')}</p>
      {loading && <p role="status">{t('正在扫描本机技能…')}</p>}
      {failed && <p role="alert">{t('本机技能读取失败，请重试。')}</p>}
      {visible &&
        (visible.length ? (
          <LocalSkillList items={visible} />
        ) : (
          <p>{t(search ? '没有找到匹配的本机技能' : '未发现本机技能')}</p>
        ))}
    </section>
  )
}

const LocalSkillRefresh = ({ loading, refresh }: { loading: boolean; refresh: () => void }) => {
  const { t } = useI18n()
  return (
    <button
      type="button"
      className="icon-button"
      data-size="sm"
      title={t('重新扫描')}
      aria-label={t('重新扫描')}
      aria-busy={loading}
      disabled={loading}
      onClick={refresh}
    >
      <Icon name="refresh" />
    </button>
  )
}

export const useLocalSkills = () => {
  const [items, setItems] = useState<LocalSkill[]>()
  const [failed, setFailed] = useState(false)
  const [loading, setLoading] = useState(true)
  const [scan, setScan] = useState(0)
  useEffect(() => {
    let current = true
    void (async () => {
      try {
        const skills = localSkillsSchema.parse(await workflow().localSkills())
        if (current) setItems(skills)
      } catch {
        if (current) setFailed(true)
      } finally {
        if (current) setLoading(false)
      }
    })()
    return () => {
      current = false
    }
  }, [scan])
  const refresh = () => {
    setLoading(true)
    setFailed(false)
    setScan((current) => current + 1)
  }
  return { items, failed, loading, refresh }
}

const LocalSkillList = ({ items }: { items: LocalSkill[] }) => {
  const { t } = useI18n()
  return (
    <ul className="local-skill-list">
      {items.map((item, index) => (
        <li key={`${index}:${item.sources[0]}:${item.name}`}>
          <strong>{item.name}</strong>
          <small>
            {t('声明版本')} · {item.declaredVersion || t('未声明')}
          </small>
          <small>{item.sources.map((source) => t(sourceLabels[source])).join(' · ')}</small>
          {item.description && <p>{item.description}</p>}
        </li>
      ))}
    </ul>
  )
}
