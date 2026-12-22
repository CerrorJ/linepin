import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'
import type { WorkspaceSnapshot } from '@linepin/agent-team-kernel/protocol'
import { Icon } from './icon'
import {
  filterEntries,
  paletteEntries,
  type PaletteEntry,
  type PaletteTargets,
} from './palette-entries'
import { useI18n } from './preferences'
import './command-palette.css'

interface PaletteContext {
  state: WorkspaceSnapshot | undefined
  targets: PaletteTargets
  close: () => void
}

/** 命令面板：一个输入框找对话、项目和常用操作。只做跳转，不直接执行业务决定。 */
export const CommandPalette = ({ state, targets, close }: PaletteContext) => {
  const { t } = useI18n()
  const dialog = useRef<HTMLDialogElement>(null)
  const [query, setQuery] = useState('')
  const [index, setIndex] = useState(0)
  const list = useId()
  const entries = filterEntries(paletteEntries(state, targets, t), query)
  const active = entries[Math.min(index, entries.length - 1)]
  useEffect(() => dialog.current?.showModal(), [])
  const choose = (entry: PaletteEntry | undefined) => {
    if (!entry) return
    // 先关闭再跳转，让目标页面拿到焦点，而不是被模态框还原的焦点抢回去。
    dialog.current?.close()
    entry.run()
  }
  const pressed = (event: KeyboardEvent) => {
    const next = nextIndex(event, active ? entries.indexOf(active) : 0, entries.length)
    if (next !== undefined) setIndex(next)
    else if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
      event.preventDefault()
      choose(active)
    }
  }
  return (
    <dialog
      ref={dialog}
      className="command-palette"
      aria-label={t('搜索与命令')}
      onClose={close}
      onClick={(event) => {
        if (event.target === event.currentTarget) event.currentTarget.close()
      }}
      onKeyDown={pressed}
    >
      <PaletteInput
        list={list}
        active={active && `${list}-${active.id}`}
        query={query}
        change={(value) => {
          setQuery(value)
          setIndex(0)
        }}
      />
      <PaletteList id={list} entries={entries} active={active} choose={choose} />
    </dialog>
  )
}

/** 上下键首尾相接；输入法组字期间方向键属于候选词。 */
const nextIndex = (event: KeyboardEvent, current: number, count: number) => {
  const step = { ArrowDown: 1, ArrowUp: -1 }[event.key]
  if (!step || !count || event.nativeEvent.isComposing) return undefined
  event.preventDefault()
  return (current + step + count) % count
}

const PaletteInput = ({
  list,
  active,
  query,
  change,
}: {
  list: string
  active: string | undefined
  query: string
  change: (query: string) => void
}) => {
  const { t } = useI18n()
  return (
    <label className="command-palette-input">
      <Icon name="search" />
      <input
        role="combobox"
        aria-label={t('搜索与命令')}
        aria-expanded="true"
        aria-controls={list}
        aria-activedescendant={active}
        placeholder={t('搜索对话、项目或操作')}
        value={query}
        autoFocus
        onChange={(event) => change(event.target.value)}
      />
    </label>
  )
}

const PaletteList = ({
  id,
  entries,
  active,
  choose,
}: {
  id: string
  entries: PaletteEntry[]
  active: PaletteEntry | undefined
  choose: (entry: PaletteEntry) => void
}) => {
  const { t } = useI18n()
  const selected = useRef<HTMLDivElement>(null)
  useEffect(() => selected.current?.scrollIntoView({ block: 'nearest' }), [active?.id])
  if (!entries.length) return <p className="command-palette-empty">{t('没有匹配的结果')}</p>
  return (
    <div className="command-palette-list" id={id} role="listbox" aria-label={t('结果')}>
      {entries.map((entry, index) => (
        <div key={entry.id} role="presentation">
          {entry.group !== entries[index - 1]?.group && (
            <p className="command-palette-group">{t(entry.group)}</p>
          )}
          <div
            ref={entry === active || entry.id === active?.id ? selected : undefined}
            id={`${id}-${entry.id}`}
            className="command-palette-option"
            role="option"
            aria-selected={entry.id === active?.id}
            onClick={() => choose(entry)}
          >
            <Icon name={entry.icon} />
            <span>{entry.label}</span>
            {entry.detail && <small>{entry.detail}</small>}
            {entry.hint && <kbd>{entry.hint}</kbd>}
          </div>
        </div>
      ))}
    </div>
  )
}
