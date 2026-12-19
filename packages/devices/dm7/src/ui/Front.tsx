// DM7 seen from the operator's seat (OM p14, RM p34-36). Mert (19 Dec 2026): exactly like the photo and
// fully working, so the panel is the front photo itself (foto-on.jpg 4000 px, product box x 333…3669,
// y 951…3051 at 2× the 1668 × 1050 canvas, studio white made transparent, fader caps removed) and every
// physical control is laid over it: keys as on/off sprites cut from the same photo, fader caps that drag,
// knobs that turn (wheel or vertical drag). The deck is a plane seen in perspective: a strip's centre
// line runs through the vanishing point (XV, YV) (measured: CUE row y 608 → cap row y 708).

import { useRef, useState, useSyncExternalStore, type PointerEvent as RPointerEvent, type WheelEvent as RWheelEvent } from 'react'
import { produce, type Draft } from 'immer'
import { dm7Live } from '../live'
import { syncLinks } from '../model/chjob'
import { DM7_CANVAS as C } from '../layout'
import { createDm7State, GAIN_MAX, GAIN_MIN, OFF_DB, type Dm7State } from '../model/state'
import { OverviewScreen, SelectedScreen, UtilityScreen } from './Screens'
import { turnTt } from './screen/touch'
import capUrl from './img/cap.webp'
import cueOffUrl from './img/cue-off.webp'
import dkeyOffUrl from './img/dkey-off.webp'
import dkeyOnUrl from './img/dkey-on.webp'
import keyOffUrl from './img/key-off.webp'
import keyOnUrl from './img/key-on.webp'
import onOnUrl from './img/on-on.webp'
import selOffUrl from './img/sel-off.webp'
import selOnUrl from './img/sel-on.webp'
import topUrl from './img/top.webp'

export interface Dm7FrontProps {
  label: string
  state?: Dm7State
  onStateChange?: (state: Dm7State) => void
}

const XV = 961.3
const YV = -3115
/** x of a strip's centre line at height y; xb is its x on the CUE row (y 608). */
const P = (xb: number, y: number) => XV + ((xb - XV) * (y - YV)) / (608 - YV)
const LEFT = [161.0, 202.5, 244.0, 286.0, 327.5, 369.0, 411.0, 452.5, 494.0, 536.0, 577.5, 619.0]
const CENTRE = [779.0, 821.0, 862.0, 904.0, 946.0, 987.0, 1029.0, 1070.5, 1112.0, 1154.0, 1195.5, 1237.0]
const RIGHT = [1395.0, 1436.0, 1478.0, 1520.0]
const Y = { knob: 532, sel: 581.5, cue: 606.5, on: 634, top: 689, bottom: 856 }

/** The fader scale printed beside every slot: dB → y of the mark (front photo). The cap's centre sits 4.5 above. */
const SCALE: [number, number][] = [
  [10, 698.5], [5, 715.5], [0, 733.5], [-5, 751.5], [-10, 769], [-20, 785.5],
  [-30, 803], [-40, 820.5], [-50, 830], [-60, 838.5], [OFF_DB, 846.5],
]

export function faderY(db: number): number {
  if (db >= 10) return SCALE[0][1]
  for (let i = 1; i < SCALE.length; i++) {
    const [d1, y1] = SCALE[i]
    const [d0, y0] = SCALE[i - 1]
    if (db >= d1) return y1 + ((db - d1) / (d0 - d1)) * (y0 - y1)
  }
  return SCALE[SCALE.length - 1][1]
}

export function faderDb(y: number): number {
  if (y <= SCALE[0][1]) return 10
  for (let i = 1; i < SCALE.length; i++) {
    const [d1, y1] = SCALE[i]
    const [d0, y0] = SCALE[i - 1]
    if (y <= y1) return i === SCALE.length - 1 && y > (y0 + y1) / 2 ? OFF_DB : Math.round((d0 + ((y - y0) / (y1 - y0)) * (d1 - d0)) * 10) / 10
  }
  return OFF_DB
}

/** svg units per client pixel of the panel (the panel may be scaled; jsdom has no layout: 1). */
function unit(el: Element): number {
  const svg = el.closest('svg')
  const h = svg?.getBoundingClientRect().height ?? 0
  return h > 0 ? C.height / h : 1
}
function svgY(el: Element, clientY: number): number {
  const svg = el.closest('svg')
  const top = svg?.getBoundingClientRect().top ?? 0
  return (clientY - top) * unit(el)
}

