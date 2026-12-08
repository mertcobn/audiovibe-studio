import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { deviceType, findDeviceType, type JackSpec } from '../../domain/catalog'
import { cableInto, cablesFrom, canConnect, connect, disconnect, type Device, type Workspace } from '../../domain/workspace'
import { usePanel } from '../../state/PanelProvider'
import { Button } from '../../ui/Button'

const end = (d: Device, j: JackSpec) => `${d.id}:${j.id}`

/** 'rio-1:OUT3' → "Rio3224-D 1 OUT 3" */
export function endLabel(ws: Workspace, e: string): string {
  const [id, jack] = e.split(':')
  const d = ws.devices.find((x) => x.id === id)
  const j = d && findDeviceType(d.type)?.jacks.find((x) => x.id === jack)
  return d && j ? `${d.label} ${j.label}` : e
}

/** Izgarada jakın altındaki kısa yazı: kaynaktan geliyorsa kanal adı ("Kick In"), değilse cihaz + jak. */
function shortEnd(ws: Workspace, e: string): string {
  const [id, jack] = e.split(':')
  const d = ws.devices.find((x) => x.id === id)
  const t = d && findDeviceType(d.type)
  const j = t?.jacks.find((x) => x.id === jack)
  if (!d || !t || !j) return e
  return t.category === 'source' ? j.label : `${d.label} ${j.label}`
}

/** Bu jaka bağlı kablonun öbür ucu. */
function otherEnd(ws: Workspace, d: Device, j: JackSpec): string | undefined {
  const e = end(d, j)
  return j.direction === 'in' ? cableInto(ws, e)?.from : cablesFrom(ws, e)[0]?.to
}

/** Jakların ızgarası ya da listesi; jaka tıkla → sağda bağlı ucu ya da hedef listesi. */
export function JackBoard({ ws, device, layout }: { ws: Workspace; device: Device; layout: 'grid' | 'list' }) {
  const { t } = useTranslation()
  const update = usePanel((s) => s.update)
  const [selected, setSelected] = useState<string | null>(null)
  const type = deviceType(device.type)
  const jack = type.jacks.find((j) => j.id === selected)

  const groups = new Map<string, JackSpec[]>()
  for (const j of type.jacks) {
    const key = layout === 'grid' ? j.id.replace(/\d+$/, '') : j.direction
    groups.set(key, [...(groups.get(key) ?? []), j])
  }

  const jackButton = (j: JackSpec) => {
    const other = otherEnd(ws, device, j)
    const isSel = selected === j.id
    const base = `rounded-md border text-left transition ${isSel ? 'border-ink ring-1 ring-ink' : 'border-border hover:border-border-strong'} ${j.enabled ? 'bg-card' : 'cursor-not-allowed bg-chip opacity-50'}`
    const dot = <span aria-hidden className="inline-block size-2 flex-none rounded-full" style={{ background: other ? 'var(--led-ok)' : 'var(--led-off)', boxShadow: other ? '0 0 6px var(--led-ok)' : undefined }} />
    if (layout === 'grid') {
      return (
        <button key={j.id} type="button" aria-label={j.label} aria-pressed={isSel} disabled={!j.enabled} title={j.enabled ? (other ? endLabel(ws, other) : j.label) : t('workspace.jackOff')}
          onClick={() => setSelected(isSel ? null : j.id)} className={`${base} flex h-14 min-w-0 flex-col items-center justify-center gap-1 px-1`}>
          <span className="flex items-center gap-1 text-sm font-semibold">{dot}{j.id.match(/\d+$/)?.[0] ?? j.label}</span>
          <span className="w-full truncate text-center text-[10px] text-muted">{other ? shortEnd(ws, other) : ''}</span>
        </button>
      )
    }
    return (
      <button key={j.id} type="button" aria-label={j.label} aria-pressed={isSel} disabled={!j.enabled}
        onClick={() => setSelected(isSel ? null : j.id)} className={`${base} flex w-full items-center gap-2.5 px-3 py-2`}>
        {dot}
        <span className="w-24 flex-none text-sm font-semibold">{j.label}</span>
        <span className="min-w-0 truncate text-sm text-muted">{other ? endLabel(ws, other) : '—'}</span>
      </button>
    )
  }

  return (
    <div className="grid min-h-0 grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
      <div className="flex flex-col gap-4">
        {[...groups].map(([key, jacks]) => (
          <section key={key}>
            <h3 className="mb-1.5 text-xs text-muted">
              {layout === 'grid' ? (t(`workspace.group.${key}`, { defaultValue: key })) : key === 'in' ? t('workspace.inputs') : t('workspace.outputs')}
            </h3>
            <div className={layout === 'grid' ? 'grid grid-cols-8 gap-1.5 xl:grid-cols-16' : 'flex flex-col gap-1.5'}>{jacks.map(jackButton)}</div>
          </section>
        ))}
      </div>
      <aside className="rounded-lg border border-border bg-card p-4 lg:sticky lg:top-0 lg:self-start">
        {jack ? <JackDetail ws={ws} device={device} jack={jack} onChange={(fn) => update(ws.id, fn)} /> : <p className="text-sm text-muted">{t('workspace.pickJack')}</p>}
      </aside>
    </div>
  )
}

