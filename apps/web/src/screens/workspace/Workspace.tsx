import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useBlocker, useNavigate, useParams, useSearchParams } from 'react-router'
import { exportFileName, exportWorkspace } from '../../domain/fileFormat'
import { addDevice, type Workspace as WorkspaceData } from '../../domain/workspace'
import { usePanel } from '../../state/PanelProvider'
import { Button } from '../../ui/Button'
import { Card } from '../../ui/Card'
import { Dialog } from '../../ui/Dialog'
import { Led } from '../../ui/Led'
import { CatalogList } from '../CatalogList'
import { downloadText } from '../ProjectPage'
import { DeviceTab, deviceLed } from './DeviceTab'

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
  const update = usePanel((s) => s.update)
  const saveDraft = usePanel((s) => s.saveDraft)
  const discardDraft = usePanel((s) => s.discardDraft)
  const removeWork = usePanel((s) => s.remove)
  const [askName, setAskName] = useState(false)
  const [askDelete, setAskDelete] = useState(false)
  const saving = useRef(false)
  const [name, setName] = useState('')

  const blocker = useBlocker(({ currentLocation, nextLocation }) => !leaving.current && draftMode && dirty && currentLocation.pathname !== nextLocation.pathname)

  useEffect(() => {
    if (!(draftMode && dirty)) return
    const onUnload = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', onUnload)
    return () => window.removeEventListener('beforeunload', onUnload)
  }, [draftMode, dirty])

  if (!ws) return loaded && !draftMode ? <p className="mt-10 text-muted">{t('workspace.notFound')}</p> : null

  const tabParam = params.get('tab')
  const tab = tabParam && (tabParam === ADD || ws.devices.some((d) => d.id === tabParam)) ? tabParam : (ws.devices[0]?.id ?? ADD)
  const setTab = (next: string) => setParams((p) => { p.set('tab', next); return p }, { replace: true })
  const device = ws.devices.find((d) => d.id === tab)

  const add = (type: string) => {
    let created: string | null = null
    update(ws.id, (w) => {
      const r = addDevice(w, type)
      if (!r.ok) return w
      created = r.device.id
      return r.ws
    })
    if (created) setTab(created)
  }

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
    navigate('/')
  }

  const kicker = blank ? t('workspace.blankKicker') : draftMode ? t('workspace.workKicker') : t('workspace.projectKicker')

  return (
    <div className="flex h-full min-h-[calc(100vh-56px-40px)] flex-col gap-3">
      <div className="flex flex-wrap items-end gap-3">
        <div className="min-w-0">
          <div className="text-xs text-muted">{kicker}</div>
          <h1 className="truncate text-[22px] font-semibold leading-tight">{ws.name}</h1>
        </div>
        <div className="ml-auto flex items-center gap-3 text-sm">
          {draftMode ? (
            <>
              <Led state={dirty ? 'warn' : 'off'} label={dirty ? t('workspace.unsaved') : t('workspace.noChanges')} />
              {savedBefore && (
                <>
                  <Button onClick={() => downloadText(exportFileName(ws), exportWorkspace(ws))}>{t('project.export')}</Button>
                  <Button onClick={() => setAskDelete(true)}>{t('common.delete')}</Button>
                </>
              )}
              <Button variant="primary" onClick={save} disabled={!dirty && savedBefore}>{t('workspace.save')}</Button>
            </>
          ) : (
            <>
              <Led state="ok" label={t('workspace.autosave')} />
              <Link to={`/p/${ws.id}`} className="rounded-md border border-border-strong bg-card px-3 py-2 hover:bg-hover">{t('workspace.projectPage')}</Link>
            </>
          )}
        </div>
      </div>

      <div role="tablist" aria-label={t('workspace.tabs')} className="flex gap-1 overflow-x-auto border-b border-border">
        {ws.devices.map((d) => (
          <button key={d.id} type="button" role="tab" aria-selected={tab === d.id} onClick={() => setTab(d.id)}
            className={`-mb-px flex max-w-56 flex-none items-center rounded-t-md border px-3 py-2 text-[13px] ${tab === d.id ? 'border-border border-b-bg bg-bg font-semibold' : 'border-transparent text-ink-soft hover:bg-hover'}`}>
            <Led state={deviceLed(ws, d)} label={d.label} truncate />
          </button>
        ))}
        <button type="button" role="tab" aria-selected={tab === ADD} onClick={() => setTab(ADD)}
          className={`-mb-px flex-none rounded-t-md border px-3 py-2 text-[13px] ${tab === ADD ? 'border-border border-b-bg bg-bg font-semibold' : 'border-transparent text-muted hover:bg-hover'}`}>
          {t('workspace.addTab')}
        </button>
      </div>

      <div role="tabpanel" className="min-h-0 flex-1">
        {device ? (
          <DeviceTab key={device.id} ws={ws} device={device} />
        ) : (
          <Card title={t('workspace.addTitle')}>
            <CatalogList ws={ws} onAdd={add} columns={3} />
          </Card>
        )}
      </div>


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
