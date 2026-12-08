import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { CATALOG, deviceType, type Category } from '../domain/catalog'
import { addDevice, limitFor, removeDevice, renameDevice, type Device, type Limit, type Workspace } from '../domain/workspace'
import { usePanel } from '../state/PanelProvider'
import { Button } from '../ui/Button'
import { Card } from '../ui/Card'
import { Dialog } from '../ui/Dialog'
import { useRouteWorkspace } from './useWorkspace'

const ORDER: Category[] = ['mixer', 'stagebox', 'splitter', 'source', 'iem', 'speaker']

function useLimitText() {
  const { t } = useTranslation()
  return (type: string, limit: Limit) => {
    const cat = deviceType(type).category
    if (limit.scope === 'category') return t(`equipment.limit.${cat}`, { max: limit.max })
    return cat === 'source' ? t('equipment.limitBand', { max: limit.max }) : t('equipment.limitType', { max: limit.max })
  }
}

function DeviceRow({ device, ws, onRemove }: { device: Device; ws: Workspace; onRemove: () => void }) {
  const { t } = useTranslation()
  const update = usePanel((s) => s.update)
  const [label, setLabel] = useState(device.label)
  useEffect(() => setLabel(device.label), [device.label])
  const commit = () => {
    if (label.trim() && label.trim() !== device.label) update(ws.id, (w) => renameDevice(w, device.id, label))
    else setLabel(device.label)
  }
  return (
    <li className="flex items-center gap-2 rounded-md border border-border bg-card px-2.5 py-1.5">
      <input
        aria-label={t('equipment.rename', { name: device.label })}
        value={label}
        onChange={(e) => setLabel(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => e.key === 'Enter' && (e.currentTarget as HTMLInputElement).blur()}
        maxLength={40}
        className="min-w-0 flex-1 rounded bg-transparent px-1 py-1 text-sm outline-none hover:bg-hover focus:bg-panel"
      />
      <span className="flex-none text-xs text-muted">{deviceType(device.type).name}</span>
      <button
        type="button"
        aria-label={t('equipment.remove', { name: device.label })}
        onClick={onRemove}
        className="grid size-7 flex-none place-items-center rounded text-muted hover:bg-hover hover:text-ink"
      >
        ✕
      </button>
    </li>
  )
}

/** Projenin ekipmanı: katalogdan ekle, adlandır, çıkar. */
export function EquipmentEditor() {
  const { t } = useTranslation()
  const ws = useRouteWorkspace()
  const update = usePanel((s) => s.update)
  const loaded = usePanel((s) => s.loaded)
  const limitText = useLimitText()
  const [removing, setRemoving] = useState<Device | null>(null)

  if (!ws) return loaded ? <p className="mt-10 text-muted">{t('project.notFound')}</p> : null

  const add = (type: string) => update(ws.id, (w) => {
    const r = addDevice(w, type)
    return r.ok ? r.ws : w
  })
  const cableCount = (d: Device) => ws.cables.filter((c) => c.from.startsWith(`${d.id}:`) || c.to.startsWith(`${d.id}:`)).length

  return (
    <div className="flex max-w-6xl flex-col gap-4">
      <div className="flex items-end justify-between gap-4">
        <div>
          <div className="text-xs text-muted">{ws.name}</div>
          <h1 className="text-[26px] font-semibold leading-tight">{t('equipment.title')}</h1>
        </div>
        <Link to={`/p/${ws.id}`} className="rounded-md border border-border-strong bg-card px-3.5 py-2 text-sm hover:bg-hover">{t('equipment.done')}</Link>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <Card title={t('equipment.catalog')}>
          <div className="flex flex-col gap-4">
            {ORDER.map((cat) => (
              <section key={cat}>
                <h3 className="mb-1.5 text-xs text-muted">{t(`equipment.category.${cat}`)}</h3>
                <ul className="flex flex-col gap-1">
                  {CATALOG.filter((d) => d.category === cat).map((d) => {
                    const limit = limitFor(ws, d.type)
                    return (
                      <li key={d.type} className="flex items-center gap-2 py-0.5 text-sm">
                        <span className="flex-1">{d.name}</span>
                        {limit && <span className="text-xs text-muted">{limitText(d.type, limit)}</span>}
                        <Button aria-label={t('equipment.add', { name: d.name })} disabled={!!limit} onClick={() => add(d.type)} size="sm">+</Button>
                      </li>
                    )
                  })}
                </ul>
              </section>
            ))}
          </div>
        </Card>

        <div className="flex flex-col gap-4">
          <Card title={`${t('equipment.added')} (${ws.devices.length})`}>
            {ws.devices.length === 0 ? (
              <div className="py-6 text-center">
                <p className="font-medium">{t('equipment.empty')}</p>
                <p className="mt-1 text-sm text-muted">{t('equipment.emptyHint')}</p>
              </div>
            ) : (
              <ul className="flex flex-col gap-1.5">
                {ws.devices.map((d) => <DeviceRow key={d.id} device={d} ws={ws} onRemove={() => setRemoving(d)} />)}
              </ul>
            )}
          </Card>
          {ws.devices.some((d) => deviceType(d.type).category === 'mixer') && (
            <Card title={t('equipment.mixerFile')}>
              <div className="rounded-md border border-dashed border-border-strong p-4 text-center text-sm text-muted">{t('equipment.mixerFileLater')}</div>
            </Card>
          )}
        </div>
      </div>

      {removing && (
        <Dialog
          title={t('equipment.removeTitle', { name: removing.label })}
          onClose={() => setRemoving(null)}
          actions={
            <>
              <Button onClick={() => setRemoving(null)}>{t('common.cancel')}</Button>
              <Button variant="primary" onClick={() => { update(ws.id, (w) => removeDevice(w, removing.id)); setRemoving(null) }}>{t('common.remove')}</Button>
            </>
          }
        >
          {cableCount(removing) ? t('equipment.removeCables', { count: cableCount(removing) }) : t('equipment.removeNoCables')}
        </Dialog>
      )}
    </div>
  )
}
