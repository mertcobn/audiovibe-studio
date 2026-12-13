import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import i18n from '../../i18n'
import type { JackSpec } from '../../domain/catalog'
import { allDevices, cableInto, jacksOf, cablesFrom, canConnect, connect, disconnect, feeds, type Device, type Workspace } from '../../domain/workspace'
import { usePanel } from '../../state/PanelProvider'
import { dawStore, useDaw } from '../../daw/useDaw'
import { Button } from '../../ui/Button'

const end = (d: Device, j: JackSpec) => `${d.id}:${j.id}`

/** Kaynakların adı panelin dilinde; cihaz adları olduğu gibi. */
export const nameOf = (d: Device) => (d.type === 'builtin' ? i18n.t('source.builtin') : d.type === 'upload' ? i18n.t('source.upload') : d.label)

/** A jack's own label; a DAW channel with its track name: "DAW 5 · Kick In". */
export function jackLabel(d: Device, j: JackSpec, names: Record<number, string> = dawStore.get().names): string {
  if (d.type !== 'daw') return j.label
  const name = names[Number(j.id.slice(1)) - 1]
  return name ? `${j.label} · ${name}` : j.label
}

/** 'rio-1:OUT3' → "Rio3224-D 1 OUT 3"; 'daw:D5' → "DAW 5 · Kick In" */
export function endLabel(ws: Workspace, e: string): string {
  const [id, jack] = e.split(':')
  const d = allDevices(ws).find((x) => x.id === id)
  const j = d && jacksOf(ws, d).find((x) => x.id === jack)
  if (!d || !j) return e
  return d.type === 'daw' ? jackLabel(d, j) : `${nameOf(d)} ${j.label}`
}

/** Bu jaka bağlı kablonun öbür ucu. */
export function otherEnd(ws: Workspace, d: Device, j: JackSpec): string | undefined {
  const e = end(d, j)
  return j.direction === 'in' ? cableInto(ws, e)?.from : cablesFrom(ws, e)[0]?.to
}

/** Jak listesi (kendi görünümü olmayan cihazlar: IEM, hoparlör, kaynak). Jaka tıkla → sağda bağlı uç ya da seçenekler. */
export function JackBoard({ ws, device }: { ws: Workspace; device: Device }) {
  const update = usePanel((s) => s.update)
  const [selected, setSelected] = useState<string | null>(null)
  const jacks = jacksOf(ws, device)
  const jack = jacks.find((j) => j.id === selected)
  // DAW track names come live from the plugin
  const { names } = useDaw()

  const jackButton = (j: JackSpec) => {
    const other = otherEnd(ws, device, j)
    const isSel = selected === j.id
    const base = `rounded-md border text-left transition ${isSel ? 'border-ink ring-1 ring-ink' : 'border-border hover:border-border-strong'} ${j.enabled ? 'bg-card' : 'cursor-not-allowed bg-chip opacity-50'}`
    const dot = <span aria-hidden className="inline-block size-2 flex-none rounded-full" style={{ background: other ? 'var(--led-ok)' : 'var(--led-off)', boxShadow: other ? '0 0 6px var(--led-ok)' : undefined }} />
    return (
      <button key={j.id} type="button" aria-label={j.label} aria-pressed={isSel} disabled={!j.enabled}
        onClick={() => setSelected(isSel ? null : j.id)} className={`${base} flex w-full items-center gap-2.5 px-3 py-2`}>
        {dot}
        <span className={`${device.type === 'daw' ? 'w-44 truncate' : 'w-24'} flex-none text-sm font-semibold`}>{jackLabel(device, j, names)}</span>
        <span className="min-w-0 truncate text-sm text-muted">{other ? endLabel(ws, other) : '—'}</span>
      </button>
    )
  }

  return (
    <div className="grid min-h-0 grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
      <div className="flex flex-col gap-1.5">{jacks.map(jackButton)}</div>
      {jack && (
        <aside className="rounded-lg border border-border bg-card p-4 lg:sticky lg:top-0 lg:self-start">
          <JackDetail ws={ws} device={device} jack={jack} onChange={(fn) => update(ws.id, fn)} />
        </aside>
      )}
    </div>
  )
}

/** `only`: yalnız bu cihazın jakları (sahnede kablo bir cihaza bırakılınca). */
/** `describe`: bir çıkışta mikserin verdiği sinyalin adı (sahnede, X32 routing'i). */
export function JackDetail({ ws, device, jack, onChange, only, describe }: { ws: Workspace; device: Device; jack: JackSpec; onChange: (fn: (w: Workspace) => Workspace) => void; only?: string; describe?: (end: string) => string | undefined }) {
  const { t } = useTranslation()
  const me = end(device, jack)
  const other = otherEnd(ws, device, jack)

  if (other) {
    return (
      <div>
        <div className="font-semibold">{endLabel(ws, me)}</div>
        <p className="mt-2 text-sm">→ {endLabel(ws, other)}{describe?.(other) && <span className="text-muted"> · {describe(other)}</span>}</p>
        <Button className="mt-3" onClick={() => onChange((w) => disconnect(w, jack.direction === 'in' ? me : other))}>{t('workspace.unplug')}</Button>
      </div>
    )
  }

  const wantDir = jack.direction === 'out' ? 'in' : 'out'
  // Yalnız sinyalin gidebildiği cihazlar (kaynak → Rio girişi, Rio çıkışı → sahne…; `FEEDS`).
  const candidates = allDevices(ws)
    .filter((d) => d.id !== device.id && (!only || d.id === only))
    .map((d) => ({ d, jacks: jacksOf(ws, d).filter((j) => j.direction === wantDir && j.enabled && (wantDir === 'in' ? feeds(ws, me, end(d, j)) : feeds(ws, end(d, j), me))) }))
    .filter((c) => c.jacks.length > 0)

  return (
    <div className="flex max-h-[60vh] flex-col">
      <div className="font-semibold">{endLabel(ws, me)}</div>
      <div className="-mx-1 mt-2 flex flex-col gap-3 overflow-y-auto px-1">
        {candidates.length === 0 && <p className="text-sm text-muted">—</p>}
        {candidates.map(({ d, jacks }) => (
          <section key={d.id}>
            <h4 className="mb-1 text-xs text-muted">{nameOf(d)}</h4>
            <div className="flex flex-col gap-0.5">
              {jacks.map((j) => {
                const from = jack.direction === 'out' ? me : end(d, j)
                const to = jack.direction === 'out' ? end(d, j) : me
                const err = canConnect(ws, from, to)
                return (
                  <button key={j.id} type="button" aria-label={`${nameOf(d)} ${j.label}`} disabled={!!err}
                    onClick={() => onChange((w) => { const r = connect(w, from, to); return r.ok ? r.ws : w })}
                    className="flex items-center justify-between rounded px-2 py-1.5 text-left text-sm hover:bg-hover disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:bg-transparent">
                    <span>{j.label}{describe?.(end(d, j)) && <span className="text-muted"> · {describe(end(d, j))}</span>}</span>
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