/** A key: the photo's lit or unlit key, and a click area. */
function Key({ id, x, y, w, h, on, onUrl, offUrl, onClick, onDown, onUp }: {
  id: string; x: number; y: number; w: number; h: number; on: boolean; onUrl: string; offUrl?: string
  onClick?: () => void; onDown?: () => void; onUp?: () => void
}) {
  const href = on ? onUrl : offUrl
  return (
    <g data-key={id} className={`dm7-key${on ? ' is-on' : ''}`} role="button" onClick={onClick} onPointerDown={onDown} onPointerUp={onUp} onPointerLeave={onUp}>
      {href ? <image href={href} x={x - w / 2} y={y - h / 2} width={w} height={h} /> : !on && <rect x={x - w / 2 + 1} y={y - h / 2 + 1} width={w - 2} height={h - 2} rx={1.5} className="dm7-on-off" />}
      <rect x={x - w / 2} y={y - h / 2} width={w} height={h} className="dm7-hitbox" />
    </g>
  )
}

/** An endless encoder: wheel detents or vertical drag (4 px per step). */
function Knob({ id, x, y, r, onTurn }: { id: string; x: number; y: number; r: number; onTurn: (steps: number) => void }) {
  const drag = useRef<{ y: number; rest: number } | null>(null)
  const wheel = (e: RWheelEvent) => onTurn(e.deltaY < 0 ? 1 : -1)
  const down = (e: RPointerEvent) => {
    drag.current = { y: e.clientY, rest: 0 }
    ;(e.target as Element).setPointerCapture?.(e.pointerId)
  }
  const move = (e: RPointerEvent) => {
    const d = drag.current
    if (!d) return
    const px = (d.y - e.clientY) * unit(e.target as Element) + d.rest
    const steps = Math.trunc(px / 4)
    if (steps) onTurn(steps)
    drag.current = { y: e.clientY, rest: px - steps * 4 }
  }
  return (
    <circle data-knob={id} cx={x} cy={y} r={r} className="dm7-knob-hit" onWheel={wheel} onPointerDown={down} onPointerMove={move}
      onPointerUp={() => (drag.current = null)} />
  )
}

/** A fader: the photo's cap on the slot, dragged along it (click on the slot jumps there). */
function Fader({ id, xb, db, onChange }: { id: string; xb: number; db: number; onChange?: (db: number) => void }) {
  const active = useRef(false)
  const set = (e: RPointerEvent) => onChange?.(faderDb(svgY(e.target as Element, e.clientY)))
  const y = faderY(db) - 4.5
  const x = P(xb, y)
  return (
    <g data-fader={id} className="dm7-fader"
      onPointerDown={(e) => { active.current = true; (e.target as Element).setPointerCapture?.(e.pointerId); set(e) }}
      onPointerMove={(e) => active.current && set(e)}
      onPointerUp={() => (active.current = false)}>
      <path d={`M${P(xb, Y.top) - 13} ${Y.top} L${P(xb, Y.top) + 13} ${Y.top} L${P(xb, Y.bottom) + 13} ${Y.bottom} L${P(xb, Y.bottom) - 13} ${Y.bottom} Z`} className="dm7-hitbox" />
      <image href={capUrl} x={x - 13.5} y={y - 23} width={27} height={46} className="dm7-cap" />
    </g>
  )
}

interface StripModel { selected: boolean; on: boolean; db: number; cued: boolean; select?: () => void; toggleOn: () => void; cue?: () => void; setDb: (db: number) => void; turn?: (n: number) => void }