function JackDetail({ ws, device, jack, onChange }: { ws: Workspace; device: Device; jack: JackSpec; onChange: (fn: (w: Workspace) => Workspace) => void }) {
  const { t } = useTranslation()
  const me = end(device, jack)
  const other = otherEnd(ws, device, jack)

  if (other) {
    return (
      <div>
        <div className="font-semibold">{device.label} {jack.label}</div>
        <p className="mt-2 text-sm">{t('workspace.connectedTo', { end: endLabel(ws, other) })}</p>
        <Button className="mt-3" onClick={() => onChange((w) => disconnect(w, jack.direction === 'in' ? me : other))}>{t('workspace.unplug')}</Button>
      </div>
    )
  }

  const wantDir = jack.direction === 'out' ? 'in' : 'out'
  const candidates = ws.devices
    .filter((d) => d.id !== device.id)
    .map((d) => ({ d, jacks: deviceType(d.type).jacks.filter((j) => j.direction === wantDir) }))
    .filter((c) => c.jacks.length > 0)

  return (
    <div className="flex max-h-[60vh] flex-col">
      <div className="font-semibold">{device.label} {jack.label}</div>
      <p className="mb-2 mt-1 text-sm text-muted">{jack.direction === 'out' ? t('workspace.whereTo') : t('workspace.whereFrom')}</p>
      {candidates.length === 0 && <p className="text-sm text-muted">{t('workspace.noTargets')}</p>}
      <div className="-mx-1 flex flex-col gap-3 overflow-y-auto px-1">
        {candidates.map(({ d, jacks }) => (
          <section key={d.id}>
            <h4 className="mb-1 text-xs text-muted">{d.label}</h4>
            <div className="flex flex-col gap-0.5">
              {jacks.map((j) => {
                const from = jack.direction === 'out' ? me : end(d, j)
                const to = jack.direction === 'out' ? end(d, j) : me
                const err = canConnect(ws, from, to)
                return (
                  <button key={j.id} type="button" aria-label={`${d.label} ${j.label}`} disabled={!!err}
                    onClick={() => onChange((w) => { const r = connect(w, from, to); return r.ok ? r.ws : w })}
                    className="flex items-center justify-between rounded px-2 py-1.5 text-left text-sm hover:bg-hover disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:bg-transparent">
                    <span>{j.label}</span>
                    {err && <span className="text-xs text-muted">{err === 'used' ? t('workspace.used') : t('workspace.off')}</span>}
                  </button>
                )
              })}
            </div>
          </section>
        ))}
      </div>
    </div>
  )
}
