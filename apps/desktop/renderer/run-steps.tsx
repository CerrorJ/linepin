import { useState } from 'react'
import type { RunPreview } from '@linepin/agent-team-kernel/protocol'
import { useI18n } from './preferences'

type Steps = NonNullable<RunPreview>['steps']

/** 默认只露出最近几步，避免长任务把对话撑满；展开后显示内核保留的全部步骤。 */
const recentCount = 6

const stateText = { running: '进行中', done: '完成', failed: '失败' } as const

/**
 * CLI 正在做什么：来自内核内存中的工具开始/结束事件，执行结束即消失。
 * 标签由内核给出中文；“调用 X”里的 X 是工具名，只翻译前缀。
 */
export const RunSteps = ({ steps, omitted }: { steps: Steps; omitted: number }) => {
  const { t } = useI18n()
  const [expanded, setExpanded] = useState(false)
  if (!steps.length) return null
  const hidden = expanded ? 0 : Math.max(0, steps.length - recentCount)
  const earlier = omitted + hidden
  return (
    <div className="run-steps">
      {earlier > 0 && (
        <button
          type="button"
          className="run-steps-more"
          aria-expanded={expanded}
          disabled={hidden === 0}
          onClick={() => setExpanded(true)}
        >
          {t('更早的 N 步').replace('N', String(earlier))}
        </button>
      )}
      <ol aria-label={t('执行步骤')}>
        {steps.slice(hidden).map((step) => (
          <li key={step.id} data-state={step.state}>
            <span className="run-step-icon" aria-hidden="true" />
            <span className="run-step-label">{stepLabel(step.label, t)}</span>
            {step.detail && <code title={step.detail}>{step.detail}</code>}
            <span className="visually-hidden">{t(stateText[step.state])}</span>
          </li>
        ))}
      </ol>
    </div>
  )
}

const stepLabel = (label: string, t: (text: string) => string) =>
  label.startsWith('调用 ') ? `${t('调用')} ${label.slice(3)}` : t(label)
