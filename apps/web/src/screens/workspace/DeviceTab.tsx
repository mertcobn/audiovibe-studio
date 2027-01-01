import { useCallback, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useSearchParams } from 'react-router'
import { DANTE_MIXERS, deviceType } from '../../domain/catalog'
import { deviceModel, DM7 } from '../../domain/deviceModels'
import { deviceOn } from '../../domain/listen'
import { setupStatus } from '../../domain/status'
import { networkRacks, networkRios } from '../../domain/units'
import { controlOf, controlOwner, isRequiredSplitter, removeDevice, renameDevice, type Device, type Workspace } from '../../domain/workspace'
import { usePanel } from '../../state/PanelProvider'
import { Button } from '../../ui/Button'
import { Dialog } from '../../ui/Dialog'
import { FitFrame } from '../../ui/FitFrame'
import { useFullscreen } from '../../ui/fullscreen'
import { Led } from '../../ui/Led'
import { INLINE_FIELD } from '../../ui/field'
import { lazyView } from '../../ui/lazyView'
import { JackBoard, JackDetail } from './JackBoard'
import { ListenControls } from './ListenControls'

function DeviceHeader({ ws, device, children }: { ws: Workspace; device: Device; children?: React.ReactNode }) {
  const { t } = useTranslation()
  const update = usePanel((s) => s.update)
  const [label, setLabel] = useState(device.label)
  const [removing, setRemoving] = useState(false)
  const [, setParams] = useSearchParams()
  const cables = ws.cables.filter((c) => c.from.startsWith(`${device.id}:`) || c.to.startsWith(`${device.id}:`)).length
  const required = isRequiredSplitter(ws, device.id)
  useEffect(() => setLabel(device.label), [device.label])
  const commit = () => {
    if (label.trim() && label.trim() !== device.label) update(ws.id, (w) => renameDevice(w, device.id, label))
    else setLabel(device.label)
  }
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
      <input aria-label={t('workspace.deviceName')} value={label} maxLength={40} onChange={(e) => setLabel(e.target.value)} onBlur={commit}
        onKeyDown={(e) => e.key === 'Enter' && (e.currentTarget as HTMLInputElement).blur()}
        size={label.length + 1}
        className={`-ml-1 min-w-16 max-w-full [field-sizing:content] text-lg font-semibold ${INLINE_FIELD}`} />
      <span className="text-sm text-muted">{deviceType(device.type).name}</span>
      <Button size="compact" className="-my-1 hover:border-danger hover:text-danger" aria-label={t('equipment.remove', { name: device.label })} disabled={required} onClick={() => setRemoving(true)}>
        <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5" /></svg>
        {t('common.remove')}
      </Button>
      {required && <span className="text-xs text-muted">{t('equipment.required')}</span>}
      <div className="ml-auto flex items-center gap-3">
        {children}
      </div>
      {removing && (
        <Dialog title={t('equipment.removeTitle', { name: device.label })} onClose={() => setRemoving(false)}
          actions={<>
            <Button onClick={() => setRemoving(false)}>{t('common.cancel')}</Button>
            <Button variant="danger" onClick={() => { setRemoving(false); update(ws.id, (w) => removeDevice(w, device.id)); setParams((p) => { p.delete('tab'); return p }, { replace: true }) }}>{t('common.remove')}</Button>
          </>}>
          {cables > 0 && t('equipment.removeCables', { count: cables })}
        </Dialog>
      )}
    </div>
  )
}

const Cl5Tab = lazyView(() => import('./Cl5Tab'))
const RioTab = lazyView(() => import('./RioTab'))
const RearTab = lazyView(() => import('./RearTab'))
const Cl5RearTab = lazyView(() => import('./Cl5RearTab'))
const X32Tab = lazyView(() => import('./X32Tab'))
const Dm7Tab = lazyView(() => import('./Dm7Tab'))
const Dm7CtlTab = lazyView(() => import('./Dm7CtlTab'))
const Pm7Tab = lazyView(() => import('./Pm7Tab'))

/** Sekmelerin ön/arka seçimi, oturum boyunca proje ve cihaz başına (cihaz kimlikleri projeler arasında tekrar eder). */
const sides = new Map<string, 'front' | 'rear'>()

/** Ön/arka çevirme düğmesi (Mert, Plan 4: tasarımı olan her cihazda sağ altta). */
function FlipButton({ rear, onFlip }: { rear: boolean; onFlip: () => void }) {
  const { t } = useTranslation()
  const label = rear ? t('fit.showFront') : t('fit.showRear')
  return (
    <button type="button" onClick={onFlip} aria-label={label} title={label}
      className="flex h-9 items-center gap-1.5 rounded-md bg-overlay px-2.5 text-sm text-overlay-ink shadow-lg ring-1 ring-[var(--overlay-ring)] hover:bg-overlay-hover">
      <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M4 12a8 8 0 0 1 14-5.3M20 4v4h-4M20 12a8 8 0 0 1-14 5.3M4 20v-4h4" />
      </svg>
      {label}
    </button>
  )
}

/** Kendi görünümünde jak seçilince tuvalin sağ üstünde açılan kablo menüsü (JackBoard'daki gibi). */
function JackMenu({ ws, device, jackId, onClose }: { ws: Workspace; device: Device; jackId: string; onClose: () => void }) {
  const { t } = useTranslation()
  const update = usePanel((s) => s.update)
  const jack = deviceType(device.type).jacks.find((j) => j.id === jackId)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  if (!jack) return null
  return (
    <aside aria-label={t('workspace.jackMenu')} className="absolute right-3 top-3 max-h-[calc(100%-4.75rem)] w-80 overflow-y-auto rounded-lg border border-border bg-card p-4 pr-10 text-ink shadow-lg">
      <button type="button" aria-label={t('common.close')} title={t('common.close')} onClick={onClose}
        className="absolute right-2 top-2 grid size-7 place-items-center rounded text-muted hover:bg-hover hover:text-ink">✕</button>
      <JackDetail ws={ws} device={device} jack={jack} onChange={(fn) => update(ws.id, fn)} />
    </aside>
  )
}

