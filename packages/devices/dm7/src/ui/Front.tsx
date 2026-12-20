// The DM7's front (OM p14, RM p34-36), drawn and fully working: Body.tsx draws the console seen from straight
// above like the CL5 and the X32 (Mert, 19 Dec 2026), here go the parts that move: keys (lit or not), fader
// caps that drag, knobs that turn (wheel or vertical drag), and the three live touch screens (Screens.tsx).

import { useRef, useState, useSyncExternalStore, type PointerEvent as RPointerEvent, type WheelEvent as RWheelEvent } from 'react'
import { produce, type Draft } from 'immer'
import { dm7Live } from '../live'
import { syncChPairs, selTempLink, syncLinks, syncTempLink, togglePair } from '../model/chjob'
import { syncPairs } from '../model/pairs'
import { cuedOut, toggleCueChannel, toggleCueOut } from '../model/cue'
import { dawOf, pressDcaDaw } from '../model/dawRemote'
import { bankOf, pressBank, pressEncoderMode, pressHome, pressSendsOnFader, stepScene, turnBayEncoder, viewOf, type Bay } from '../model/panel'
import { EncoderModeScreen, SendsOnFaderScreen } from './screen/PanelPages'
import { DM7_CANVAS as C } from '../layout'
import { createDm7State, OFF_DB, type Dm7State } from '../model/state'
import { OverviewScreen, SelectedScreen, UtilityScreen } from './Screens'
import { assignAssist } from '../model/assist'
import { turnTt } from './screen/touch'
import { Body, CENTRE, dy, LEFT, P, RIGHT, UDK_KEY_DY, UDK_ROWS, Y } from './Body'

export interface Dm7FrontProps {
  label: string
  state?: Dm7State
  onStateChange?: (state: Dm7State) => void
}


/** The fader scale printed beside every slot: dB → y of the mark (measured on the front photo, deck heights through `dy`). The cap's centre line sits on it. */
const SCALE: [number, number][] = ([
  [10, 698.5], [5, 715.5], [0, 733.5], [-5, 751.5], [-10, 769], [-20, 785.5],
  [-30, 803], [-40, 820.5], [-50, 830], [-60, 838.5], [OFF_DB, 846.5],
] as [number, number][]).map(([db, y]) => [db, dy(y)])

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

type KeyKind = 'sel' | 'cue' | 'on' | 'sq' | 'dk'
const KEY_TEXT: Record<KeyKind, string> = { sel: 'SEL', cue: 'CUE', on: 'ON', sq: '', dk: '' }

