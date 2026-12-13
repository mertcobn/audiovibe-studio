import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, Navigate, useBlocker, useNavigate, useParams, useSearchParams } from 'react-router'
import { isReady, type Workspace as WorkspaceData } from '../../domain/workspace'
import { findDeviceType } from '../../domain/catalog'
import { isStageType } from '../../domain/stage'
import { usePanel } from '../../state/PanelProvider'
import { Button } from '../../ui/Button'
import { Dialog } from '../../ui/Dialog'
import { FullscreenHost } from '../../ui/fullscreen'
import { Led } from '../../ui/Led'
import { ExportMenu } from '../ExportMenu'
import { SetupSteps } from '../SetupSteps'
import { AudioHost } from './AudioHost'
import { DeviceErrorBoundary } from './DeviceErrorBoundary'
import { DeviceTab } from './DeviceTab'
import { PlayerBar } from './PlayerBar'
import { FullscreenTabKeys, STAGE_TAB, TabStrip } from './TabStrip'

const StageTab = lazy(() => import('./stage/StageTab'))

const ADD = 'add'

/** Hangi çalışma alanı gösterilecek: proje (otomatik kayıt) ya da taslak (boş sayfa / kendi çalışmam). */
function useCurrent(blank: boolean): { ws: WorkspaceData | null; draftMode: boolean; savedBefore: boolean; leaving: React.MutableRefObject<boolean> } {
  const { id } = useParams()
  const stored = usePanel((s) => (id ? s.workspaces.find((w) => w.id === id) : undefined))
  const draft = usePanel((s) => s.draft)
  const isSaved = usePanel((s) => (draft ? s.workspaces.some((w) => w.id === draft.id) : false))
  const openBlank = usePanel((s) => s.openBlank)
  const editWork = usePanel((s) => s.editWork)
  const leaving = useRef(false)
  const draftMode = blank || stored?.kind === 'work'

  // "Kaydetmeden çık" ile başka bir çalışmaya geçildiyse aynı ekran yeniden kullanılır: hedef değişince bayrağı indir.
  useEffect(() => { leaving.current = false }, [id, blank])

  useEffect(() => {
    if (leaving.current) return
    if (blank && (!draft || isSaved)) openBlank()
    else if (!blank && stored?.kind === 'work' && draft?.id !== stored.id) editWork(stored.id)
  }, [blank, draft, isSaved, stored, openBlank, editWork])

  if (!draftMode) return { ws: stored ?? null, draftMode, savedBefore: true, leaving }
  const ws = draft && (blank ? !isSaved : draft.id === id) ? draft : null
  return { ws, draftMode, savedBefore: isSaved, leaving }
}

