import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { usePanel } from '../state/PanelProvider'
import { Led } from '../ui/Led'

/** Dışa aktarılmış bir projeyi/çalışmayı dosyadan alır; her zaman yeni kopya olur. */
export function ImportButton() {
  const { t } = useTranslation()
  const importFile = usePanel((s) => s.importFile)
  const navigate = useNavigate()
  const input = useRef<HTMLInputElement>(null)
  const [error, setError] = useState<string | null>(null)

  async function onFile(file: File | undefined) {
    if (!file) return
    setError(null)
    let text: string
    try {
      text = await file.text()
    } catch {
      setError(t('import.unreadable'))
      return
    }
    const r = await importFile(text)
    if (input.current) input.current.value = ''
    if (!r.ok) {
      setError(r.error)
      return
    }
    navigate(r.ws.kind === 'project' ? `/p/${r.ws.id}` : `/w/${r.ws.id}`)
  }

  return (
    <div>
      <label className="block cursor-pointer rounded-md px-3 py-1.5 text-sm text-ink-soft hover:bg-hover">
        {t('import.button')}
        <input ref={input} type="file" accept=".json,application/json" className="sr-only" onChange={(e) => void onFile(e.target.files?.[0])} />
      </label>
      {error && (
        <div role="alert" className="mx-1 mt-1 text-xs">
          <Led state="error" label={error} />
        </div>
      )}
    </div>
  )
}
