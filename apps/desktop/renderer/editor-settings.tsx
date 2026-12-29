import { useEffect, useState } from 'react'
import {
  editorListSchema,
  editorSchema,
  type EditorId,
} from '../../../packages/system-bridge/editor-contract'
import { workflow } from './desktop-api'
import { readEditor, saveEditor } from './editor-preference'
import { useI18n } from './preferences'

/** 只列出本机已安装的编辑器；不足两个时没有可选的内容。 */
export const EditorSettings = () => {
  const { t } = useI18n()
  const [editors, setEditors] = useState<{ id: EditorId; name: string }[]>([])
  const [value, setValue] = useState(readEditor)
  useEffect(() => {
    void workflow()
      .editors()
      .then((raw) => setEditors(editorListSchema.parse(raw)))
      .catch(() => setEditors([]))
  }, [])
  if (editors.length < 2) return null
  return (
    <div className="appearance-settings">
      <label>
        {t('打开改动文件时使用')}
        <select
          value={value ?? editors[0]?.id}
          onChange={(event) => {
            const next = editorSchema.safeParse(event.target.value).data
            setValue(next)
            saveEditor(next)
          }}
        >
          {editors.map((editor) => (
            <option key={editor.id} value={editor.id}>
              {editor.name}
            </option>
          ))}
        </select>
      </label>
    </div>
  )
}
