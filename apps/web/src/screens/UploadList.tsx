import { formatTime } from '@audiovibe/engine'
import { useEffect, useRef, useState, type DragEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { deleteTracks, hasTracks, saveTrack } from '../data/audioStore'
import { decodeUpload } from '../data/decodeUpload'
import { fitUpload, MAX_CHANNEL_SECONDS, MAX_TOTAL_SECONDS, MAX_UPLOAD_CHANNELS, newUploadId, type UploadChannel } from '../domain/uploads'
import { addUploads, removeUpload, type Workspace } from '../domain/workspace'
import { usePanel, usePanelStore } from '../state/PanelProvider'
import { Button } from '../ui/Button'

/** Is this channel used by another project of this browser (a copy of the project shares its sounds). */
function usedElsewhere(all: Workspace[], wsId: string, id: string): boolean {
  return all.some((w) => w.id !== wsId && w.uploads?.some((c) => c.id === id))
}

/**
 * "Yüklediğim sesler" (Mert, 9 Aralık 2026): sound files are added here, one channel per mono file,
 * L and R for stereo. The sounds stay in this browser; a channel missing here (a project opened in
 * another browser) is shown dimmed and plays silence.
 */
export function UploadList({ ws }: { ws: Workspace }) {
  const { t } = useTranslation()
  const update = usePanel((s) => s.update)
  const store = usePanelStore()
  const why = (e: string) => t(`upload.error.${e}`, { channels: MAX_UPLOAD_CHANNELS, minutes: MAX_CHANNEL_SECONDS / 60 })
  const input = useRef<HTMLInputElement>(null)
  const list = ws.uploads ?? []
  const [busy, setBusy] = useState<{ done: number; total: number } | null>(null)
  const [errors, setErrors] = useState<string[]>([])
  const [here, setHere] = useState<Set<string> | null>(null)
  const ids = list.map((c) => c.id).join(',')

  useEffect(() => {
    let alive = true
    if (typeof indexedDB === 'undefined') return
    hasTracks(ids ? ids.split(',') : []).then((s) => alive && setHere(s), () => {})
    return () => { alive = false }
  }, [ids])

  const current = (): UploadChannel[] => {
    const s = store.getState()
    const w = s.draft?.id === ws.id ? s.draft : s.workspaces.find((x) => x.id === ws.id)
    return w?.uploads ?? []
  }

  const addFiles = async (files: File[]) => {
    if (!files.length || busy) return
    setErrors([])
    const errs: string[] = []
    for (const [i, file] of files.entries()) {
      setBusy({ done: i, total: files.length })
      const r = await decodeUpload(file)
      if (!r.ok) {
        errs.push(`${file.name}: ${why(r.error)}`)
        continue
      }
      const channels = r.channels.map((c) => ({ id: newUploadId(), name: c.name, seconds: c.seconds, sounding: c.sounding, peak: c.peak }))
      const err = fitUpload(current(), channels)
      if (err) {
        errs.push(`${file.name}: ${why(err)}`)
        continue
      }
      try {
        for (const [k, c] of channels.entries()) await saveTrack(c.id, r.channels[k].track)
      } catch {
        void deleteTracks(channels.map((c) => c.id)).catch(() => {})
        errs.push(`${file.name}: ${t('upload.error.store')}`)
        continue
      }
      update(ws.id, (w) => addUploads(w, channels))
    }
    setBusy(null)
    setErrors(errs)
  }

  const remove = (id: string) => {
    update(ws.id, (w) => removeUpload(w, id))
    const s = store.getState()
    if (!usedElsewhere([...s.workspaces, ...(s.draft ? [s.draft] : [])], ws.id, id)) void deleteTracks([id]).catch(() => {})
  }

  const onDrop = (e: DragEvent) => {
    e.preventDefault()
    void addFiles([...e.dataTransfer.files])
  }
  const total = list.reduce((s, c) => s + c.sounding, 0)

  return (
    <div aria-label={t('source.upload')} role="group" className="mt-3 flex flex-col gap-2 rounded-md border border-dashed border-border-strong p-3"
      onDragOver={(e) => e.preventDefault()} onDrop={onDrop}>
      <div className="flex flex-wrap items-center gap-3">
        <Button disabled={!!busy} onClick={() => input.current?.click()}>{t('upload.add')}</Button>
        <input ref={input} type="file" accept="audio/*" multiple hidden aria-label={t('upload.add')}
          onChange={(e) => { const f = [...(e.currentTarget.files ?? [])]; e.currentTarget.value = ''; void addFiles(f) }} />
        {/* sesler hesaba değil bu tarayıcıya kaydedilir: başka bilgisayarda açılan projede "bu tarayıcıda yok" görünür */}
        <span className="inline-flex items-center gap-1 rounded bg-chip px-2 py-1 text-xs text-ink-soft">
          <svg aria-hidden viewBox="0 0 20 20" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="14" height="9" rx="1" /><path d="M1.5 16h17" /></svg>
          {t('upload.local')}
        </span>
        {busy && <span className="text-xs text-muted">{t('upload.busy', { done: busy.done + 1, total: busy.total })}</span>}
        <span className="ml-auto text-xs tabular-nums text-muted">{t('upload.total', { used: Math.ceil(total / 60), max: MAX_TOTAL_SECONDS / 60, count: list.length })}</span>
      </div>
      {errors.length > 0 && (
        <ul role="alert" className="text-xs text-danger">
          {errors.map((e) => <li key={e}>{e}</li>)}
        </ul>
      )}
      {list.length > 0 && (
        <ol className="flex max-h-72 flex-col gap-0.5 overflow-y-auto">
          {list.map((c, i) => {
            const missing = here !== null && !here.has(c.id)
            return (
              <li key={c.id} className={`flex items-center gap-2 text-sm ${missing ? 'opacity-45' : ''}`}>
                <span className="w-8 flex-none text-right tabular-nums text-muted">{i + 1}</span>
                <span className="min-w-0 flex-1 truncate">{c.name}</span>
                {missing && <span className="text-xs text-muted">{t('upload.missing')}</span>}
                <span className="text-xs tabular-nums text-muted">{formatTime(c.seconds)}</span>
                <button type="button" aria-label={t('upload.remove', { name: c.name })} onClick={() => remove(c.id)}
                  className="grid size-7 place-items-center rounded text-muted hover:bg-hover hover:text-ink">×</button>
              </li>
            )
          })}
        </ol>
      )}
    </div>
  )
}
