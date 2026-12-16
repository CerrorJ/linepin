import { useEffect, useRef, useState } from 'react'
import type { RoleVersion } from '@linepin/agent-team-kernel/protocol'
import {
  initialRoleDraft,
  readRoleDraft,
  writeRoleDraft,
  clearRoleDraft,
  roleDraftKey,
  rememberSelectedRole,
} from './role-draft'
import { roleDraftStorage } from './role-draft-storage'

/** 本地只保存未提交表单及其起始版本；角色身份在保存后转入编辑时明确切换。 */
export const useRoleFormDraft = (
  role: RoleVersion | undefined,
  roles: RoleVersion[],
  newDraftId = 'new',
) => {
  const key = useRef(roleDraftKey(role, newDraftId))
  const form = useRef<HTMLFormElement>(null)
  const [state, setState] = useState(() => initialState(role, roles, key.current))
  const [volatile, setVolatile] = useState(() => roleDraftStorage.volatile())
  const persist = (step = state.step) => {
    if (!form.current) return
    writeRoleDraft(key.current, form.current, step)
    setVolatile(roleDraftStorage.volatile())
  }
  const adopt = (saved: RoleVersion) => {
    key.current = roleDraftKey(saved)
    rememberSelectedRole(saved.id)
    setVolatile(roleDraftStorage.volatile())
    setState((current) => resetState(saved, current.step, current.revision + 1))
  }
  const reload = (currentRole: RoleVersion | undefined) => {
    clearRoleDraft(key.current)
    key.current = roleDraftKey(currentRole, newDraftId)
    rememberSelectedRole(currentRole?.id ?? newDraftId)
    setVolatile(roleDraftStorage.volatile())
    setState((current) => resetState(currentRole, 0, current.revision + 1))
  }
  useEffect(() => {
    rememberSelectedRole(role?.id ?? newDraftId)
  }, [role?.id, newDraftId])
  return {
    ...state,
    volatile,
    key,
    form,
    persist,
    adopt,
    reload,
    baseMissing: state.initial.baseVersion > 0 && !state.base,
    selectStep: (step: number) => setState((current) => ({ ...current, step })),
  }
}

const resetState = (base: RoleVersion | undefined, step: number, revision: number) => {
  const initial = initialRoleDraft(base)
  return { initial, base, step, revision }
}

const initialState = (role: RoleVersion | undefined, roles: RoleVersion[], key: string) => {
  const fallback = initialRoleDraft(role)
  const stored = readRoleDraft(key, fallback)
  const version = stored?.baseVersion ?? fallback.baseVersion
  const base = role && roles.find((item) => item.id === role.id && item.version === version)
  // 新增字段须从草稿固定的历史版本补缺省，不能借最新配置静默改写旧草稿。
  const initial =
    stored && base ? (readRoleDraft(key, initialRoleDraft(base)) ?? stored) : (stored ?? fallback)
  return { initial, base, step: Math.min(initial.step, 1), revision: 0 }
}
