/**
 * Sahne sekmesi (sahne tasarımı §6-§8): üstte ekleme çubuğu, durduğun yer ve plan düğmesi; ortada sahne;
 * bir öğe seçilince sağ üstte menüsü (ad, kablolar, dinle, dizilim, çıkar), bir kablo seçilince çıkarma şeridi.
 */
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { deviceType } from '../../../domain/catalog'
import { isHeard, toggleListen } from '../../../domain/listen'
import {
  addStageItem, canAddStage, moveSlot, PA_KINDS, removeStageItem, setEars, setPaKind, setPlan, setStandAt, setSubArray,
  stageOf, STAGE_TYPES, SUB_BOXES, SUB_KINDS, type PaKind, type StageKind, type SubArray, type SubKind,
} from '../../../domain/stage'
import { setRoom } from '../../../domain/stageListen'
import { hotCables, outputLabel } from '../../../domain/stageSignal'
import { rioOutMeters } from '@audiovibe/engine'
import { disconnect, jacksOf, renameDevice, type Device, type Workspace } from '../../../domain/workspace'
import { usePanel } from '../../../state/PanelProvider'
import { Button } from '../../../ui/Button'
import { Dialog } from '../../../ui/Dialog'
import { Segmented } from '../../../ui/Segmented'
import { endLabel, JackDetail } from '../JackBoard'
import { StageView } from './StageView'

/** Dizilim ve PA türü adları İngilizce (cihaz dili, CLAUDE.md). */
export const SUB_NAMES: Record<SubKind, string> = { stacks: 'L/R stacks', center: 'Center array', endfire: 'End-fire', cardioid: 'Cardioid' }
export const PA_NAMES: Record<PaKind, string> = { point: 'Point source', array: 'Line array' }

type Edit = (fn: (w: Workspace) => Workspace) => void

function SubPicker({ value, onPick, action }: { value: SubArray; onPick: (s: SubArray) => void; action?: string }) {
  const { t } = useTranslation()
  const [subs, setSubs] = useState(value)
  const step = SUB_BOXES[subs.kind].sides
  const pick = (next: SubArray) => (action ? setSubs(next) : onPick(next))
  const cur = action ? subs : value
  return (
    <div className="flex flex-col gap-2">
      <Segmented<SubKind> label={t('stage.subs')} value={cur.kind} options={SUB_KINDS.map((k) => ({ value: k, text: SUB_NAMES[k] }))}
        onPick={(kind) => { const b = SUB_BOXES[kind]; pick({ kind, boxes: Math.max(b.min, Math.min(b.max, cur.boxes)) }) }} />
      <div className="flex items-center gap-2 text-sm">
        <span className="text-muted">{t('stage.boxes')}</span>
        <Button size="sm" aria-label={`${t('stage.boxes')} −`} disabled={cur.boxes - step < SUB_BOXES[cur.kind].min} onClick={() => pick({ ...cur, boxes: cur.boxes - step })}>−</Button>
        <span className="min-w-5 text-center tabular-nums" aria-live="polite">{cur.boxes}</span>
        <Button size="sm" aria-label={`${t('stage.boxes')} +`} disabled={cur.boxes + step > SUB_BOXES[cur.kind].max} onClick={() => pick({ ...cur, boxes: cur.boxes + step })}>+</Button>
        {action && <Button variant="primary" className="ml-auto" onClick={() => onPick(subs)}>{action}</Button>}
      </div>
    </div>
  )
}

/** Sahneye ekleme düğmeleri; PA türünü, sub'da dizilimi sorar. */
function AddBar({ ws, edit }: { ws: Workspace; edit: Edit }) {
  const { t } = useTranslation()
  const [open, setOpen] = useState<'pa' | 'sub' | null>(null)
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(null)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])
  const add = (kind: StageKind, opt?: Parameters<typeof addStageItem>[2]) => {
    edit((w) => addStageItem(w, kind, opt))
    setOpen(null)
  }
  return (
    <div role="group" aria-label={t('stage.add')} className="relative flex flex-wrap items-center gap-1.5">
      {STAGE_TYPES.map((k) => {
        const name = deviceType(k).name
        return (
          <Button key={k} className="whitespace-nowrap" aria-label={t('equipment.add', { name })} aria-expanded={k === 'pa' || k === 'sub' ? open === k : undefined}
            disabled={!canAddStage(ws, k)} onClick={() => (k === 'pa' || k === 'sub' ? setOpen(open === k ? null : k) : add(k))}>
            + {name}
          </Button>
        )
      })}
      {open && (
        <div role="dialog" aria-label={open === 'pa' ? t('stage.paKind') : t('stage.subs')}
          className="absolute left-0 top-full z-20 mt-1 rounded-lg border border-border bg-card p-3 text-ink shadow-lg">
          {open === 'pa' ? (
            <div className="flex gap-2">
              {PA_KINDS.map((k) => <Button key={k} onClick={() => add('pa', { pa: k })}>{PA_NAMES[k]}</Button>)}
            </div>
          ) : (
            <SubPicker value={stageOf(ws).subs} action={t('stage.addSub')} onPick={(subs) => add('sub', { subs })} />
          )}
        </div>
      )}
    </div>
  )
}

