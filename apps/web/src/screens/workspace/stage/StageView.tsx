/**
 * Sahnenin üstten planı (sade tasarım; eski CL5 sitesindeki sahne gibi). Kablo iki yönlü (Mert, 13 Aralık 2026):
 * hoparlörün girişine ya da boş bir çıkış jakına bas, kablo fareyi izler; öbür uca bas (ya da sürükleyip bırak):
 * takılır. Dolu jaka basınca kablo çıkar; dolu jaktan sürüklemek kabloyu başka girişe taşır. Esc ya da boş yere
 * basmak eldeki kabloyu bırakır. Kartın kulaklık düğmesi o cihazı bilgisayarın hoparlöründe dinletir.
 */
import { memo, useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { isHeard, toggleListen } from '../../../domain/listen'
import { isFixed, plugCable, removeStageItem, unplugJack, type StageKind } from '../../../domain/stage'
import { outputLabel } from '../../../domain/stageSignal'
import { cablePath, facesOf, layoutStage, type Card, type Layout, type Plate, type Pt } from '../../../domain/stageLayout'
import { renameDevice, type Workspace } from '../../../domain/workspace'

type Edit = (fn: (w: Workspace) => Workspace) => void
/** Elde tutulan kablo ucu: bir hoparlör girişi ya da bir çıkış jakı. */
type Held = { end: string; from: 'input' | 'jack' }
/** Basılıp bu kadar piksel kayınca sürükleme sayılır (eski sitedeki gibi). */
const DRAG_PX = 8

const ink = 'var(--stage-label)'
const dim = 'var(--stage-label-dim)'
const cableColor = (kind: StageKind) => `var(--stage-cable-${kind})`

function Icon({ kind, x, y }: { kind: StageKind; x: number; y: number }) {
  // 80×60 kutu; PA: tiz üstte, bas altta (gerçek kabin gibi)
  const shape = (() => {
    if (kind === 'iem' || kind === 'tonmeister')
      return <><rect x="22" y="6" width="36" height="46" rx="5" /><circle cx="40" cy="20" r="5" /><path d="M10 56 C 4 40, 4 30, 14 26 M70 56 C 76 40, 76 30, 66 26" fill="none" /></>
    if (kind === 'sub') return <><rect x="12" y="4" width="56" height="52" rx="3" /><circle cx="40" cy="30" r="19" /><circle cx="40" cy="30" r="6" /></>
    if (kind === 'wedge') return <><path d="M6 54 L22 10 L74 22 L74 54 Z" /><circle cx="46" cy="36" r="11" /></>
    return <><rect x="22" y="2" width="36" height="56" rx="3" /><circle cx="40" cy="14" r="5" /><circle cx="40" cy="38" r="12" /></>
  })()
  return (
    <g transform={`translate(${x - 40} ${y}) scale(1)`} fill="var(--stage-icon)" stroke="var(--stage-icon-line)" strokeWidth={2} aria-hidden="true">
      {shape}
    </g>
  )
}

/** Klavyeyle de basılan SVG düğmesi. */
function press(fn: () => void) {
  return {
    role: 'button' as const,
    tabIndex: 0,
    onKeyDown: (e: ReactKeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fn() } },
  }
}

