import { useRef, useState, type ClipboardEvent, type DragEvent } from 'react'
import type { Attachment } from '@linepin/agent-team-kernel/protocol'
import { uploadFiles } from './attachment-upload'

/**
 * 输入框的附件：选择、粘贴和拖入走同一条路径。
 * 附件列表由调用方保存，新对话的附件因此能和草稿一起保留。
 */
export const useAttachments = (
  items: Attachment[],
  change: (update: (current: Attachment[]) => Attachment[]) => void,
  enabled = true,
) => {
  const [error, setError] = useState('')
  const [uploading, setUploading] = useState(false)
  const [dragging, setDragging] = useState(false)
  const active = useRef(false)
  const add = async (files: File[]) => {
    if (!enabled || !files.length || active.current) return
    active.current = true
    setUploading(true)
    const result = await uploadFiles(files, items.length)
    if (result.added.length) change((current) => [...current, ...result.added])
    setError(result.error)
    setUploading(false)
    active.current = false
  }
  return {
    items,
    error,
    uploading,
    dragging,
    enabled,
    add,
    remove: (id: string) => {
      setError('')
      change((current) => current.filter((item) => item.id !== id))
    },
    handlers: enabled ? inputHandlers(add, setDragging) : {},
  }
}

export type Attachments = ReturnType<typeof useAttachments>

const inputHandlers = (
  add: (files: File[]) => Promise<void>,
  setDragging: (dragging: boolean) => void,
) => ({
  onPaste: (event: ClipboardEvent) => {
    const files = [...event.clipboardData.files]
    // 从表格或网页复制时会同时带有文字和预览图，此时用户要的是文字。
    if (!files.length || event.clipboardData.getData('text/plain')) return
    event.preventDefault()
    void add(files)
  },
  onDragOver: (event: DragEvent) => {
    if (!event.dataTransfer.types.includes('Files')) return
    event.preventDefault()
    setDragging(true)
  },
  onDragLeave: (event: DragEvent) => {
    const next = event.relatedTarget
    if (!(next instanceof Node && event.currentTarget.contains(next))) setDragging(false)
  },
  onDrop: (event: DragEvent) => {
    setDragging(false)
    if (!event.dataTransfer.files.length) return
    event.preventDefault()
    void add([...event.dataTransfer.files])
  },
})
