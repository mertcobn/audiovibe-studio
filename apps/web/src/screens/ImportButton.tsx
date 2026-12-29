import { useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { addDevice, setDeviceState } from '../domain/workspace'
import { usePanel } from '../state/PanelProvider'
import { useNotice } from '../ui/notice'
import { MenuButton } from '../ui/Menu'
import { isMixerText, readMixerBytes } from './mixerFiles'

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
  // hata sayfanın üstünde çıkar (Shell): telefonda kenar çubuğu kapalıyken de görünür
  const setError = useNotice()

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
    if (input.current) input.current.value = ''
    // bir mikser dosyası buraya verildiyse mikser dosyası gibi açılır
    if (isMixerText(text)) return importMixer(text, file.name)
    const r = await importFile(text)
    if (!r.ok) {
      setError(t(r.error.key, r.error.params ?? {}))
      return
    }
    navigate(r.ws.kind === 'project' ? `/p/${r.ws.id}` : `/w/${r.ws.id}`)
  }

  /**
   * Mikser dosyası (bütün mikserlerin JSON dosyası, CL5'in .CLF'si, X32'nin .scn sahne dosyası): içinde o mikser
   * olan yeni bir proje açılır.
   */
  async function onMixerFile(file: File | undefined) {
    if (!file) return
    setError(null)
    if (mixerInput.current) mixerInput.current.value = ''
    let bytes: Uint8Array
    try {
      bytes = typeof file.arrayBuffer === 'function' ? new Uint8Array(await file.arrayBuffer()) : new TextEncoder().encode(await file.text())
    } catch {
      setError(t('import.unreadable'))
      return
    }
    await importMixer(bytes, file.name)
  }

  async function importMixer(data: string | Uint8Array, fileName: string) {
    const r = await readMixerBytes(typeof data === 'string' ? new TextEncoder().encode(data) : data)
    if (!r) {
      setError(t('import.notMixer'))
      return
    }
    const { type, state } = r
    const ws = await createProject(fileName.replace(/(\.cl5)?\.(json|scn|clf)$/i, '') || type.toUpperCase())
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
      <input ref={mixerInput} type="file" aria-label={t('files.importMixer')} accept=".json,.scn,.clf,.CLF,application/json,text/plain" className="sr-only" tabIndex={-1}
        onChange={(e) => void onMixerFile(e.target.files?.[0])} />
    </div>
  )
}
