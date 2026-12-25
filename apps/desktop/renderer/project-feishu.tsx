import { useState } from 'react'
import type {
  Project,
  WorkspaceSnapshot,
  RoleVersion,
  ProjectFeishuStatus,
} from '@linepin/agent-team-kernel/protocol'
import { useI18n } from './preferences'
import { activeRoles } from './active-roles'
import { useProjectFeishu, type ProjectChannel } from './use-project-feishu'
import { FeishuUncertainTopics } from './feishu-uncertain-topics'
import { FeishuHistory } from './feishu-history'
import './project-feishu.css'

interface Context {
  project: Project
  state: WorkspaceSnapshot
}
type Group = NonNullable<ProjectFeishuStatus['group']>
const labels = {
  connected: '已连接',
  connecting: '正在连接',
  failed: '连接失败',
  reconnecting: '正在重连',
  disconnected: '未连接',
}

export const ProjectFeishu = ({ project, state }: Context) => {
  const { t } = useI18n()
  const channel = useProjectFeishu(project.id)
  const { status, error } = channel
  const group = status?.group
  return (
    <details className="project-feishu">
      <summary>
        {t('飞书协作')}
        <span>{group ? group.name : t('可选')}</span>
      </summary>
      <div className="topic-settings">
        {group ? (
          <LinkedGroup key={status.version} group={group} channel={channel} state={state} />
        ) : status ? (
          <LinkGroup project={project} state={state} channel={channel} />
        ) : (
          !error && <p>{t('正在查询')}</p>
        )}
        {error && <p role="alert">{error}</p>}
      </div>
    </details>
  )
}

const LinkGroup = ({ project, state, channel }: Context & { channel: ProjectChannel }) => {
  const { t } = useI18n()
  const bots = activeRoles(state).filter((role) => role.feishuBinding?.enabled)
  const [selected, select] = useState(bots[0]?.feishuBinding?.id)
  const [chatId, setChatId] = useState('')
  const [create, setCreate] = useState(false)
  const role = bots.find((item) => item.feishuBinding?.id === selected)
  const bind = () => {
    if (!role?.feishuBinding) return
    const bot = { roleId: role.id, bindingId: role.feishuBinding.id }
    void channel.change(
      create ? { ...bot, action: 'create' } : { ...bot, action: 'bind', chatId: chatId.trim() },
    )
  }
  return (
    <>
      <p>
        {t(
          '关联后，每个新对话自动创建一个话题，也可以在群里 @机器人 直接派活。历史对话需手动选择，未关联也可正常工作。',
        )}
      </p>
      {bots.length === 0 ? (
        <MissingBot />
      ) : (
        <>
          <BotSelector bots={bots} selected={role?.feishuBinding?.id} select={select} />
          <GroupTarget
            name={project.name}
            create={create}
            setCreate={setCreate}
            chatId={chatId}
            setChatId={setChatId}
          />
          <GroupVisibility />
          <button
            type="button"
            className="primary"
            disabled={
              channel.busy || !role || (!create && !/^oc_[a-zA-Z0-9_-]+$/.test(chatId.trim()))
            }
            onClick={bind}
          >
            {t(create ? '创建并关联' : '验证并关联')}
          </button>
        </>
      )}
    </>
  )
}

const MissingBot = () => {
  const { t } = useI18n()
  return (
    <p className="field-note">
      {t('请先在「成员」中为一个角色授权飞书机器人，其他成员无需授权。')}
    </p>
  )
}

const GroupVisibility = () => {
  const { t } = useI18n()
  return (
    <p className="field-note">
      {t('群成员可见标题、执行状态、人工请求和回答全文。只有授权所有者可以派活和处理请求。')}
    </p>
  )
}

const LinkedGroup = ({
  group,
  channel,
  state,
}: {
  group: Group
  channel: ProjectChannel
  state: WorkspaceSnapshot
}) => {
  const { t } = useI18n()
  const [confirm, setConfirm] = useState(false)
  const { busy, change, status } = channel
  return (
    <>
      <p>
        <strong>{group.name}</strong> · {t(labels[group.state])}
      </p>
      <small>{group.chatId}</small>
      <p>{t('新对话自动同步。在群里 @机器人 发消息即新建对话，在话题里 @机器人 会接着做。')}</p>
      {status && <TopicProgress status={status} />}
      <FeishuUncertainTopics channel={channel} tasks={state.tasks} />
      <FeishuHistory channel={channel} tasks={state.tasks} />
      {confirm && <p>{t('解除后停止同步，双方已有记录保留。在途消息仍可能送达。')}</p>}
      <div className="topic-actions">
        <button
          type="button"
          disabled={busy}
          onClick={() => (confirm ? setConfirm(false) : void change({ action: 'reconnect' }))}
        >
          {t(confirm ? '取消' : '重新连接')}
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => (confirm ? void change({ action: 'unbind' }) : setConfirm(true))}
        >
          {t(confirm ? '确认解除关联' : '解除关联')}
        </button>
      </div>
    </>
  )
}

const BotSelector = ({
  bots,
  selected,
  select,
}: {
  bots: RoleVersion[]
  selected: string | undefined
  select: (id: string) => void
}) => {
  const { t } = useI18n()
  return (
    <label>
      {t('项目机器人')}
      <select value={selected ?? ''} onChange={(e) => select(e.target.value)}>
        {!selected && <option value="">{t('选择机器人')}</option>}
        {bots.map((item) => (
          <option key={item.id} value={item.feishuBinding!.id}>
            {item.name} · {item.feishuBinding!.appId}
          </option>
        ))}
      </select>
    </label>
  )
}

const GroupTarget = ({
  name,
  create,
  setCreate,
  chatId,
  setChatId,
}: {
  name: string
  create: boolean
  setCreate: (value: boolean) => void
  chatId: string
  setChatId: (value: string) => void
}) => {
  const { t } = useI18n()
  return (
    <>
      {' '}
      <label>
        {t('项目话题群')}
        <select
          value={create ? 'create' : 'bind'}
          onChange={(e) => setCreate(e.target.value === 'create')}
        >
          <option value="bind">{t('关联已有话题群')}</option>
          <option value="create">{t('新建话题群')}</option>
        </select>
      </label>
      {create ? (
        <p>
          {t('将创建私有话题群并邀请机器人所有者')} · {name}
        </p>
      ) : (
        <label>
          {t('先邀请机器人入群，再填写群 ID')}
          <input
            value={chatId}
            maxLength={200}
            placeholder="oc_…"
            onChange={(e) => setChatId(e.target.value)}
          />
        </label>
      )}
    </>
  )
}

const TopicProgress = ({ status }: { status: ProjectFeishuStatus }) => {
  const { t } = useI18n()
  const ready = status.topics.filter((topic) => topic.messageId).length
  const pending = status.topics.length - ready
  const error = status.group?.error ?? status.topics.find((item) => item.error)?.error
  const message =
    error === 'FEISHU_NOT_CONFIGURED'
      ? '请检查成员的飞书授权。更换机器人后，请重新关联项目。'
      : error
  return (
    <div role="status">
      <p>
        {t('已有话题')} · {ready}　{t('等待创建')} · {pending}
      </p>
      {message && <p role="alert">{t(message).replace(/^[A-Z_]+: /, '')}</p>}
    </div>
  )
}
