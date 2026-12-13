/**
 * Sahnenin SVG görünümü (sahne tasarımı §4, §5, §7): cihazlar yerlerinde, kablolar yerde, durduğun yer.
 * Etkileşim: öğeye tıkla seç; wedge/IEM'i başka bir yere sürükle ya da Alt + ←/→ ile sırasını değiştir;
 * hoparlörün jakından bir Rio'ya, splitter'a ya da miksere sürükle (kablo menüsü açılır); kabloya tıkla seç.
 */
import { memo, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { stageOf, SUB_BOXES } from '../../../domain/stage'
import { cablePath, layoutStage, type Layout, type Pt, type StageItem } from '../../../domain/stageLayout'
import type { Workspace } from '../../../domain/workspace'
import { endLabel } from '../JackBoard'
import { ItemArt, Listener, Scenery, viewBoxOf } from './art'
import { project, ROOM_NEAR_Y, type ViewKind } from './project'

/** Salondan bakışta kameranın arkasında kalan (FOH) şeyler çizilmez; kablo görüntünün altından gelir. */
const BEHIND = ROOM_NEAR_Y + 2
const inView = (view: ViewKind, p: Pt) => view === 'plan' || p.y <= BEHIND

const HOSTS = ['rio', 'splitter', 'mixer']
const TARGETS = ['wedge', 'pa', 'sub', 'sidefill', 'tx']

export interface StageCable { from: string; to: string; fromDevice: string; toDevice: string; path: Pt[] }

/** Sahnede çizilen kablolar: çıkışı bir Rio/splitter/mikserde, girişi bir hoparlörde ya da IEM vericisinde. */
export function stageCables(ws: Workspace, layout: Layout): StageCable[] {
  const hosts = new Set(layout.items.filter((i) => HOSTS.includes(i.kind)).map((i) => i.deviceId))
  const targets = new Set(layout.items.filter((i) => TARGETS.includes(i.kind)).map((i) => i.deviceId))
  const lanes = new Map<string, number>()
  const out: StageCable[] = []
  for (const c of ws.cables) {
    const fromDevice = c.from.slice(0, c.from.indexOf(':'))
    const toDevice = c.to.slice(0, c.to.indexOf(':'))
    if (!hosts.has(fromDevice) || !targets.has(toDevice)) continue
    const side = (layout.items.find((i) => i.deviceId === toDevice && i.kind === 'tx') ?? layout.items.find((i) => i.deviceId === toDevice))!.at.x < 0 ? 'L' : 'R'
    const lane = lanes.get(side) ?? 0
    lanes.set(side, lane + 1)
    out.push({ ...c, fromDevice, toDevice, path: cablePath(layout, fromDevice, toDevice, lane) })
  }
  return out
}

interface Props {
  ws: Workspace
  view: ViewKind
  selected: string | null
  selectedCable: string | null
  onSelect: (id: string | null) => void
  onSelectCable: (to: string | null) => void
  onMoveSlot: (deviceId: string, toIndex: number) => void
  /** Hoparlörün jakı bir cihaza bırakıldı: kablo menüsünü o cihazla aç. */
  onCableDrop: (target: string, host: string) => void
  onStand: (spot: string) => void
  /** Sinyali olan kablolar (girişlerinin uçları). */
  hot?: ReadonlySet<string>
}

const labelOf = (ws: Workspace, id?: string) => ws.devices.find((d) => d.id === id)?.label ?? ''

/** Öğelerin ve kabloların yeri değişmedikçe yeniden çizilmeyen katman. */
const Items = memo(function Items({ ws, layout, view, selected, onSelect, onMoveSlot, startCable, startSlot }: {
  ws: Workspace; layout: Layout; view: ViewKind; selected: string | null
  onSelect: (id: string | null) => void; onMoveSlot: (deviceId: string, toIndex: number) => void
  startCable: (e: ReactPointerEvent, deviceId: string) => void
  startSlot: (e: ReactPointerEvent, deviceId: string) => void
}) {
  const { t } = useTranslation()
  const order = stageOf(ws).order
  const stackH = SUB_BOXES[stageOf(ws).subs.kind].sides === 2 ? (stageOf(ws).subs.boxes / 2) * 0.6 : 0
  const hasStack = (it: StageItem) => layout.items.some((s) => s.kind === 'sub' && s.at.x === it.at.x && s.at.y === it.at.y && (s.boxes?.length ?? 0) > 0)
  return (
    <g>
      {layout.items.filter((it) => inView(view, it.at)).map((it) => {
        const label = it.kind === 'riser' ? '' : labelOf(ws, it.deviceId)
        const isSel = !!it.deviceId && selected === it.deviceId && it.kind !== 'tx'
        const ground = project(view, it.at, 0)
        const slot = order.indexOf(it.deviceId ?? '')
        const art = <ItemArt item={it} view={view} stackH={it.kind === 'pa' && hasStack(it) ? stackH : 0} />
        if (it.kind === 'riser') return <g key={it.id}>{art}</g>
        const jack = TARGETS.includes(it.kind) && it.kind !== 'tx' ? true : it.kind === 'tx'
        const host = HOSTS.includes(it.kind)
        const lbl = it.kind === 'tx' ? `${label} TX` : label
        // the label sits under the item; a PA's above it (its subs stand under it); the IEM rack has one label
        const firstTx = layout.items.find((x) => x.kind === 'tx')
        const shown = it.kind === 'tx' ? (it === firstTx ? 'IEM TX' : '') : label
        const top = it.kind === 'pa' ? project(view, it.at, it.flown ? 8.9 : (hasStack(it) ? stackH : 0) + 1.25) : null
        return (
          <g key={it.id} data-item={it.deviceId} data-host={host ? it.deviceId : undefined} data-slot={slot >= 0 && it.kind !== 'tx' ? it.deviceId : undefined}
            role="button" tabIndex={0} aria-label={lbl} aria-pressed={isSel}
            className="cursor-pointer outline-none [&:focus-visible>.sel]:opacity-100"
            onClick={(e) => { e.stopPropagation(); onSelect(it.deviceId ?? null) }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSelect(it.deviceId ?? null) }
              if (e.altKey && slot >= 0 && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
                e.preventDefault()
                onMoveSlot(it.deviceId!, slot + (e.key === 'ArrowLeft' ? -1 : 1))
              }
            }}
            onPointerDown={(e) => { if (slot >= 0 && it.kind !== 'tx') startSlot(e, it.deviceId!) }}>
            <ellipse className="sel" cx={ground.x} cy={ground.y} rx={ground.s * 0.75} ry={ground.s * (view === 'room' ? 0.28 : 0.75)}
              fill="none" stroke="var(--stage-select)" strokeWidth={2} strokeDasharray="5 4" opacity={isSel ? 1 : 0} />
            {art}
            {shown && (
              <text x={ground.x} y={top && view === 'room' ? top.y - 6 : ground.y + Math.max(11, ground.s * 0.42)} textAnchor="middle" fontSize={Math.max(10, ground.s * (view === 'plan' ? 0.32 : 0.26))}
                fill={isSel ? 'var(--stage-select)' : 'var(--stage-label)'} style={{ pointerEvents: 'none', userSelect: 'none' }}>{shown}</text>
            )}
            {jack && it.deviceId && (
              <circle role="button" aria-label={t('stage.dragCable', { name: lbl })} cx={ground.x + ground.s * 0.42} cy={ground.y - ground.s * 0.08} r={Math.max(4, ground.s * 0.1)}
                fill="var(--stage-cable-hot)" stroke="var(--stage-bg)" strokeWidth={1.5} className="cursor-crosshair"
                onPointerDown={(e) => { e.stopPropagation(); startCable(e, it.deviceId!) }} />
            )}
          </g>
        )
      })}
    </g>
  )
})

