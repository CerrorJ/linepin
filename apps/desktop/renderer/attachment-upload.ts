import {
  attachmentByteLimit,
  attachmentCountLimit,
  attachmentSchema,
  type Attachment,
} from '@linepin/agent-team-kernel/protocol'
import { workflow } from './desktop-api'

export interface UploadResult {
  added: Attachment[]
  /** 错误代码或提示；已经保存的附件不受影响。 */
  error: string
}

/** 逐个保存到内核数据目录；单个文件失败时说明原因，其余继续。 */
export const uploadFiles = async (files: File[], existing: number): Promise<UploadResult> => {
  const room = Math.max(0, attachmentCountLimit - existing)
  const result: UploadResult = {
    added: [],
    error: files.length > room ? '一次最多带 10 个附件' : '',
  }
  for (const file of files.slice(0, room)) {
    if (!file.size || file.size > attachmentByteLimit) {
      result.error = 'ATTACHMENT_SIZE_LIMIT'
      continue
    }
    try {
      const saved = await workflow().addAttachment({
        name: file.name || 'image.png',
        data: await base64(file),
      })
      result.added.push(attachmentSchema.parse(saved))
    } catch (reason) {
      result.error = reason instanceof Error ? reason.message : '附件没有保存，请重试'
    }
  }
  return result
}

/** FileReader 直接给出 Base64，不必把几兆字节逐个转成字符。 */
const base64 = (file: File): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : ''
      resolve(text.slice(text.indexOf(',') + 1))
    }
    reader.onerror = () => reject(new Error('附件没有保存，请重试'))
    reader.readAsDataURL(file)
  })