/** Kendi görünümü olan cihaz (CL5, Rio…): tuvali sekmeye sığdırır, sağ altta tam ekran ve (arkası çizilmişse) ön/arka çevirme. Görünüm cihaz projesinden gelir. */
function DeviceViewTab({ ws, device, view }: { ws: Workspace; device: Device; view: { width: number; height: number } }) {
  const [jack, setJack] = useState<string | null>(null)
  const close = useCallback(() => setJack(null), [])
  const rearView = deviceType(device.type).rear
  // Read from the map on every render: the same tab component can show another project's device.
  const sideKey = `${ws.id}/${device.id}`
  const [, redraw] = useState(0)
  const rear = !!rearView && sides.get(sideKey) === 'rear'
  const flip = () => {
    sides.set(sideKey, rear ? 'front' : 'rear')
    redraw((n) => n + 1)
    setJack(null)
  }
  // DM7 Control, Side Car seçiliyken DM7'nin sağına takılı çizilir (açılışta öyle); Remote'ta yalnız kendi sekmesinde
  const sidecar = !rear && !!controlOf(ws, device.id) && (ws.deviceState?.[device.id] as { ctl?: { mode?: string } } | undefined)?.ctl?.mode !== 'Remote'
  const size = rear ? rearView : sidecar ? { ...view, width: DM7.sidecar } : view
  const enabled = (id: string) => deviceType(device.type).jacks.some((j) => j.id === id && j.enabled)
  const pick = (id: string) => setJack((cur) => (cur === id || !enabled(id) ? null : id))
  const { full } = useFullscreen()
  return (
    <div className="flex h-full min-h-0 flex-col gap-3">
      {!full && <DeviceHeader ws={ws} device={device} />}
      <div className="min-h-[320px] flex-1">
        <FitFrame width={size.width} height={size.height}
          overlay={jack && <JackMenu ws={ws} device={device} jackId={jack} onClose={close} />}
          controls={rearView && <FlipButton rear={rear} onFlip={flip} />}>
          {device.type === 'dm7' ? (
            <Dm7Tab ws={ws} device={device} rear={rear} sidecar={sidecar} selected={jack} onJack={pick} />
          ) : device.type === 'dm7ctl' ? (
            <Dm7CtlTab ws={ws} device={device} rear={rear} />
          ) : device.type === 'pm7' ? (
            <Pm7Tab ws={ws} device={device} rear={rear} selected={jack} onJack={pick} />
          ) : device.type === 'x32' ? (
            <X32Tab ws={ws} device={device} rear={rear} selected={jack} onJack={pick} />
          ) : rear ? (
            device.type === 'cl5' ? <Cl5RearTab ws={ws} device={device} selected={jack} onJack={pick} /> : deviceModel(device.type) ? <RioTab ws={ws} device={device} selected={jack} onJack={pick} rear /> : <RearTab device={device} />
          ) : device.type === 'cl5' ? (
            <Cl5Tab wsId={ws.id} deviceId={device.id} />
          ) : deviceModel(device.type) ? (
            <RioTab ws={ws} device={device} selected={jack} onJack={pick} />
          ) : (
            <div data-testid="device-view" className="grid h-full w-full place-items-center border-[6px] border-[#2a2d33] bg-[#15171b] text-[110px] font-semibold tracking-tight text-[#5d636d]">
              {deviceType(device.type).name}
            </div>
          )}
        </FitFrame>
      </div>
    </div>
  )
}

function ListenerStatus({ ws, device }: { ws: Workspace; device: Device }) {
  const { t } = useTranslation()
  const line = setupStatus(ws).lines.find((l) => l.deviceId === device.id)
  return line ? <span className="text-sm"><Led state={line.led} label={t(line.msg.key, line.msg.params ?? {})} /></span> : null
}

/** Cihaz türüne göre sekme içeriği. */
export function DeviceTab({ ws, device }: { ws: Workspace; device: Device }) {
  const t = deviceType(device.type)
  if (t.view) return <DeviceViewTab ws={ws} device={device} view={t.view} />
  const listener = t.category === 'iem' || t.category === 'speaker'
  return (
    <div className="flex flex-col gap-4">
      <DeviceHeader ws={ws} device={device}>{listener && <><ListenerStatus ws={ws} device={device} /><ListenControls ws={ws} device={device} /></>}</DeviceHeader>
      <JackBoard key={device.id} ws={ws} device={device} />
    </div>
  )
}

/** Sekmedeki LED: kurulum durumu satırı varsa o, yoksa kablosu varsa yeşil, yoksa sönük. */
export function deviceLed(ws: Workspace, device: Device) {
  // kapalı cihazın LED'i söner
  if (!deviceOn(ws, device.id)) return 'off'
  const line = setupStatus(ws).lines.find((l) => l.deviceId === device.id)
  if (line) return line.led
  // CL5 ile Rio arasında kablo yok, Dante var: ağda açık bir Rio varsa bağlıdır
  if (DANTE_MIXERS.has(device.type) && (networkRios(ws, (id) => deviceOn(ws, id)).length > 0 || (device.type === 'pm7' && networkRacks(ws, (id) => deviceOn(ws, id)).length > 0))) return 'ok'
  if (controlOwner(ws, device.id)) return 'ok'
  return ws.cables.some((c) => c.from.startsWith(`${device.id}:`) || c.to.startsWith(`${device.id}:`)) ? 'ok' : 'off'
}