/** Seçili öğenin menüsü. */
function ItemMenu({ ws, device, host, edit, onClose }: { ws: Workspace; device: Device; host: string | null; edit: Edit; onClose: () => void }) {
  const { t } = useTranslation()
  const [label, setLabel] = useState(device.label)
  const [removing, setRemoving] = useState(false)
  useEffect(() => setLabel(device.label), [device.label])
  const stage = stageOf(ws)
  const slot = stage.order.indexOf(device.id)
  const inputs = jacksOf(ws, device).filter((j) => j.direction === 'in')
  const cables = ws.cables.filter((c) => c.to.startsWith(`${device.id}:`) || c.from.startsWith(`${device.id}:`)).length
  const commit = () => {
    if (label.trim() && label.trim() !== device.label) edit((w) => renameDevice(w, device.id, label))
    else setLabel(device.label)
  }
  const remove = () => {
    edit((w) => removeStageItem(w, device.id))
    onClose()
  }
  return (
    <aside aria-label={device.label} onClick={(e) => e.stopPropagation()}
      className="absolute right-3 top-3 z-10 flex max-h-[calc(100%-1.5rem)] w-80 flex-col gap-3 overflow-y-auto rounded-lg border border-border bg-card p-4 pr-10 text-ink shadow-lg">
      <button type="button" aria-label={t('common.close')} title={t('common.close')} onClick={onClose}
        className="absolute right-2 top-2 grid size-7 place-items-center rounded text-muted hover:bg-hover hover:text-ink">✕</button>
      <div>
        <input aria-label={t('workspace.deviceName')} value={label} maxLength={40} onChange={(e) => setLabel(e.target.value)} onBlur={commit}
          onKeyDown={(e) => e.key === 'Enter' && (e.currentTarget as HTMLInputElement).blur()}
          className="-ml-1 w-full rounded bg-transparent px-1 text-base font-semibold outline-none hover:bg-hover focus:bg-card focus:ring-1 focus:ring-border" />
        <div className="text-xs text-muted">{deviceType(device.type).name}</div>
      </div>
      <button type="button" aria-pressed={isHeard(ws, device.id)} onClick={() => edit((w) => toggleListen(w, device.id))}
        className={`self-start rounded-md border px-3 py-1.5 text-sm ${isHeard(ws, device.id) ? 'border-accent bg-accent font-semibold text-accent-ink' : 'border-border-strong bg-card text-ink hover:bg-hover'}`}>
        {t('stage.solo')}
      </button>
      {device.type === 'pa' && (
        <Segmented<PaKind> label={t('stage.paKind')} value={stage.pa} options={PA_KINDS.map((k) => ({ value: k, text: PA_NAMES[k] }))} onPick={(k) => edit((w) => setPaKind(w, k))} />
      )}
      {device.type === 'sub' && <SubPicker value={stage.subs} onPick={(s) => edit((w) => setSubArray(w, s))} />}
      {slot >= 0 && (
        <div className="flex gap-2">
          <Button disabled={slot === 0} onClick={() => edit((w) => moveSlot(w, device.id, slot - 1))}>← {t('stage.moveLeft')}</Button>
          <Button disabled={slot === stage.order.length - 1} onClick={() => edit((w) => moveSlot(w, device.id, slot + 1))}>{t('stage.moveRight')} →</Button>
        </div>
      )}
      {inputs.map((j) => (
        <section key={j.id} aria-label={`${device.label} ${j.label}`} className="rounded-md border border-border p-2.5">
          <JackDetail ws={ws} device={device} jack={j} onChange={edit} only={host ?? undefined} describe={(e) => outputLabel(ws, e)} />
        </section>
      ))}
      <Button className="self-start" onClick={() => (cables ? setRemoving(true) : remove())}>{t('common.remove')}</Button>
      {removing && (
        <Dialog title={t('equipment.removeTitle', { name: device.label })} onClose={() => setRemoving(false)}
          actions={<>
            <Button onClick={() => setRemoving(false)}>{t('common.cancel')}</Button>
            <Button variant="primary" onClick={() => { setRemoving(false); remove() }}>{t('common.remove')}</Button>
          </>}>
          {t('equipment.removeCables', { count: cables })}
        </Dialog>
      )}
    </aside>
  )
}