export function Dm7Front({ label, state: given, onStateChange }: Dm7FrontProps) {
  const [own, setOwn] = useState(createDm7State)
  const [shift, setShift] = useState(false)
  const state = given ?? own
  // the latest state, also for edits that come later (scene fades) or twice before a render
  const latest = useRef(state)
  latest.current = state
  const set = (edited: Dm7State) => {
    const next = syncLinks(latest.current, edited)
    latest.current = next
    if (!given) setOwn(next)
    onStateChange?.(next)
  }
  const edit = (fn: (d: Draft<Dm7State>) => void) => set(produce(latest.current, fn))
  // Rio UNIT IDs on the Dante network, for what the PATCH screen names (DANTE n or OMNI n)
  const units = useSyncExternalStore(dm7Live.subscribe, () => dm7Live.getState().units)
  const ui = state.ui
  const clampGain = (g: number) => Math.min(GAIN_MAX, Math.max(GAIN_MIN, g))

  /** What a strip of the left (0) or centre (1) bay controls under the current FADER BANK. */
  const strip = (bay: 0 | 1, i: number): StripModel => {
    if (ui.bank === 1 || ui.bank === 2) {
      const n = bay * 12 + i
      const list = ui.bank === 1 ? 'mixes' : 'dcas'
      const b = state[list][n]
      return {
        selected: false, on: !b.mute, db: b.fader, cued: false,
        toggleOn: () => edit((d) => { d[list][n].mute = !d[list][n].mute }),
        setDb: (db) => edit((d) => { d[list][n].fader = db }),
      }
    }
    const ch = Math.min(119, 12 * (bay ? ui.layerC : ui.layerL) + i)
    const c = state.channels[ch]
    const sof = ui.sof >= 0 ? c.sends[ui.sof] : null
    return {
      selected: ui.selected === ch, cued: ui.cue === ch,
      on: sof ? sof.on : !c.mute, db: sof ? sof.level : c.fader,
      select: () => edit((d) => { d.ui.selected = ch }),
      cue: () => edit((d) => { d.ui.cue = d.ui.cue === ch ? -1 : ch }),
      toggleOn: () => edit((d) => { if (sof) d.channels[ch].sends[ui.sof].on = !sof.on; else d.channels[ch].mute = !c.mute }),
      setDb: (db) => edit((d) => { if (sof) d.channels[ch].sends[ui.sof].level = db; else d.channels[ch].fader = db }),
      turn: (n) => edit((d) => {
        const t = d.channels[ch]
        if (ui.encoder === 'pan') t.pan = Math.max(-63, Math.min(63, t.pan + n))
        else t.gain = clampGain(t.gain + n)
      }),
    }
  }
  const right: StripModel[] = [
    { selected: false, cued: false, on: !state.mixes[0].mute, db: state.mixes[0].fader, toggleOn: () => edit((d) => { d.mixes[0].mute = !d.mixes[0].mute }), setDb: (db) => edit((d) => { d.mixes[0].fader = db }) },
    { selected: false, cued: false, on: true, db: state.monitor.level, toggleOn: () => {}, setDb: (db) => edit((d) => { d.monitor.level = Math.min(10, db) }) },
    { selected: false, cued: false, on: !state.stereo.mute, db: state.stereo.fader, toggleOn: () => edit((d) => { d.stereo.mute = !d.stereo.mute }), setDb: (db) => edit((d) => { d.stereo.fader = db }) },
    { selected: false, cued: false, on: !state.mono.mute, db: state.mono.fader, toggleOn: () => edit((d) => { d.mono.mute = !d.mono.mute }), setDb: (db) => edit((d) => { d.mono.fader = db }) },
  ]

  const drawStrip = (id: string, xb: number, m: StripModel) => (
    <g key={id}>
      <Knob id={id} x={P(xb, Y.knob)} y={Y.knob} r={15} onTurn={(n) => m.turn?.(n)} />
      <Key id={`sel-${id}`} x={P(xb, Y.sel)} y={Y.sel} w={32} h={17} on={m.selected} onUrl={selOnUrl} offUrl={selOffUrl} onClick={m.select} />
      <Key id={`cue-${id}`} x={P(xb, Y.cue)} y={Y.cue} w={25} h={15} on={m.cued} onUrl={cueOffUrl} offUrl={cueOffUrl} onClick={m.cue} />
      {m.cued && <rect x={P(xb, Y.cue) - 9.5} y={Y.cue - 5.5} width={19} height={11} rx={1} className="dm7-cue-lit" pointerEvents="none" />}
      <Key id={`on-${id}`} x={P(xb, Y.on)} y={Y.on} w={33} h={18} on={m.on} onUrl={onOnUrl} onClick={m.toggleOn} />
      <Fader id={id} xb={xb} db={m.db} onChange={m.setDb} />
    </g>
  )

  const bankKeys = (x: number, side: 'l' | 'r') => {
    const sq = (name: string, y: number, on: boolean, onClick: () => void) => (
      <Key key={name} id={name.startsWith('bank') ? name : `${name}-${side}`} x={x} y={y} w={27} h={19} on={on} onUrl={keyOnUrl} offUrl={keyOffUrl} onClick={onClick} />
    )
    return (
      <g>
        {sq('home', 150, false, () => edit((d) => { d.ui.screen = 'home'; d.ui.menu = false }))}
        {(['in', 'out', 'dca', 'custom'] as const).map((b, k) =>
          sq(`bank-${side}-${b}`, [207.5, 242.5, 276, 310][k], ui.bank === k, () => edit((d) => { d.ui.bank = k })),
        )}
        {sq('sof', 360, ui.sof >= 0, () => edit((d) => { d.ui.sof = d.ui.sof >= 0 ? -1 : 0 }))}
        {sq('encoder', 411.5, ui.encoder === 'pan', () => edit((d) => { d.ui.encoder = d.ui.encoder === 'pan' ? 'gain' : 'pan' }))}
      </g>
    )
  }

  const dk = (id: string, x: number, y: number, on: boolean, onClick?: () => void, onDown?: () => void, onUp?: () => void) => (
    <Key key={id} id={id} x={x} y={y} w={28} h={17} on={on} onUrl={dkeyOnUrl} offUrl={dkeyOffUrl} onClick={onClick} onDown={onDown} onUp={onUp} />
  )
  /** USER DEFINED KEYS 1-6 of the centre section: IN 1-12, 13-24, 25-36, 37-48, 49-60 and 61-120 (pages 12 on per press). */
  const layerKey = (k: number) => edit((d) => {
    d.ui.bank = 0
    if (k === 5) d.ui.layerC = ui.layerC >= 5 && ui.layerC < 9 ? ui.layerC + 1 : 5
    else if (k % 2) d.ui.layerC = k
    else d.ui.layerL = k
  })
  const layerOn = (k: number) => ui.bank !== 1 && ui.bank !== 2 && (k === 5 ? ui.layerC >= 5 : (k % 2 ? ui.layerC : ui.layerL) === k)
  /** TOUCH AND TURN turns the screen field touched last (ui.tt; gain by default). */
  const ttTurn = (n: number) => edit((d) => turnTt(d, n))

  return (
    <svg className="dm7-root" width={C.width} height={C.height} viewBox={`0 0 ${C.width} ${C.height}`} role="img" aria-label={`${label} · DM7`}>
      <image href={topUrl} x={0} y={0} width={C.width} height={C.height} preserveAspectRatio="none" />
      {LEFT.map((xb, i) => drawStrip(`l-${i + 1}`, xb, strip(0, i)))}
      {CENTRE.map((xb, i) => drawStrip(`c-${i + 1}`, xb, strip(1, i)))}
      {RIGHT.map((xb, i) => drawStrip(`r-${i + 1}`, xb, right[i]))}
      {bankKeys(692.5, 'l')}
      {bankKeys(1299, 'r')}
      {/* centre section: TOUCH AND TURN, SHIFT, USER DEFINED KEYS (layers 1-12 … 61-120) */}
      <Knob id="tt-l" x={690} y={532.5} r={20} onTurn={ttTurn} />
      {dk('shift-l', 690, 571, shift, undefined, () => setShift(true), () => setShift(false))}
      {dk('udkbank-l', 687.5, 602.5, true)}
      {[[665, 681.5], [704, 681.5], [662.5, 772.5], [702.5, 772.5], [658.5, 866], [700, 866]].map(([x, y], k) => {
        return dk(`udk-l-${k + 1}`, x, y, layerOn(k), () => layerKey(k))
      })}
      {/* right section: user keys as on the photo (SENDS ON FADER MIX 1/2, TALKBACK, MUTE 1, SCENE DEC/INC) */}
      <Knob id="tt-r" x={1297.5} y={525} r={20} onTurn={ttTurn} />
      {dk('shift-r', 1300, 571, shift, undefined, () => setShift(true), () => setShift(false))}
      {dk('udkbank-r', 1305, 602.5, false)}
      {dk('udk-r-1', 1291, 681.5, ui.sof === 0, () => edit((d) => { d.ui.sof = d.ui.sof === 0 ? -1 : 0 }))}
      {dk('udk-r-2', 1332.5, 681.5, ui.sof === 1, () => edit((d) => { d.ui.sof = d.ui.sof === 1 ? -1 : 1 }))}
      {dk('udk-r-3', 1292.5, 772.5, ui.talkback, () => edit((d) => { d.ui.talkback = !d.ui.talkback }))}
      {dk('udk-r-4', 1341, 772.5, state.muteGroups[0], () => edit((d) => { d.muteGroups[0] = !d.muteGroups[0] }))}
      {dk('udk-r-5', 1296, 866, false, () => edit((d) => { d.ui.scene = Math.max(0, d.ui.scene - 1) }))}
      {dk('udk-r-6', 1350, 866, false, () => edit((d) => { d.ui.scene = Math.min(300, d.ui.scene + 1) }))}
      <OverviewScreen x={140.5} y={132} state={state} edit={edit} />
      <g transform="translate(748.5 132) scale(0.9952 1)">
        <SelectedScreen x={0} y={0} state={state} units={units} edit={edit} />
      </g>
      <UtilityScreen x={1357.5} y={158.5} state={state} edit={edit} />
    </svg>
  )
}
