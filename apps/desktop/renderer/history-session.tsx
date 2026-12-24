import type { CliSessions, Project } from '@linepin/agent-team-kernel/protocol'
import { CreateDialog } from './create-dialog'
import { cliDisplayName, type ExecutorCli } from './default-executors'
import { usesModelProfile, type ExecutorChoice } from './executor-choice'
import { Icon } from './icon'
import { useI18n } from './preferences'
import { dateTimeText } from './schedule-timing'
import { useHistorySessions } from './use-history-sessions'
import './history-session.css'

export interface HistoryChoice {
  id: string
  title: string
  cli: ExecutorCli
}

interface PickerContext {
  /** 默认工作目录建立前没有可以继续的会话。 */
  project: Project | undefined
  choice: ExecutorChoice
  value: HistoryChoice | undefined
  change: (value: HistoryChoice | undefined) => void
  disabled: boolean
}

/** 接着终端里用过的 CLI 会话继续；自定义模型服务打不开这些会话，因此不提供入口。 */
export const HistorySessionPicker = (props: PickerContext) => {
  const { project, choice, value, change, disabled } = props
  if (value) return <SelectedSession value={value} clear={() => change(undefined)} />
  if (!project || usesModelProfile(choice)) return null
  return (
    <div className="history-session">
      <CreateDialog
        title="从历史会话继续"
        error=""
        primary={false}
        quiet
        closeIcon
        disabled={disabled}
        triggerIcon={<Icon name="clock" />}
      >
        {(close) => (
          <SessionList
            project={project}
            choice={choice}
            select={(session) => {
              change({ id: session.id, title: session.title, cli: choice.cli })
              close()
              focusGoal()
            }}
          />
        )}
      </CreateDialog>
    </div>
  )
}

/** 选好会话后直接写要求，不必再点一次输入框。 */
const focusGoal = () =>
  requestAnimationFrame(() =>
    document.querySelector<HTMLTextAreaElement>('.quick-task-page textarea[name="goal"]')?.focus(),
  )

const SelectedSession = ({ value, clear }: { value: HistoryChoice; clear: () => void }) => {
  const { t } = useI18n()
  return (
    <p className="history-session-selected">
      <Icon name="clock" />
      <span>{t('接着历史会话')}</span>
      <strong title={value.title}>{value.title}</strong>
      <button
        type="button"
        className="icon-button"
        data-size="sm"
        aria-label={t('不接历史会话')}
        title={t('不接历史会话')}
        onClick={clear}
      >
        <Icon name="close" />
      </button>
    </p>
  )
}

type Session = CliSessions[number]

const SessionList = ({
  project,
  choice,
  select,
}: {
  project: Project
  choice: ExecutorChoice
  select: (session: Session) => void
}) => {
  const { t } = useI18n()
  const name = cliDisplayName[choice.cli]
  const { state, retry } = useHistorySessions(project.id, choice.cli)
  if (state.status === 'loading') return <p role="status">{t('正在读取历史会话…')}</p>
  if (state.status === 'error')
    return (
      <div className="history-session-error">
        <p role="alert">{t('没有读到历史会话，请确认 N 已安装并登录。').replace('N', name)}</p>
        <button type="button" onClick={retry}>
          {t('重试')}
        </button>
      </div>
    )
  if (!state.sessions.length)
    return <p>{t('这个文件夹里还没有可以继续的 N 会话。').replace('N', name)}</p>
  return (
    <>
      <p className="field-note">
        {t(
          project.gitAtRegistration === false
            ? '会沿用会话里的内容，并在原文件夹中执行。'
            : '会沿用会话里的内容，在隔离分支中执行。原文件夹里未提交的改动不会带过来。',
        )}
      </p>
      <ul className="history-session-list" aria-label={t('历史会话')}>
        {state.sessions.map((session) => (
          <SessionItem key={session.id} session={session} select={() => select(session)} />
        ))}
      </ul>
    </>
  )
}

const SessionItem = ({ session, select }: { session: Session; select: () => void }) => {
  const { t, language } = useI18n()
  const provider = session.incompatibleProvider
  return (
    <li>
      <button type="button" disabled={Boolean(provider)} onClick={select}>
        <strong>{session.title}</strong>
        <small>
          {dateTimeText(session.updatedAt, language)}
          {provider && ` · ${t('使用其他模型服务创建，不能在这里继续')}`}
        </small>
      </button>
    </li>
  )
}
