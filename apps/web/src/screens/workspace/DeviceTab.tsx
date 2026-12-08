import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { deviceType } from '../../domain/catalog'
import { setupStatus } from '../../domain/status'
import { renameDevice, type Device, type Workspace } from '../../domain/workspace'
import { usePanel } from '../../state/PanelProvider'
import { FitFrame } from '../../ui/FitFrame'
import { Led } from '../../ui/Led'
import { JackBoard } from './JackBoard'

export const CL5_CANVAS = { width: 2546, height: 1300 }

function DeviceHeader({ ws, device, children }: { ws: Workspace; device: Device; children?: React.ReactNode }) {
  const { t } = useTranslation()
  const update = usePanel((s) => s.update)
  const [label, setLabel] = useState(device.label)
  useEffect(() => setLabel(device.label), [device.label])
  const commit = () => {
    if (label.trim() && label.trim() !== device.label) update(ws.id, (w) => renameDevice(w, device.id, label))
    else setLabel(device.label)
  }
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
      <input aria-label={t('workspace.deviceName')} value={label} maxLength={40} onChange={(e) => setLabel(e.target.value)} onBlur={commit}
        onKeyDown={(e) => e.key === 'Enter' && (e.currentTarget as HTMLInputElement).blur()}
        className="-ml-1 w-72 rounded bg-transparent px-1 text-lg font-semibold outline-none hover:bg-hover focus:bg-card focus:ring-1 focus:ring-border" />
      <span className="text-sm text-muted">{deviceType(device.type).name}</span>
      <div className="ml-auto flex items-center gap-3">{children}</div>
    </div>
  )
}

function MixerTab({ ws, device }: { ws: Workspace; device: Device }) {
  const { t } = useTranslation()
  return (
    <div className="flex h-full min-h-0 flex-col gap-3">
      <DeviceHeader ws={ws} device={device}>
        <span className="text-xs text-muted">{t('workspace.rearPanel')}:</span>
        <span className="flex items-center gap-1" aria-hidden>
          {Array.from({ length: 16 }, (_, i) => <span key={i} className="size-3 rounded-full border border-border-strong bg-chip opacity-60" />)}
        </span>
        <span className="text-xs text-muted">{t('workspace.omni')} · {t('workspace.soon')}</span>
      </DeviceHeader>
      <div className="min-h-[320px] flex-1">
        <FitFrame width={CL5_CANVAS.width} height={CL5_CANVAS.height}>
          <div className="flex h-full w-full flex-col items-center justify-center gap-6 border-[6px] border-[#2a2d33] bg-[#15171b] text-[#c9ced6]" style={{ backgroundImage: 'repeating-linear-gradient(90deg, transparent 0 78px, rgba(255,255,255,.025) 78px 80px)' }}>
            <div className="text-[110px] font-semibold tracking-tight">{t('workspace.mixerPlaceholder')}</div>
            <div className="text-[44px] text-[#7d8591]">{t('workspace.mixerSize')}</div>
          </div>
        </FitFrame>
      </div>
    </div>
  )
}

function ListenerExtras({ ws, device }: { ws: Workspace; device: Device }) {
  const { t } = useTranslation()
  const line = setupStatus(ws).lines.find((l) => l.deviceId === device.id)
  return (
    <>
      {line && <span className="text-sm"><Led state={line.led} label={line.text} /></span>}
      <label className="flex items-center gap-2 text-sm text-muted" title={t('workspace.listenLater')}>
        <input type="checkbox" disabled className="size-4" /> {t('workspace.listen')} · {t('workspace.listenLater')}
      </label>
    </>
  )
}

/** Cihaz türüne göre sekme içeriği. */
export function DeviceTab({ ws, device }: { ws: Workspace; device: Device }) {
  const cat = deviceType(device.type).category
  if (cat === 'mixer') return <MixerTab ws={ws} device={device} />
  const listener = cat === 'iem' || cat === 'speaker'
  return (
    <div className="flex flex-col gap-4">
      <DeviceHeader ws={ws} device={device}>{listener && <ListenerExtras ws={ws} device={device} />}</DeviceHeader>
      <JackBoard key={device.id} ws={ws} device={device} layout={cat === 'stagebox' || cat === 'splitter' ? 'grid' : 'list'} />
    </div>
  )
}

/** Sekmedeki LED: kurulum durumu satırı varsa o, yoksa kablosu varsa yeşil, yoksa sönük. */
export function deviceLed(ws: Workspace, device: Device) {
  const line = setupStatus(ws).lines.find((l) => l.deviceId === device.id)
  if (line) return line.led
  return ws.cables.some((c) => c.from.startsWith(`${device.id}:`) || c.to.startsWith(`${device.id}:`)) ? 'ok' : 'off'
}