export function WorkspaceScreen({ blank = false }: { blank?: boolean }) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const { ws, draftMode, savedBefore, leaving } = useCurrent(blank)
  const loaded = usePanel((s) => s.loaded)
  const dirty = usePanel((s) => s.draftDirty)
  const saveDraft = usePanel((s) => s.saveDraft)
  const storageOk = usePanel((s) => s.storageOk)
  const pending = usePanel((s) => s.pending)
  const discardDraft = usePanel((s) => s.discardDraft)
  const removeWork = usePanel((s) => s.remove)
  const update = usePanel((s) => s.update)
  const flush = usePanel((s) => s.flush)
  const [resets, setResets] = useState(0)
  /** Bozuk kaydı olan cihaz fabrika ayarına döner: kaydı silinir, proje yeniden açılır (canlı cihaz da sıfırlansın). */
  const resetDevice = async (deviceId: string) => {
    if (!ws) return
    update(ws.id, (w) => {
      const { [deviceId]: _gone, ...rest } = w.deviceState ?? {}
      return { ...w, deviceState: rest }
    })
    if (!draftMode) {
      await flush()
      window.location.reload()
    } else setResets((n) => n + 1)
  }
  const [askName, setAskName] = useState(false)
  const [askDelete, setAskDelete] = useState(false)
  const saving = useRef(false)
  /** Sekme alanı: tam ekran bunun tamamına uygulanır, sekme değişince sürer. */
  const panel = useRef<HTMLDivElement>(null)
  const [name, setName] = useState('')

  const blocker = useBlocker(({ currentLocation, nextLocation }) => !leaving.current && draftMode && dirty && currentLocation.pathname !== nextLocation.pathname)

  useEffect(() => {
    if (!(draftMode && dirty)) return
    const onUnload = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', onUnload)
    return () => window.removeEventListener('beforeunload', onUnload)
  }, [draftMode, dirty])

  if (!ws) return loaded && !draftMode ? <p className="mt-10 text-muted">{t('workspace.notFound')}</p> : null
  // Mikser ve ses kaynağı seçilmeden açılmaz (Mert, 9 Aralık 2026): proje kuruluma, taslak kurulum adımlarına.
  const ready = isReady(ws)
  if (!ready && !draftMode) return <Navigate to={`/p/${ws.id}/equipment`} replace />

  const tabParam = params.get('tab')
  // sahnedeki cihazların sekmesi yok: onlara gelen adres Sahne'yi açar
  const tabbed = ws.devices.filter((d) => !isStageType(d.type))
  const tab = tabParam && (tabParam === ADD || tabParam === STAGE_TAB || tabbed.some((d) => d.id === tabParam))
    ? tabParam
    : tabParam && ws.devices.some((d) => d.id === tabParam) ? STAGE_TAB : (tabbed[0]?.id ?? STAGE_TAB)
  const setTab = (next: string) => setParams((p) => { p.set('tab', next); return p }, { replace: true })
  const device = tabbed.find((d) => d.id === tab)

  const save = async () => {
    if (savedBefore) {
      await saveDraft()
      return
    }
    setName('')
    setAskName(true)
  }
  const confirmSave = async () => {
    if (saving.current) return
    saving.current = true
    const saved = await saveDraft(name).finally(() => { saving.current = false })
    setAskName(false)
    navigate(`/w/${saved.id}${device ? `?tab=${device.id}` : ''}`, { replace: true })
  }

  const deleteWork = async () => {
    leaving.current = true
    discardDraft()
    await removeWork(ws.id)
    navigate('/panel')
  }

  const kicker = blank ? t('workspace.blankKicker') : draftMode ? t('workspace.workKicker') : t('workspace.projectKicker')

  return (
    <div className="flex h-full min-h-[calc(100dvh-56px-40px)] flex-col gap-3">
      <div className="flex flex-wrap items-end gap-3">
        <div className="min-w-0">
          <div className="text-xs text-muted">{kicker}</div>
          <h1 dir="auto" className="truncate text-[22px] font-semibold leading-tight">{ws.name}</h1>
        </div>
        <div className="ml-auto flex items-center gap-3 text-sm">
          {draftMode ? (
            <>
              <Led state={dirty ? 'warn' : 'off'} label={dirty ? t('workspace.unsaved') : t('workspace.noChanges')} />
              {savedBefore && (
                <>
                  <ExportMenu ws={ws} />
                  <Button onClick={() => setAskDelete(true)}>{t('common.delete')}</Button>
                </>
              )}
              <Button variant="primary" onClick={save} disabled={!dirty && savedBefore}>{t('workspace.save')}</Button>
            </>
          ) : (
            <>
              {!storageOk ? <Led state="warn" label={t('workspace.notSaving')} /> : pending ? <Led state="off" label={t('workspace.saving')} /> : <Led state="ok" label={t('workspace.saved')} />}
              <Link to={`/p/${ws.id}`} className="rounded-md border border-border-strong bg-card px-3 py-2 hover:bg-hover">{t('workspace.projectPage')}</Link>
            </>
          )}
        </div>
      </div>

      {ready ? (
        <>
          {(ws.sources.includes('builtin') || ws.sources.includes('upload') || ws.sources.includes('daw')) && <PlayerBar ws={ws} onMixer={(id) => { if (device && findDeviceType(device.type)?.category === 'mixer') setTab(id) }} />}

          <TabStrip ws={ws} tab={tab} onSelect={setTab} />

          <div ref={panel} role="tabpanel" className="min-h-0 flex-1 [&:fullscreen]:bg-bg [&:fullscreen]:p-3">
            <FullscreenHost value={panel}>
              {device ? (
                <DeviceErrorBoundary key={`${device.id}-${resets}`} onReset={() => void resetDevice(device.id)}>
                  <DeviceTab ws={ws} device={device} />
                </DeviceErrorBoundary>
              )
                : tab === STAGE_TAB ? <Suspense fallback={null}><StageTab ws={ws} /></Suspense>
                : <div className="max-w-3xl"><SetupSteps ws={ws} /></div>}
            </FullscreenHost>
          </div>
          <FullscreenTabKeys host={panel} order={[STAGE_TAB, ...tabbed.map((d) => d.id)]} tab={tab} onSelect={setTab} />

          <AudioHost key={ws.id} ws={ws} tab={tab} />
        </>
      ) : (
        <div className="max-w-3xl"><SetupSteps ws={ws} /></div>
      )}

      {askName && (
        <Dialog title={t('workspace.saveTitle')} onClose={() => setAskName(false)}
          actions={<><Button onClick={() => setAskName(false)}>{t('common.cancel')}</Button><Button variant="primary" onClick={confirmSave}>{t('workspace.save')}</Button></>}>
          <label htmlFor="save-name" className="mb-1 block font-medium text-ink">{t('workspace.saveName')}</label>
          <input id="save-name" autoFocus value={name} maxLength={120} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && void confirmSave()} className="w-full rounded-md border border-border-strong bg-card px-3 py-2 text-sm text-ink outline-none focus:border-ink" />
        </Dialog>
      )}

      {askDelete && (
        <Dialog title={t('workspace.deleteTitle')} onClose={() => setAskDelete(false)}
          actions={<><Button onClick={() => setAskDelete(false)}>{t('common.cancel')}</Button><Button variant="primary" onClick={deleteWork}>{t('common.delete')}</Button></>}>
          {t('project.deleteBody', { name: ws.name })}
        </Dialog>
      )}

      {blocker.state === 'blocked' && (
        <Dialog title={t('workspace.leaveTitle')} onClose={() => blocker.reset()}
          actions={<>
            <Button onClick={() => blocker.reset()}>{t('common.cancel')}</Button>
            <Button variant="primary" onClick={() => { leaving.current = true; blocker.proceed(); discardDraft() }}>{t('workspace.leave')}</Button>
          </>} />
      )}
    </div>
  )
}
