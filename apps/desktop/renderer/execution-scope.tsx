import { useId } from 'react'
import type { Project } from '@linepin/agent-team-kernel/protocol'
import { Icon } from './icon'
import { useI18n } from './preferences'
import './menu.css'
import './execution-scope.css'

interface ScopeContext {
  project: Project | undefined
  writable: boolean
}

/** 普通文件夹直接在原处执行，没有隔离分支可以退回。 */
const inOriginalFolder = (project: Project | undefined): project is Project =>
  Boolean(project) && !project!.isDefault && project!.gitAtRegistration === false

/**
 * 发送前说明在哪里执行、能做什么。平时只是一个图标，点开看完整说明；
 * 普通文件夹写入后无法自动撤销，这一条必须不点开也能看到。
 */
export const ExecutionScope = ({ project, writable }: ScopeContext) => {
  const { t } = useI18n()
  const id = useId()
  const risky = writable && inOriginalFolder(project)
  return (
    <>
      <button
        type="button"
        className={risky ? 'quiet scope-trigger' : 'icon-button scope-trigger'}
        data-size="sm"
        aria-label={risky ? `${t('直接修改原文件')} · ${t('权限说明')}` : t('权限说明')}
        title={t('权限说明')}
        popoverTarget={id}
      >
        <Icon name={risky ? 'alert' : 'shield'} />
        {risky && <span>{t('直接修改原文件')}</span>}
      </button>
      <div id={id} popover="auto" className="menu-popover scope-popover" role="note">
        <ScopeDetails project={project} writable={writable} />
      </div>
    </>
  )
}

const ScopeDetails = ({ project, writable }: ScopeContext) => {
  const { t } = useI18n()
  const original = inOriginalFolder(project)
  const own = project && !project.isDefault ? project : undefined
  const place = own ? (original ? '原文件夹' : '隔离分支') : '默认工作目录'
  return (
    <>
      <strong>
        {t(place)} · {t(writable ? '可修改文件和运行命令' : '只读分析')}
      </strong>
      {own && <code>{own.repositoryPath}</code>}
      {original && writable && <p>{t('直接修改原文件，退回不会撤销')}</p>}
      {writable && (
        <p>
          {t(
            '命令以你的账号执行，可联网及访问项目外文件。隔离分支只隔离代码改动。危险操作依赖模型主动申请审批。',
          )}
        </p>
      )}
    </>
  )
}
