import { useEffect, useRef, useState } from 'react'
import { z } from 'zod'
import type { RoleVersion } from '@linepin/agent-team-kernel/protocol'
import { useI18n } from './preferences'
import { workflow } from './desktop-api'

const idSchema = z.object({ id: z.string().uuid() })
const statusSchema = z.object({
  phase: z.enum(['starting', 'authorize', 'message', 'verified', 'expired', 'failed']),
  code: z
    .string()
    .regex(/^\d{6}$/)
    .optional(),
})
type PairStatus = z.infer<typeof statusSchema>

export const RoleFeishuPairing = ({ role }: { role: RoleVersion | undefined }) => {
  const { t } = useI18n()
  const { id, status, connect, reset } = usePairing(role)
  const phase = status?.phase
  return (
    <div className="role-pairing">
      {status && <PairingStatus status={status} />}
      {phase === 'verified' ? (
        <input name="roleFeishuPairingId" type="hidden" value={id} />
      ) : (
        <>
          <button
            type="button"
            disabled={phase === 'starting'}
            onClick={(event) => void connect(event.currentTarget)}
          >
            {t(phase === 'failed' || phase === 'expired' ? '重新授权' : '前往飞书授权')}
          </button>
          <p className="field-note">{t('可以先保存角色，之后再关联飞书。')}</p>
        </>
      )}
      {id && (
        <button type="button" onClick={reset}>
          {t('取消关联')}
        </button>
      )}
    </div>
  )
}

const usePairing = (role: RoleVersion | undefined) => {
  const [id, setId] = useState('')
  const [status, setStatus] = useState<PairStatus>()
  const active = useRef(true)
  const starting = useRef(false)
  useEffect(() => {
    active.current = true
    return () => {
      active.current = false
    }
  }, [])
  usePairingStatus(id, setStatus)
  const connect = async (element: HTMLButtonElement) => {
    if (starting.current) return
    const name = new FormData(element.form ?? document.createElement('form')).get('name')
    starting.current = true
    setStatus({ phase: 'starting' })
    try {
      const { id: next } = idSchema.parse(
        await workflow().startRoleFeishuPair(
          (typeof name === 'string' && name.trim().slice(0, 80)) ||
            role?.name.slice(0, 80) ||
            'Linepin',
        ),
      )
      if (active.current) setId(next)
      else
        void workflow()
          .cancelRoleFeishuPair(next)
          .catch(() => undefined)
    } catch {
      if (active.current) setStatus({ phase: 'failed' })
    } finally {
      starting.current = false
    }
  }
  const reset = () => {
    setId('')
    setStatus(undefined)
  }
  return { id, status, connect, reset }
}

const PairingStatus = ({ status }: { status: PairStatus }) => {
  const { t } = useI18n()
  const labels = {
    starting: '正在准备飞书授权…',
    authorize: '请在打开的飞书页面完成授权。',
    message: '在打开的机器人私聊中发送以下验证码。',
    verified: '已核验飞书会话，保存后完成关联。',
    expired: '飞书授权已过期，请重新授权。',
    failed: '未完成飞书授权。请检查飞书权限后重试。',
  } as const
  return (
    <p role="status">
      {t(labels[status.phase])} {status.code && <strong>{status.code}</strong>}
    </p>
  )
}

const usePairingStatus = (id: string, setStatus: (status: PairStatus) => void) => {
  useEffect(() => {
    if (!id) return
    let stopped = false
    let timer: ReturnType<typeof setTimeout>
    const poll = async () => {
      try {
        const status = statusSchema.parse(await workflow().roleFeishuPairStatus(id))
        if (stopped) return
        setStatus(status)
        if (status.phase !== 'expired' && status.phase !== 'failed')
          timer = setTimeout(() => void poll(), 1000)
      } catch {
        if (!stopped) setStatus({ phase: 'failed' })
      }
    }
    void poll()
    return () => {
      stopped = true
      clearTimeout(timer)
      void workflow()
        .cancelRoleFeishuPair(id)
        .catch(() => undefined)
    }
  }, [id, setStatus])
}