/** Durduğun yer: FOH, yan sahne ya da bir wedge/IEM yeri; IEM yerinde "IEM takılı". */
function StandAt({ ws, edit }: { ws: Workspace; edit: Edit }) {
  const { t } = useTranslation()
  const stage = stageOf(ws)
  const here = ws.devices.find((d) => d.id === stage.at)
  const iem = here && (here.type === 'iem' || here.type === 'tonmeister')
  return (
    <div className="flex items-center gap-2 text-sm">
      <label htmlFor="stand-at" className="text-muted">{t('stage.at')}</label>
      <select id="stand-at" value={stage.at} onChange={(e) => edit((w) => setRoom(setStandAt(w, e.target.value)))}
        className="rounded-md border border-border-strong bg-card px-2 py-1.5 text-ink">
        <option value="foh">{t('stage.foh')}</option>
        <option value="side">{t('stage.side')}</option>
        {stage.order.map((id) => <option key={id} value={id}>{ws.devices.find((d) => d.id === id)?.label ?? id}</option>)}
      </select>
      {iem && (
        <button type="button" aria-pressed={!!stage.ears} onClick={() => edit((w) => setRoom(setEars(w, !stage.ears)))}
          className={`rounded-md border px-3 py-1.5 ${stage.ears ? 'border-accent bg-accent font-semibold text-accent-ink' : 'border-border-strong bg-card text-ink hover:bg-hover'}`}>
          {t('stage.ears')}
        </button>
      )}
    </div>
  )
}

export default function StageTab({ ws }: { ws: Workspace }) {
  const { t } = useTranslation()
  const update = usePanel((s) => s.update)
  const edit: Edit = (fn) => update(ws.id, fn)
  const stage = stageOf(ws)
  const [selected, setSelected] = useState<string | null>(null)
  const [host, setHost] = useState<string | null>(null)
  const [cable, setCable] = useState<string | null>(null)
  const device = ws.devices.find((d) => d.id === selected && STAGE_TYPES.includes(d.type as StageKind))
  const select = (id: string | null) => {
    setSelected(id)
    setHost(null)
    setCable(null)
  }

  useEffect(() => {
    if (!cable) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setCable(null)
      if ((e.key === 'Delete' || e.key === 'Backspace') && !(e.target instanceof HTMLInputElement)) {
        update(ws.id, (w) => disconnect(w, cable))
        setCable(null)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [cable, update, ws.id])

  // sinyali olan kablolar saniyede 10 kez (sekme açıkken)
  const [hot, setHot] = useState<ReadonlySet<string>>(() => new Set())
  const wsRef = useRef(ws)
  wsRef.current = ws
  useEffect(() => {
    let last = ''
    const id = setInterval(() => {
      const next = hotCables(wsRef.current, rioOutMeters.getState().jacks)
      const key = [...next].sort().join('|')
      if (key !== last) {
        last = key
        setHot(next)
      }
    }, 100)
    return () => clearInterval(id)
  }, [])

  const into = cable && ws.cables.find((c) => c.to === cable)
  return (
    <div className="flex h-full min-h-0 flex-col gap-3">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <AddBar ws={ws} edit={edit} />
        <div className="ml-auto flex flex-wrap items-center gap-3">
          <StandAt ws={ws} edit={edit} />
          <button type="button" aria-pressed={!!stage.plan} onClick={() => edit((w) => setPlan(w, !stage.plan))}
            className={`rounded-md border px-3 py-1.5 text-sm ${stage.plan ? 'border-accent bg-accent font-semibold text-accent-ink' : 'border-border-strong bg-card text-ink hover:bg-hover'}`}>
            {t('stage.plan')}
          </button>
        </div>
      </div>
      <div className="relative min-h-[420px] flex-1 overflow-hidden rounded-lg border border-border">
        <StageView ws={ws} view={stage.plan ? 'plan' : 'room'} selected={selected} selectedCable={cable}
          onSelect={(id) => select(id && ws.devices.some((d) => d.id === id && STAGE_TYPES.includes(d.type as StageKind)) ? id : null)}
          onSelectCable={(to) => { setCable(to); if (to) setSelected(null) }}
          onMoveSlot={(id, k) => edit((w) => moveSlot(w, id, k))}
          onCableDrop={(target, h) => { setSelected(target); setHost(h); setCable(null) }}
          onStand={(spot) => edit((w) => setRoom(setStandAt(w, spot)))} hot={hot} />
        {device && <ItemMenu key={device.id} ws={ws} device={device} host={host} edit={edit} onClose={() => select(null)} />}
        {into && (
          <div role="region" aria-label={t('stage.cable')} onClick={(e) => e.stopPropagation()}
            className="absolute bottom-3 left-1/2 flex -translate-x-1/2 items-center gap-3 rounded-lg border border-border bg-card px-4 py-2 text-sm text-ink shadow-lg">
            <span>{endLabel(ws, into.from)}{outputLabel(ws, into.from) && <span className="text-muted"> · {outputLabel(ws, into.from)}</span>} → {endLabel(ws, into.to)}</span>
            <Button onClick={() => { edit((w) => disconnect(w, into.to)); setCable(null) }}>{t('workspace.unplug')}</Button>
          </div>
        )}
      </div>
    </div>
  )
}