export function StageView({ ws, view, selected, selectedCable, onSelect, onSelectCable, onMoveSlot, onCableDrop, onStand, hot }: Props) {
  const { t } = useTranslation()
  const svg = useRef<SVGSVGElement>(null)
  // the layout only depends on devices, cables are drawn over it
  const layout = useMemo(() => layoutStage(ws), [ws.devices, ws.stage, ws.listen]) // eslint-disable-line react-hooks/exhaustive-deps
  const cables = useMemo(() => stageCables(ws, layout), [ws.cables, layout]) // eslint-disable-line react-hooks/exhaustive-deps
  const stage = stageOf(ws)
  const [drag, setDrag] = useState<{ kind: 'cable' | 'slot'; id: string; from: { x: number; y: number }; to: { x: number; y: number } } | null>(null)
  const frame = useRef(0)
  // the click that ends a drag must not also clear the selection
  const dragged = useRef(false)

  const toSvg = (clientX: number, clientY: number) => {
    const el = svg.current
    const m = el?.getScreenCTM?.()
    if (!el || !m || !el.createSVGPoint) return { x: clientX, y: clientY }
    const p = el.createSVGPoint()
    p.x = clientX
    p.y = clientY
    const r = p.matrixTransform(m.inverse())
    return { x: r.x, y: r.y }
  }
  const under = (e: { clientX: number; clientY: number }, attr: string): string | null => {
    const el = typeof document.elementFromPoint === 'function' ? document.elementFromPoint(e.clientX, e.clientY) : null
    return el?.closest(`[${attr}]`)?.getAttribute(attr) ?? null
  }
  const start = (kind: 'cable' | 'slot') => (e: ReactPointerEvent, id: string) => {
    if (e.button !== 0) return
    const p = toSvg(e.clientX, e.clientY)
    dragged.current = false
    setDrag({ kind, id, from: p, to: p })
  }
  const startCable = useMemo(() => start('cable'), []) // eslint-disable-line react-hooks/exhaustive-deps
  const startSlot = useMemo(() => start('slot'), []) // eslint-disable-line react-hooks/exhaustive-deps

  const onMove = (e: ReactPointerEvent) => {
    if (!drag) return
    const p = toSvg(e.clientX, e.clientY)
    // capture only once it is a drag: a plain click must still reach the item
    if (!dragged.current && Math.hypot(p.x - drag.from.x, p.y - drag.from.y) > 6) {
      dragged.current = true
      svg.current?.setPointerCapture?.(e.pointerId)
    }
    cancelAnimationFrame(frame.current)
    frame.current = requestAnimationFrame(() => setDrag((d) => (d ? { ...d, to: p } : d)))
  }
  const onUp = (e: ReactPointerEvent) => {
    if (!drag) return
    cancelAnimationFrame(frame.current)
    const end = toSvg(e.clientX, e.clientY)
    const moved = Math.hypot(end.x - drag.from.x, end.y - drag.from.y) > 6
    setDrag(null)
    if (!moved) return
    if (drag.kind === 'cable') {
      const host = under(e, 'data-host')
      if (host) onCableDrop(drag.id, host)
    } else {
      const target = under(e, 'data-slot')
      const k = target ? stage.order.indexOf(target) : -1
      if (target && target !== drag.id && k >= 0) onMoveSlot(drag.id, k)
    }
  }

  const spotAt = layout.spots.find((s) => s.id === stage.at) ?? layout.spots[0]
  return (
    <svg ref={svg} role="img" aria-label={t('stage.view')} viewBox={viewBoxOf(view, layout)} preserveAspectRatio="xMidYMid meet"
      className="h-full w-full touch-none select-none" style={{ background: 'var(--stage-bg)' }}
      onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={() => setDrag(null)}
      onClick={() => {
        if (dragged.current) { dragged.current = false; return }
        onSelect(null); onSelectCable(null)
      }}>
      <Scenery view={view} width={layout.width} crowd={view === 'room'} />
      <g>
        {cables.map((c) => {
          const d = c.path.map((p, i) => {
            const q = project(view, view === 'room' ? { x: p.x, y: Math.min(p.y, BEHIND) } : p, 0.03)
            return `${i ? 'L' : 'M'} ${q.x.toFixed(1)} ${q.y.toFixed(1)}`
          }).join(' ')
          const sel = selectedCable === c.to
          const on = hot?.has(c.to)
          return (
            <g key={c.to}>
              <path role="button" aria-label={`${endLabel(ws, c.from)} → ${endLabel(ws, c.to)}`} aria-pressed={sel} d={d} fill="none" stroke="transparent" strokeWidth={10} className="cursor-pointer"
                onClick={(e) => { e.stopPropagation(); onSelectCable(c.to) }} />
              <path data-cable={c.to} data-hot={on ? '' : undefined} d={d} fill="none" strokeLinejoin="round" strokeLinecap="round" pointerEvents="none"
                stroke={sel ? 'var(--stage-select)' : on ? 'var(--stage-cable-hot)' : 'var(--stage-cable)'} strokeWidth={sel ? 3 : 2}
                opacity={on || sel ? 1 : 0.85} />
            </g>
          )
        })}
      </g>
      {layout.spots.filter((s) => s.id !== stage.at && inView(view, s.at)).map((s) => {
        const p = project(view, s.at, 0)
        const name = s.id === 'foh' ? t('stage.foh') : s.id === 'side' ? t('stage.side') : labelOf(ws, s.id)
        return (
          <circle key={s.id} role="button" aria-label={t('stage.standHere', { name })} cx={p.x} cy={p.y} r={Math.max(5, p.s * 0.16)}
            fill="none" stroke="var(--stage-label-dim)" strokeWidth={1.2} strokeDasharray="3 3" className="cursor-pointer"
            onClick={(e) => { e.stopPropagation(); onStand(s.id) }} />
        )
      })}
      <Items ws={ws} layout={layout} view={view} selected={selected} onSelect={onSelect} onMoveSlot={onMoveSlot} startCable={startCable} startSlot={startSlot} />
      {inView(view, spotAt.at) && <Listener view={view} at={spotAt.at} />}
      {drag?.kind === 'cable' && (
        <line x1={drag.from.x} y1={drag.from.y} x2={drag.to.x} y2={drag.to.y} stroke="var(--stage-cable-hot)" strokeWidth={2.5} strokeDasharray="6 4" pointerEvents="none" />
      )}
    </svg>
  )
}
