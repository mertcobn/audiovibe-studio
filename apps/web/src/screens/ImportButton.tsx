import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { addDevice, setDeviceState } from '../domain/workspace'
import { usePanel } from '../state/PanelProvider'
import { Led } from '../ui/Led'
import { MenuButton } from '../ui/Menu'

/** Kenar çubuğundaki düğmeler. Hepsi sade: parlak düğme sayfanın kendisinde (Yeni proje, Kaydet). */
export const SIDE_ACTION = 'block w-full rounded-md border border-border-strong bg-card px-3 py-2 text-left text-sm text-ink hover:bg-hover'

/** Dışa aktarılmış bir projeyi/çalışmayı dosyadan alır; her zaman yeni kopya olur. */
export function ImportButton() {
  const { t } = useTranslation()
  const importFile = usePanel((s) => s.importFile)
  const createProject = usePanel((s) => s.createProject)
  const update = usePanel((s) => s.update)
  const mixerInput = useRef<HTMLInputElement>(null)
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
      setError(t(r.error.key, r.error.params ?? {}))
      return
    }
    navigate(r.ws.kind === 'project' ? `/p/${r.ws.id}` : `/w/${r.ws.id}`)
  }

  /** Mikser dosyası (CL5'in kayıt dosyası ya da X32'nin .scn sahne dosyası): içinde o mikser olan yeni bir proje açılır. */
  async function onMixerFile(file: File | undefined) {
    if (!file) return
    setError(null)
    if (mixerInput.current) mixerInput.current.value = ''
    let text: string
    try {
      text = await file.text()
    } catch {
      setError(t('import.unreadable'))
      return
    }
    // X32 sahne dosyası (.scn) ya da CL5'in kayıt dosyası
    let type: 'cl5' | 'x32' = 'cl5'
    let state: unknown
    if (text.trimStart().startsWith('#')) {
      const x32 = await import('@audiovibe/x32')
      state = x32.readScn(text)
      type = 'x32'
    } else {
      const cl5 = await import('@audiovibe/cl5')
      const r = cl5.parseFile(text)
      state = r.ok ? r.state : null
    }
    if (!state) {
      setError(t('import.notMixer'))
      return
    }
    const ws = await createProject(file.name.replace(/(\.cl5)?\.(json|scn)$/i, '') || type.toUpperCase())
    let id = ''
    update(ws.id, (w) => {
      const a = addDevice(w, type)
      if (!a.ok) return w
      id = a.device.id
      return setDeviceState(a.ws, id, state)
    })
    // Ses kaynağı seçilmeden açılmaz: kurulumda kaynağı (ya da Sessiz) seçer.
    navigate(id ? `/p/${ws.id}/equipment` : `/p/${ws.id}`)
  }

  return (
    <div>
      <MenuButton label={t('files.import')}
        className={SIDE_ACTION}
        items={[
          { label: t('files.importProject'), onSelect: () => input.current?.click() },
          { label: t('files.importMixer'), onSelect: () => mixerInput.current?.click() },
        ]} />
      <input ref={input} type="file" aria-label={t('files.importProject')} accept=".json,application/json" className="sr-only" tabIndex={-1}
        onChange={(e) => void onFile(e.target.files?.[0])} />
      <input ref={mixerInput} type="file" aria-label={t('files.importMixer')} accept=".json,.scn,application/json,text/plain" className="sr-only" tabIndex={-1}
        onChange={(e) => void onMixerFile(e.target.files?.[0])} />
      {error && (
        <div role="alert" className="mx-1 mt-1 text-xs">
          <Led state="error" label={error} />
        </div>
      )}
    </div>
  )
}
