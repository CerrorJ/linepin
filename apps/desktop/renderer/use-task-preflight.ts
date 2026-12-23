import { useCallback, useEffect, useRef, useState } from 'react'
import {
  taskPreflightSchema,
  type PreflightInput,
  type TaskPreflight,
} from '@linepin/agent-team-kernel/protocol'
import { workflow } from './desktop-api'
import type { WorkspaceActions } from './use-workspace'
import { confirmedPreflightCommand, sameIntent } from './preflight-command'

/** 一次检查的意图与结果始终成对保存；指纹只对它检查过的那个版本有效。 */
interface CheckedPreflight {
  intent: PreflightInput
  result: TaskPreflight
}

/**
 * 打开时检查一次；之后只有明确重新检查才采用最新任务或 Run，不随快照自动重查。
 * 确认使用该次检查自己的意图与指纹；检查通过后任务又改变时要求重新检查。
 */
export const useTaskPreflight = (current: PreflightInput, actions: WorkspaceActions) => {
  const query = usePreflightQuery(current)
  const confirming = useRef(false)
  const { checked, querying } = query
  const outdated = Boolean(checked?.result.canStart && !sameIntent(checked.intent, current))
  const needsRefresh = query.needsRefresh || outdated
  const confirm = async (close: () => void) => {
    const fingerprint = checked?.result.canStart && checked.result.configurationFingerprint
    if (!fingerprint || querying || needsRefresh || actions.busy || confirming.current) return
    confirming.current = true
    try {
      const receipt = await actions.execute(confirmedPreflightCommand(checked.intent, fingerprint))
      if (receipt) close()
      else query.requireRefresh()
    } finally {
      confirming.current = false
    }
  }
  return {
    result: checked?.result,
    error: query.error,
    querying,
    needsRefresh,
    refresh: query.refresh,
    confirm,
  }
}

const usePreflightQuery = (current: PreflightInput) => {
  const latest = useRef(current)
  latest.current = current
  const [checked, setChecked] = useState<CheckedPreflight>()
  const [error, setError] = useState('')
  // 打开即检查；从首帧起就是检查中，避免先闪出没有原因的“暂时无法开始”。
  const [querying, setQuerying] = useState(true)
  const [needsRefresh, setNeedsRefresh] = useState(false)
  const generation = useRef(0)
  const refresh = useCallback(async () => {
    const request = ++generation.current
    const intent = latest.current
    setQuerying(true)
    setChecked(undefined)
    setError('')
    setNeedsRefresh(false)
    try {
      const result = taskPreflightSchema.parse(await workflow().preflight(intent))
      if (request === generation.current) setChecked({ intent, result })
    } catch (reason) {
      if (request === generation.current)
        setError(reason instanceof Error ? reason.message : '执行前检查未完成')
    } finally {
      if (request === generation.current) setQuerying(false)
    }
  }, [])
  // 旧异步查询及已关闭界面的结果不能覆盖新的检查。
  useEffect(() => {
    void refresh()
    return () => {
      generation.current++
    }
  }, [refresh])
  return {
    checked,
    error,
    querying,
    needsRefresh,
    refresh,
    requireRefresh: () => setNeedsRefresh(true),
  }
}