/** A key as drawn on the panel: black well, keycap (lit or not), printing or the small LED window. */
function Key({ id, kind, x, y, w, h, on, onClick, onDown, onUp }: {
  id: string; kind: KeyKind; x: number; y: number; w: number; h: number; on: boolean
  onClick?: () => void; onDown?: () => void; onUp?: () => void
}) {
  const t = KEY_TEXT[kind]
  return (
    <g data-key={id} className={`dm7-key dm7-key-${kind}${on ? ' is-on' : ''}`} role="button" onClick={onClick} onPointerDown={onDown} onPointerUp={onUp} onPointerLeave={onUp}>
      {kind === 'on' && <ellipse cx={x} cy={y + h / 2 + 3} rx={w * 0.62} ry={8} className="dm7-key-glow" />}
      <rect x={x - w / 2} y={y - h / 2} width={w} height={h} rx={2} className="dm7-key-well" />
      <rect x={x - w / 2 + 2.5} y={y - h / 2 + 2} width={w - 5} height={h - 4.5} rx={1.2} className="dm7-key-cap" />
      <rect x={x - w / 2 + 2.5} y={y + h / 2 - 4.5} width={w - 5} height={2} className="dm7-key-side" />
      {t ? <text x={x} y={y + (kind === 'cue' ? 1.6 : 2.4)} className="dm7-key-text">{t}</text>
        : <rect x={x - 3} y={y - 3.5} width={6} height={5} rx={0.6} className="dm7-key-led" />}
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

/** Mouse wheel / touchpad: a 100 px notch moves the cap 15 % of its travel (as the CL5's 1.5 steps a px). */
const FADER_WHEEL = 0.0015
/**
 * A fader, held only by its cap as on the CL5 (Mert, 10 Dec 2026): a press on the slot does nothing (no
 * jump), the cap follows the pointer from where it was taken (SHIFT: fine, 1/5), the wheel moves it only
 * over the cap, and the slot lets touch gestures through so a zoomed view pans over it.
 */
function Fader({ id, xb, db, onChange, red = false }: { id: string; xb: number; db: number; onChange?: (db: number) => void; red?: boolean }) {
  const drag = useRef<{ y: number; from: number } | null>(null)
  const y = faderY(db)
  const x = P(xb, y)
  const travel = Y.bottom - Y.top
  const moveTo = (to: number) => onChange?.(faderDb(Math.min(Y.bottom, Math.max(Y.top, to))))
  return (
    <g data-fader={id} className="dm7-fader">
      <path d={`M${P(xb, Y.top) - 13} ${Y.top} L${P(xb, Y.top) + 13} ${Y.top} L${P(xb, Y.bottom) + 13} ${Y.bottom} L${P(xb, Y.bottom) - 13} ${Y.bottom} Z`} className="dm7-hitbox" />
      <path data-fader-cap={id} d={`M${x - 14} ${y - 22} H${x + 14} V${y + 22} H${x - 14} Z`} className="dm7-cap-hit" data-wheel=""
        onPointerDown={(e) => {
          if (e.button !== 0) return
          e.stopPropagation()
          ;(e.target as Element).setPointerCapture?.(e.pointerId)
          drag.current = { y: e.clientY, from: y }
        }}
        onPointerMove={(e) => {
          const d = drag.current
          if (!d) return
          moveTo(d.from + (e.clientY - d.y) * unit(e.target as Element) * (e.shiftKey ? 0.2 : 1))
        }}
        onPointerUp={() => (drag.current = null)}
        onPointerCancel={() => (drag.current = null)}
        onLostPointerCapture={() => (drag.current = null)}
        onWheel={(e) => {
          const px = e.deltaMode === 1 ? e.deltaY * 33 : e.deltaMode === 2 ? e.deltaY * 800 : e.deltaY
          moveTo(y + px * FADER_WHEEL * travel * (e.shiftKey ? 0.2 : 1))
        }} />
      {/* the cap from above (top photo): silver, scooped at both ends, a line across its middle (red on A-D) */}
      <g className="dm7-cap" transform={`translate(${x} ${y})`}>
        <path d="M-13.5 -20 Q0 -15 13.5 -20 V20 Q0 15 -13.5 20 Z" className="dm7-cap-shadow" transform="translate(1.5 2)" />
        <path d="M-12.5 -21 Q0 -15.5 12.5 -21 V21 Q0 15.5 -12.5 21 Z" className="dm7-cap-top" />
        <path d="M-12.5 -21 Q0 -15.5 12.5 -21 V-14 Q0 -9 -12.5 -14 Z" className="dm7-cap-end" />
        <path d="M-12.5 21 Q0 15.5 12.5 21 V14 Q0 9 -12.5 14 Z" className="dm7-cap-end" />
        <rect x={-12.5} y={-1.1} width={25} height={2.2} className={red ? 'dm7-cap-red' : 'dm7-cap-line'} />
      </g>
    </g>
  )
}

interface StripModel { selected: boolean; on: boolean; db: number; cued: boolean; select?: () => void; ch?: number; toggleOn: () => void; cue?: () => void; setDb: (db: number) => void; turn?: (n: number) => void }

export function Dm7Front({ label, state: given, onStateChange }: Dm7FrontProps) {
  const [own, setOwn] = useState(createDm7State)
  const [shift, setShift] = useState(false)
  /** The channel whose [SEL] is held down (CHANNEL PAIR shortcut). */
  const selHeld = useRef<number | null>(null)
  const state = given ?? own
  // the latest state, also for edits that come later (scene fades) or twice before a render
  const latest = useRef(state)
  latest.current = state
  const set = (edited: Dm7State) => {
    const next = syncPairs(latest.current, syncChPairs(latest.current, syncTempLink(latest.current, syncLinks(latest.current, edited))))
    latest.current = next
    if (!given) setOwn(next)
    onStateChange?.(next)
  }
  const edit = (fn: (d: Draft<Dm7State>) => void) => set(produce(latest.current, fn))
  // Rio UNIT IDs on the Dante network, for what the PATCH screen names (DANTE n or OMNI n)
  const units = useSyncExternalStore(dm7Live.subscribe, () => dm7Live.getState().units)
  const ui = state.ui

  /** What a strip of the left (0) or centre (1) bay controls under the current FADER BANK. */
  const strip = (bay: Bay, i: number): StripModel => {
    const bank = bankOf(state, bay)
    const daw = bank === 2 ? dawOf(state, bay) : -1
    if (daw >= 0) {
      // DAW REMOTE: the strip is a DAW track (fader, mute on [ON], solo on [CUE])
      const n = daw + i
      const t = state.daw.tracks[n]
      return {
        selected: false, select: () => {}, on: !t.mute, db: t.fader, cued: t.solo,
        cue: () => edit((d) => { d.daw.tracks[n].solo = !t.solo }),
        toggleOn: () => edit((d) => { d.daw.tracks[n].mute = !t.mute }),
        setDb: (db) => edit((d) => { d.daw.tracks[n].fader = Math.min(6, db) }),
      }
    }
    if (bank === 1 || bank === 2) {
      const n = bay * 12 + i
      const list = bank === 1 ? 'mixes' : 'dcas'
      const b = state[list][n]
      const cueId = `${bank === 1 ? 'mix' : 'dca'} ${n + 1}`
      return {
        selected: ui.selOut === cueId, select: () => edit((d) => { d.ui.selOut = cueId }),
        on: !b.mute, db: b.fader, cued: cuedOut(state, cueId),
        cue: () => edit((d) => toggleCueOut(d, cueId)),
        toggleOn: () => edit((d) => { d[list][n].mute = !d[list][n].mute }),
        setDb: (db) => edit((d) => { d[list][n].fader = db }),
      }
    }
    const ch = Math.min(119, 12 * (bay ? ui.layerC : ui.layerL) + i)
    const c = state.channels[ch]
    const sof = ui.sof >= 0 ? c.sends[ui.sof] : null
    return {
      selected: !ui.selOut && ui.selected === ch, cued: ui.cue === ch,
      on: sof ? sof.on : !c.mute, db: sof ? sof.level : c.fader,
      ch,
      select: () => {
        // [SEL] held on a channel, [SEL] of its neighbour pressed: CHANNEL PAIR (made or undone)
        const h = selHeld.current
        if (h !== null && h !== ch) return edit((d) => { if (!togglePair(d, h, ch)) { d.ui.selected = ch; d.ui.selOut = '' } })
        edit((d) => {
          // [SHIFT] + [SEL]: temporary link (RM p.342); a plain [SEL] ends it
          selTempLink(d, ch, shift)
          d.ui.selected = ch
          d.ui.selOut = ''
          // ASSIST › HA with Set by SEL on: [SEL] assigns or releases the channel (RM ASSIST screen)
          if (d.assist.bySel && d.ui.util === 'assist') assignAssist(d, ch)
        })
      },
      cue: () => edit((d) => toggleCueChannel(d, ch)),
      toggleOn: () => edit((d) => { if (sof) d.channels[ch].sends[ui.sof].on = !sof.on; else d.channels[ch].mute = !c.mute }),
      setDb: (db) => edit((d) => { if (sof) d.channels[ch].sends[ui.sof].level = db; else d.channels[ch].fader = db }),
      turn: (n) => edit((d) => turnBayEncoder(d, ch, n, turnTt)),
    }
  }
  // Main section A-D. RM Part Names (Main Section): "By default, STEREO A and STEREO B are assigned to channel C and D";
  // Yamaha does not publish A and B's factory assignment (RM, OM, Special Key Commands List V1.6), so A = MIX 1, B = MONITOR stay.
  const right: StripModel[] = [
    { selected: ui.selOut === 'mix 1', select: () => edit((d) => { d.ui.selOut = 'mix 1' }), cued: cuedOut(state, 'mix 1'), cue: () => edit((d) => toggleCueOut(d, 'mix 1')), on: !state.mixes[0].mute, db: state.mixes[0].fader, toggleOn: () => edit((d) => { d.mixes[0].mute = !d.mixes[0].mute }), setDb: (db) => edit((d) => { d.mixes[0].fader = db }) },
    { selected: false, cued: cuedOut(state, 'mon'), cue: () => edit((d) => toggleCueOut(d, 'mon')), on: state.monitor.out, db: state.monitor.level, toggleOn: () => edit((d) => { d.monitor.out = !d.monitor.out }), setDb: (db) => edit((d) => { d.monitor.level = Math.min(10, db) }) },
    { selected: ui.selOut === 'st', select: () => edit((d) => { d.ui.selOut = 'st' }), cued: cuedOut(state, 'st'), cue: () => edit((d) => toggleCueOut(d, 'st')), on: !state.stereo.mute, db: state.stereo.fader, toggleOn: () => edit((d) => { d.stereo.mute = !d.stereo.mute }), setDb: (db) => edit((d) => { d.stereo.fader = db }) },
    { selected: ui.selOut === 'mono', select: () => edit((d) => { d.ui.selOut = 'mono' }), cued: cuedOut(state, 'mono'), cue: () => edit((d) => toggleCueOut(d, 'mono')), on: !state.mono.mute, db: state.mono.fader, toggleOn: () => edit((d) => { d.mono.mute = !d.mono.mute }), setDb: (db) => edit((d) => { d.mono.fader = db }) },
  ]

  const drawStrip = (id: string, xb: number, m: StripModel) => (
    <g key={id}>
      <Knob id={id} x={P(xb, Y.knob)} y={Y.knob} r={15} onTurn={(n) => m.turn?.(n)} />
      <Key id={`sel-${id}`} x={P(xb, Y.sel)} y={Y.sel} w={32} h={21} kind="sel" on={m.selected} onClick={m.select}
        onDown={m.ch === undefined ? undefined : () => { if (selHeld.current === null) selHeld.current = m.ch! }}
        onUp={m.ch === undefined ? undefined : () => { if (selHeld.current === m.ch) selHeld.current = null }} />
      <Key id={`cue-${id}`} x={P(xb, Y.cue)} y={Y.cue} w={25} h={17} kind="cue" on={m.cued} onClick={m.cue} />
      <Key id={`on-${id}`} x={P(xb, Y.on)} y={Y.on} w={34} h={22} kind="on" on={m.on} onClick={m.toggleOn} />
      <Fader id={id} xb={xb} db={m.db} onChange={m.setDb} red={id.startsWith('r-')} />
    </g>
  )

  /** The keys beside a bay's screen (Reference Manual, top panel b-e); side 'l' is bay L, 'r' bay C. */
  const bankKeys = (x: number, side: 'l' | 'r') => {
    const bay: Bay = side === 'l' ? 0 : 1
    const sq = (name: string, y: number, on: boolean, onClick: () => void) => (
      <Key key={name} id={name.startsWith('bank') ? name : `${name}-${side}`} x={x} y={y} w={27} h={19} kind="sq" on={on} onClick={onClick} />
    )
    return (
      <g>
        {sq('home', 150, false, () => edit((d) => pressHome(d, bay)))}
        {(['in', 'out', 'dca', 'custom'] as const).map((b, k) =>
          sq(`bank-${side}-${b}`, [207.5, 242.5, 276, 310][k], bankOf(state, bay) === k, () => edit((d) => (k === 2 ? pressDcaDaw(d, bay) : pressBank(d, bay, k)))),
        )}
        {sq('sof', 360, ui.sof >= 0, () => edit((d) => pressSendsOnFader(d, bay)))}
        {sq('encoder', 411.5, ui.encScreen === bay, () => edit((d) => pressEncoderMode(d, bay)))}
      </g>
    )
  }

  const dk = (id: string, x: number, y: number, on: boolean, onClick?: () => void, onDown?: () => void, onUp?: () => void) => (
    <Key key={id} id={id} x={x} y={y} w={28} h={17} kind="dk" on={on} onClick={onClick} onDown={onDown} onUp={onUp} />
  )
  /** USER DEFINED KEYS 1-6 of the centre section: IN 1-12, 13-24, 25-36, 37-48, 49-60 and 61-120 (pages 12 on per press). */
  const layerKey = (k: number) => edit((d) => {
    if (k % 2 || k === 5) d.ui.bankC = 0
    else d.ui.bank = 0
    if (k === 5) d.ui.layerC = ui.layerC >= 5 && ui.layerC < 9 ? ui.layerC + 1 : 5
    else if (k % 2) d.ui.layerC = k
    else d.ui.layerL = k
  })
  const layerOn = (k: number) => bankOf(state, k % 2 || k === 5 ? 1 : 0) === 0 && (k === 5 ? ui.layerC >= 5 : (k % 2 ? ui.layerC : ui.layerL) === k)
  /** TOUCH AND TURN turns the screen field touched last (ui.tt; gain by default). */
  const ttTurn = (n: number) => edit((d) => turnTt(d, n))

  return (
    <svg className="dm7-root" width={C.width} height={C.height} viewBox={`0 0 ${C.width} ${C.height}`} role="img" aria-label={`${label} · DM7`}>
      <defs>
        <linearGradient id="dm7-capg" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#9a9a9c" />
          <stop offset="0.25" stopColor="#ffffff" />
          <stop offset="0.75" stopColor="#ececed" />
          <stop offset="1" stopColor="#8e8e90" />
        </linearGradient>
        <linearGradient id="dm7-capf" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#7c7c7e" />
          <stop offset="0.45" stopColor="#c9c9cb" />
          <stop offset="0.55" stopColor="#e9e9ea" />
          <stop offset="1" stopColor="#6d6d6f" />
        </linearGradient>
      </defs>
      <Body />
      {LEFT.map((xb, i) => drawStrip(`l-${i + 1}`, xb, strip(0, i)))}
      {CENTRE.map((xb, i) => drawStrip(`c-${i + 1}`, xb, strip(1, i)))}
      {RIGHT.map((xb, i) => drawStrip(`r-${i + 1}`, xb, right[i]))}
      {bankKeys(692.5, 'l')}
      {bankKeys(1299, 'r')}
      {/* centre section: TOUCH AND TURN, SHIFT, USER DEFINED KEYS (layers 1-12 … 61-120) */}
      <Knob id="tt-l" x={689} y={dy(531)} r={20} onTurn={ttTurn} />
      {dk('shift-l', 689, dy(571), shift, undefined, () => setShift(true), () => setShift(false))}
      {dk('udkbank-l', 691, dy(594) + 10, true)}
      {[0, 1, 2, 3, 4, 5].map((k) => dk(`udk-l-${k + 1}`, k % 2 ? 705.5 : 666, UDK_ROWS[k >> 1] + UDK_KEY_DY, layerOn(k), () => layerKey(k)))}
      {/* right section: user keys as on the photo (SENDS ON FADER MIX 1/2, TALKBACK, MUTE 1, SCENE DEC/INC) */}
      <Knob id="tt-r" x={1302} y={dy(531)} r={20} onTurn={ttTurn} />
      {dk('shift-r', 1302, dy(571), shift, undefined, () => setShift(true), () => setShift(false))}
      {dk('udkbank-r', 1304, dy(594) + 10, false)}
      {dk('udk-r-1', 1291, UDK_ROWS[0] + UDK_KEY_DY, ui.sof === 0, () => edit((d) => { d.ui.sof = d.ui.sof === 0 ? -1 : 0 }))}
      {dk('udk-r-2', 1332.5, UDK_ROWS[0] + UDK_KEY_DY, ui.sof === 1, () => edit((d) => { d.ui.sof = d.ui.sof === 1 ? -1 : 1 }))}
      {dk('udk-r-3', 1291, UDK_ROWS[1] + UDK_KEY_DY, ui.talkback, () => edit((d) => { d.ui.talkback = !d.ui.talkback }))}
      {dk('udk-r-4', 1332.5, UDK_ROWS[1] + UDK_KEY_DY, state.muteGroups[0], () => edit((d) => { d.muteGroups[0] = !d.muteGroups[0] }))}
      {dk('udk-r-5', 1291, UDK_ROWS[2] + UDK_KEY_DY, false, () => edit((d) => stepScene(d, -1)))}
      {dk('udk-r-6', 1332.5, UDK_ROWS[2] + UDK_KEY_DY, false, () => edit((d) => stepScene(d, 1)))}
      {/* [HOME] toggles each bay's screen between OVERVIEW and SELECTED CHANNEL VIEW (the menus stay on bay C) */}
      {viewOf(state, 0) === 'selected'
        ? <SelectedScreen x={140.5} y={132} bay={0} state={state} units={units} edit={edit} />
        : <OverviewScreen x={140.5} y={132} bay={0} state={state} edit={edit} />}
      <g transform="translate(748.5 132) scale(0.9952 1)">
        {viewOf(state, 1) === 'overview'
          ? <OverviewScreen x={0} y={0} bay={1} state={state} edit={edit} />
          : <SelectedScreen x={0} y={0} bay={1} menus state={state} units={units} edit={edit} />}
      </g>
      {[0, 1].map((bay) => {
        const at = bay ? 'translate(748.5 132) scale(0.9952 1)' : 'translate(140.5 132)'
        if (ui.sofScreen === bay) return <g key={bay} transform={at}><SendsOnFaderScreen s={state} bay={bay as Bay} edit={edit} /></g>
        if (ui.encScreen === bay) return <g key={bay} transform={at}><EncoderModeScreen s={state} edit={edit} onClose={() => edit((d) => { d.ui.encScreen = -1 })} /></g>
        return null
      })}
      <UtilityScreen x={1357.5} y={158.5} state={state} edit={edit} shift={shift} />
    </svg>
  )
}