/** Kartın adı; çift tıklayınca yazılır (Enter ya da dışarı tıklamak kaydeder, Esc vazgeçer). */
function CardName({ card, onRename }: { card: Card; onRename: (id: string, name: string) => void }) {
  const { t } = useTranslation()
  const [editing, setEditing] = useState(false)
  const { x, y, w, label } = card
  if (editing) {
    const done = (name: string | null) => { setEditing(false); if (name?.trim() && name.trim() !== label) onRename(card.deviceId, name) }
    return (
      <foreignObject x={x + 8} y={y + 8} width={w - 16} height={28}>
        <input aria-label={t('workspace.deviceName')} defaultValue={label} maxLength={40} autoFocus
          onClick={(e) => e.stopPropagation()} onBlur={(e) => done(e.currentTarget.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') done(e.currentTarget.value); if (e.key === 'Escape') { e.stopPropagation(); done(null) } }}
          style={{ width: '100%', height: '100%', fontSize: 15, fontWeight: 700, textAlign: 'center', borderRadius: 4, border: '1px solid var(--stage-pick)', background: 'var(--stage-btn)', color: 'var(--stage-label)' }} />
      </foreignObject>
    )
  }
  return (
    <text x={x + w / 2} y={y + 26} textAnchor="middle" fontSize={16} fontWeight={700} fill={ink} className="cursor-text"
      onDoubleClick={(e) => { e.stopPropagation(); setEditing(true) }}>{label.length > 16 ? `${label.slice(0, 15)}…` : label}</text>
  )
}

const SpeakerCard = memo(function SpeakerCard({ card, heard, hot, plugged, picked, onListen, onRemove, onRename, onInput, onInputDown }: {
  card: Card; heard: boolean; hot: boolean; plugged: ReadonlySet<string>; picked: string | null
  onListen: (id: string) => void; onRemove: ((id: string) => void) | null; onRename: (id: string, name: string) => void
  onInput: (end: string) => void; onInputDown: (e: ReactPointerEvent, end: string) => void
}) {
  const { t } = useTranslation()
  const { x, y, w, h, label } = card
  const cx = x + w / 2
  return (
    <g data-card={card.deviceId}>
      <rect x={x} y={y} width={w} height={h} rx={10} fill="var(--stage-card)" stroke="var(--stage-card-edge)" strokeWidth={2} />
      <CardName card={card} onRename={onRename} />
      <Icon kind={card.kind} x={cx} y={y + 34} />
      <circle cx={x + 22} cy={y + 106} r={5} fill={hot ? 'var(--stage-led)' : 'var(--stage-led-off)'} data-signal={hot ? 'on' : 'off'} />
      <text x={x + 32} y={y + 110} fontSize={10} letterSpacing={1} fill={dim}>{t('stage.signal')}</text>
      <g {...press(() => onListen(card.deviceId))} aria-label={t('stage.listen', { name: label })} aria-pressed={heard}
        onClick={(e) => { e.stopPropagation(); onListen(card.deviceId) }} className="cursor-pointer outline-none">
        <rect x={x + w - 54} y={y + 92} width={38} height={28} rx={6} fill={heard ? 'var(--stage-pick)' : 'var(--stage-btn)'} stroke={heard ? 'var(--stage-pick)' : 'var(--stage-btn-edge)'} />
        <path transform={`translate(${x + w - 46} ${y + 95}) scale(0.92)`} d="M4 15v-3a8 8 0 0 1 16 0v3M4 15h3v5H4zM17 15h3v5h-3z" fill="none"
          stroke={heard ? 'var(--stage-pick-ink)' : dim} strokeWidth={2} />
      </g>
      {onRemove && (
        <g {...press(() => onRemove(card.deviceId))} aria-label={t('stage.remove', { name: label })} onClick={(e) => { e.stopPropagation(); onRemove(card.deviceId) }}
          className="cursor-pointer outline-none">
          <circle cx={x + w - 14} cy={y + 14} r={10} fill="transparent" />
          <path d={`M${x + w - 18} ${y + 10} l8 8 m0 -8 l-8 8`} stroke={dim} strokeWidth={2} />
        </g>
      )}
      {card.inputs.map((i) => (
        <g key={i.end} {...press(() => onInput(i.end))} aria-label={`${label} ${i.label}`} aria-pressed={picked === i.end}
          data-input={i.end} data-plugged={plugged.has(i.end) ? '' : undefined}
          onPointerDown={(e) => onInputDown(e, i.end)} onClick={(e) => { e.stopPropagation(); onInput(i.end) }} className="cursor-pointer outline-none">
          <text x={i.x} y={i.y - 20} textAnchor="middle" fontSize={11} fontWeight={700} fill={dim}>{i.label}</text>
          <circle cx={i.x} cy={i.y} r={16} fill="var(--stage-jack-hole)" stroke={picked === i.end ? 'var(--stage-pick)' : 'var(--stage-socket-ring)'} strokeWidth={3} />
          {picked === i.end && <circle cx={i.x} cy={i.y} r={21} fill="none" stroke="var(--stage-pick)" strokeOpacity={0.35} strokeWidth={4} />}
        </g>
      ))}
    </g>
  )
})

const JackPlate = memo(function JackPlate({ plate, used, picked, describe, onJack, onJackDown }: {
  plate: Plate; used: ReadonlySet<string>; picked: string | null; describe: (end: string) => string | undefined
  onJack: (end: string) => void; onJackDown: (e: ReactPointerEvent, end: string) => void
}) {
  return (
    <g data-plate={plate.deviceId} data-at={plate.at}>
      <rect x={plate.x} y={plate.y} width={plate.w} height={plate.h} rx={8} fill="var(--stage-plate)" stroke="var(--stage-plate-edge)" strokeWidth={2} />
      <text x={plate.x + 18} y={plate.at === 'foh' ? plate.y + plate.h - 12 : plate.y + 24} fontSize={15} fontWeight={700} letterSpacing={1.5} fill={ink}>{plate.title}</text>
      {plate.jacks.map((j) => {
        const on = used.has(j.end)
        const name = describe(j.end)
        return (
          <g key={j.end} {...press(() => onJack(j.end))} aria-label={`${plate.title} ${j.label}`} aria-pressed={picked === j.end}
            data-jack={j.end} data-used={on ? '' : undefined}
            onPointerDown={(e) => onJackDown(e, j.end)} onClick={(e) => { e.stopPropagation(); onJack(j.end) }} className="cursor-pointer outline-none">
            {name && <title>{name}</title>}
            <text x={j.x} y={plate.at === 'foh' ? j.y + 34 : j.y - 24} textAnchor="middle" fontSize={12} fontWeight={700} fill={ink}>{j.short}</text>
            <circle cx={j.x} cy={j.y} r={16} fill={on ? 'var(--stage-jack-ring)' : 'var(--stage-jack-hole)'}
              stroke={picked === j.end ? 'var(--stage-pick)' : 'var(--stage-jack-ring)'} strokeWidth={3} />
            {picked === j.end && <circle cx={j.x} cy={j.y} r={21} fill="none" stroke="var(--stage-pick)" strokeOpacity={0.35} strokeWidth={4} />}
            {on && <circle cx={j.x} cy={j.y} r={6} fill="var(--stage-jack-hole)" />}
          </g>
        )
      })}
    </g>
  )
})

function Areas({ layout }: { layout: Layout }) {
  const { t } = useTranslation()
  const { stage, audience, foh, mon, rec } = layout.areas
  const planks = Array.from({ length: Math.floor(stage.w / 120) }, (_, i) => stage.x + (i + 1) * 120).filter((x) => x < stage.x + stage.w - 4)
  return (
    <g aria-hidden="true">
      <rect x={audience.x} y={audience.y} width={audience.w} height={audience.h} rx={10} fill="var(--stage-audience)" />
      <rect x={stage.x} y={stage.y} width={stage.w} height={stage.h} rx={10} fill="var(--stage-floor)" />
      {planks.map((x) => <line key={x} x1={x} y1={stage.y + 2} x2={x} y2={stage.y + stage.h - 2} stroke="var(--stage-floor-line)" strokeWidth={2} />)}
      <text x={stage.x + 18} y={stage.y + stage.h - 14} fontSize={30} fontWeight={700} letterSpacing={8} fill="var(--stage-area-label)">{t('stage.area')}</text>
      <text x={audience.x + 18} y={audience.y + 40} fontSize={30} fontWeight={700} letterSpacing={8} fill="var(--stage-area-label)">{t('stage.audience')}</text>
      <rect x={foh.x} y={foh.y} width={foh.w} height={foh.h} rx={10} fill="none" stroke="var(--stage-foh-line)" strokeWidth={2} strokeDasharray="8 6" />
      <text x={foh.x + 14} y={foh.y + 26} fontSize={18} fontWeight={700} letterSpacing={4} fill="var(--stage-area-label)">{t('stage.foh')}</text>
      {([['mon', mon], ['rec', rec]] as const).map(([role, side]) => side && (
        <g key={role}>
          <rect x={side.x} y={side.y} width={side.w} height={side.h} rx={10} fill="var(--stage-floor)" stroke="var(--stage-foh-line)" strokeWidth={2} strokeDasharray="8 6" />
          <text x={side.x + 14} y={side.y + side.h - 14} fontSize={18} fontWeight={700} letterSpacing={4} fill="var(--stage-area-label)">{t(`stage.${role}`)}</text>
        </g>
      ))}
    </g>
  )
}

export function StageView({ ws, hot, edit }: { ws: Workspace; hot: ReadonlySet<string>; edit: Edit }) {
  const { t } = useTranslation()
  const svg = useRef<SVGSVGElement>(null)
  const layout = layoutStage(ws)
  const [held, setHeld] = useState<Held | null>(null)
  const [mouse, setMouse] = useState<Pt | null>(null)
  const drag = useRef<Held & { x: number; y: number; moving: boolean } | null>(null)
  const swallow = useRef(false)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setHeld(null) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const inputs = new Map(layout.cards.flatMap((c) => c.inputs.map((i) => [i.end, { card: c, at: i }] as const)))
  const jacks = new Map(layout.plates.flatMap((p) => p.jacks.map((j) => [j.end, { plate: p, at: j }] as const)))
  const cables = ws.cables.filter((c) => inputs.has(c.to) && jacks.has(c.from))
  const plugged = new Set(cables.map((c) => c.to))
  const used = new Set(cables.map((c) => c.from))

  const toSvg = (clientX: number, clientY: number): Pt => {
    const m = svg.current?.getScreenCTM?.()
    if (!svg.current || !m || !svg.current.createSVGPoint) return { x: clientX, y: clientY }
    const p = svg.current.createSVGPoint()
    p.x = clientX
    p.y = clientY
    const r = p.matrixTransform(m.inverse())
    return { x: r.x, y: r.y }
  }
  const plug = (input: string, jack: string) => edit((w) => plugCable(w, input, jack))
  /** Bir uca basıldı: elde öbür tarafın ucu varsa takar, aynı taraftansa eldekini değiştirir (aynısıysa bırakır). */
  const onEnd = (end: string, from: Held['from']) => {
    if (swallow.current) { swallow.current = false; return }
    if (held && held.from !== from) {
      if (from === 'jack') plug(held.end, end)
      else plug(end, held.end)
      setHeld(null)
    } else if (held?.end === end) setHeld(null)
    else if (from === 'jack' && !held && used.has(end)) edit((w) => unplugJack(w, end))
    else setHeld({ end, from })
  }
  const onInput = (end: string) => onEnd(end, 'input')
  const onJack = (end: string) => onEnd(end, 'jack')
  const onDown = (e: ReactPointerEvent, end: string, from: Held['from']) => {
    if (e.button !== 0) return
    drag.current = { end, from, x: e.clientX, y: e.clientY, moving: false }
    setMouse(toSvg(e.clientX, e.clientY))
  }
  const onInputDown = (e: ReactPointerEvent, end: string) => onDown(e, end, 'input')
  const onJackDown = (e: ReactPointerEvent, end: string) => onDown(e, end, 'jack')
  const onMove = (e: ReactPointerEvent) => {
    const d = drag.current
    if (d && !d.moving && Math.hypot(e.clientX - d.x, e.clientY - d.y) >= DRAG_PX) {
      d.moving = true
      setHeld({ end: d.end, from: d.from })
    }
    if (held || d?.moving) setMouse(toSvg(e.clientX, e.clientY))
  }
  const onUp = (e: ReactPointerEvent) => {
    const d = drag.current
    drag.current = null
    if (!d?.moving) return
    swallow.current = true
    const el = typeof document.elementFromPoint === 'function' ? document.elementFromPoint(e.clientX, e.clientY) : null
    if (d.from === 'input') {
      const jack = el?.closest('[data-jack]')?.getAttribute('data-jack')
      if (jack) plug(d.end, jack)
    } else {
      const input = el?.closest('[data-input]')?.getAttribute('data-input')
      if (input) plug(input, d.end)
    }
    setHeld(null)
  }

  const faces = (jack: string) => facesOf(jacks.get(jack)!.plate)
  const pickedInput = held?.from === 'input' ? held.end : null
  const pickedJack = held?.from === 'jack' ? held.end : null
  const looseIn = pickedInput && mouse ? inputs.get(pickedInput) : undefined
  const looseJack = pickedJack && mouse ? jacks.get(pickedJack) : undefined
  return (
    <svg ref={svg} role="group" aria-label={t('stage.view')} viewBox={`0 0 ${layout.width} ${layout.height}`} preserveAspectRatio="xMidYMin meet"
      className={`h-full w-full select-none ${held ? 'cursor-crosshair' : ''}`} style={{ background: 'var(--stage-bg)' }}
      onPointerMove={onMove} onPointerUp={onUp}
      onClick={() => { if (swallow.current) { swallow.current = false; return } setHeld(null) }}>
      <Areas layout={layout} />
      {layout.plates.map((p) => <JackPlate key={p.deviceId} plate={p} used={used} picked={pickedJack} describe={(end) => outputLabel(ws, end)}
        onJack={onJack} onJackDown={onJackDown} />)}
      {layout.cards.map((c) => (
        <SpeakerCard key={c.deviceId} card={c} heard={isHeard(ws, c.deviceId)} hot={c.inputs.some((i) => hot.has(i.end))} plugged={plugged} picked={pickedInput}
          onListen={(id) => edit((w) => toggleListen(w, id))}
          onRename={(id, name) => edit((w) => renameDevice(w, id, name))}
          onRemove={isFixed(ws.devices.find((d) => d.id === c.deviceId)!) ? null : (id) => edit((w) => removeStageItem(w, id))}
          onInput={onInput} onInputDown={onInputDown} />
      ))}
      <g pointerEvents="none">
        {cables.map((c) => {
          const from = inputs.get(c.to)!
          const to = jacks.get(c.from)!.at
          const color = cableColor(from.card.kind)
          return (
            <g key={c.to} data-cable={c.to} data-hot={hot.has(c.to) ? '' : undefined}>
              <path d={cablePath(from.at, to, faces(c.from))} fill="none" stroke={color} strokeWidth={7} strokeLinecap="round" opacity={hot.has(c.to) ? 1 : 0.8} />
              <circle cx={from.at.x} cy={from.at.y} r={11} fill={color} stroke="var(--stage-plug-edge)" strokeWidth={3} />
              <circle cx={to.x} cy={to.y} r={13} fill={color} stroke="var(--stage-plug-edge)" strokeWidth={3} />
            </g>
          )
        })}
        {looseIn && mouse && (
          <g data-loose="">
            <path d={cablePath(looseIn.at, mouse, 'none')} fill="none" stroke={cableColor(looseIn.card.kind)} strokeWidth={7} strokeLinecap="round" />
            <circle cx={mouse.x} cy={mouse.y} r={13} fill={cableColor(looseIn.card.kind)} stroke="var(--stage-plug-edge)" strokeWidth={3} />
          </g>
        )}
        {looseJack && mouse && (
          <g data-loose="">
            <path d={cablePath(mouse, looseJack.at, facesOf(looseJack.plate))} fill="none" stroke="var(--stage-pick)" strokeWidth={7} strokeLinecap="round" />
            <circle cx={mouse.x} cy={mouse.y} r={11} fill="var(--stage-pick)" stroke="var(--stage-plug-edge)" strokeWidth={3} />
          </g>
        )}
      </g>
    </svg>
  )
}
