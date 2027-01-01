// The PM7's front (OM p.63-72): the fixed drawing (Body.tsx) with everything that lights, turns, slides or
// shows a value on top, read from the state. Two touch screens: Screens.tsx.

import { useStore } from 'zustand'
import { pm7Usb } from '../recorder'
import { memo, useMemo, useRef, useState, type CSSProperties } from 'react'
import { PM7_CANVAS as C } from '../layout'
import { FrontEdge } from './FrontEdge'
import { ledsLit, type Pm7Meters } from '../meters'
import { cueLamp } from '../model/cue'
import { editable, faderKey, offsetOf, sendKey } from '../model/overlay'
import { dynPages, DYN_PARAMS, encoderParam, param, sendParam } from '../model/params'
import { geqLane } from '../model/rackMenu'
import { BAY_TAGS, knobTarget, laneEncoder, laneSend, laneStrip, scBus, scSend, shownFader } from '../model/panel'
import { sceneNo, sceneTitle } from '../model/scenes'
import { createPm7State, type Bank, type Pm7State, type Strip } from '../model/state'
import { hasSends, isChannel, isMuted, kindOf, laneIds, layerName, levelOf, numOf, stripOf } from '../model/strips'
import { udkLit } from '../model/udk'
import { Body, COLUMN_DU, EQ_ROWS, RANGE_Y, SEND_U, SEND_Y, UDK } from './Body'
import { colorOf } from './colors'
import { at, BAYS, faderY, MASTERS, U, X } from './geo'
import { DARK, DeckKnob, Defs, GreyKey, Key, L, Lcd, LcdName, litOf, MeterLeds, METER_CLASS, PanelKnob, Pointer, Ring, type Cap, type Lit } from './parts'
import { alone } from '../model/screen'
import { keySel, onBay } from '../model/selLink'
import { Popup } from './Popups'
import { DropList } from './windowParts'
import { LockScreen } from './System'
import { moved, OverviewScreen, ScreenDefs, SelectedScreen } from './Screens'
import { fmtDb, fmtMs, lcdFreq } from './format'
import { usePanel } from './usePanel'

export interface Pm7FrontProps {
  label: string
  state?: Pm7State
  onStateChange?: (state: Pm7State) => void
}

const Fader = memo(function Fader({ id, u, db, red }: { id: string; u: number; db: number; red: boolean }) {
  const y = faderY(db)
  return (
    <g data-fader={id} data-wheel="" className="pm7-fader" transform={at(X(u - 5.6, y), y)}>
      <use href="#pm7-fader-cap" />
      <path d="M-15.2 -7.5Q0 -6.4 15.2 -7.5" className={red ? 'pm7-fader-mark is-red' : 'pm7-fader-mark'} />
    </g>
  )
})

/** One lane's lights, knobs, name display and fader. `tag`, `num`: 'IN' and the number under the name (none on A and B). */
const LaneParts = memo(function LaneParts({ id, u, strip, name, color, tag, num, db, on, selected, temp, cue, safeR, safeM, iso, from, to, screenKnob }: {
  id: string; u: number; strip: string; name: string; color: string; tag: string; num: string; db: number; on: Lamp; selected: boolean; temp: boolean; cue: Lamp
  safeR: boolean; safeM: boolean; iso: boolean; screenKnob: boolean
} & Lit) {
  const x = (d: number, y: number) => X(u, y) + d
  const dot = (d: number, y: number, on: boolean, c: 'g' | 'r') => <circle cx={x(d, y)} cy={y} r={3.1} className={on ? `pm7-dot-${c}` : 'pm7-dot-off'} />
  return (
    <g data-strip={strip}>
      {screenKnob && <DeckKnob id={`screen-${id}`} x={x(-1, 803)} y={803} />}
      <Ring x={x(1, 846)} y={846.5} from={from} to={to} />
      <DeckKnob id={`encoder-${id}`} x={x(0, 872)} y={872} glow={to >= from} />
      <Key id={`fn-${id}`} x={x(0, 917)} y={917} w={31} h={20} face={6} />
      <Key id={`sel-${id}`} x={x(0, 956)} y={956} w={40} h={24} face={6.6} led="green" on={selected || temp} flash={temp} label="SEL" size={10.4} />
      <MeterLeds x={x(-14.6, 980)} y={980} colors={METER_CLASS} read={(m) => levelLeds(m, strip)} />
      <MeterLeds x={x(14.4, 998)} y={997.8} colors={DYN_CLASS} read={(m) => dynLit(m.dyn1[strip])} />
      <MeterLeds x={x(14.6, 1032)} y={1032.4} colors={DYN_CLASS} read={(m) => dynLit(m.dyn2[strip])} />
      <Key id={`on-${id}`} x={x(0, 1068)} y={1068} w={40} h={24} face={6} on={on !== ''} flash={on === 'flash'} label="ON" size={10.4} />
      <Lcd x={x(2.6, 1128)} y={1128} w={49} h={31} b={0} up>
        {strip && <LcdName x={0} y={num ? -0.6 : 0} s={12.6} max={45}>{name}</LcdName>}
        {num && <L x={-22.4} y={9.8} s={6.8} a="start" c="pm7-lcd-text is-small">{tag}</L>}
        {num && <L x={-3.4} y={9.8} s={6.8} a="end" c="pm7-lcd-text is-small">{num}</L>}
        {num && <L x={16.6} y={9.8} s={6.8} a="end" c="pm7-lcd-text is-small">{fmtDb(db)}</L>}
      </Lcd>
      <rect transform={at(x(2.8, 1153), 1153.2)} x={-19.2} y={-3} width={38.4} height={6} rx={0.8} fill={colorOf(color).led} />
      <Fader id={id} u={u} db={db} red={id[0] === 'm'} />
      {dot(-22, 1521.5, safeR, 'g')}
      {dot(-22, 1539.5, safeM, 'r')}
      {dot(-22, 1557, iso, 'r')}
      <Key id={`cue-${id}`} x={x(8, 1531)} y={1531} w={32} h={21} face={4.6} led="amber" on={cue !== ''} flash={cue === 'flash'} label="CUE" size={8.4} />
    </g>
  )
})
type Lamp = '' | 'on' | 'flash'
const DYN_CLASS = ['r', 'y', 'g']
/** Dynamics LEDs of a strip: red over yellow over green, as gain reduction deepens (0 … 3 lit). */
const dynLit = (gr: number | undefined) => (gr === undefined ? 0 : gr <= -10 ? 3 : gr <= -3 ? 2 : 1)

const BANK_KEYS: [string, Bank, number, number][] = [
  ['bank-in1', 'in1', 940, 1068], ['bank-in2', 'in2', 997, 1068], ['bank-mix', 'mix', 938.5, 1120], ['bank-mtx', 'mtx', 996, 1120],
  ['bank-dca', 'dca', 965.5, 1168], ['bank-c1', 'c1', 935, 1220.5], ['bank-c2', 'c2', 993, 1220.5],
]
/** Lines of the strip encoder's display: the function in use opens to the left box. */
const ENC_ROWS = [-7.4, -3, 1.4, 5.8, 10.2]
/** Keys and small displays right of a bay. `rolled`: a DCA is rolled out here, so no layer is lit. */
const ColumnParts = memo(function ColumnParts({ bay, bank, layer, names, view, sendKind, sendBank, enc, encText, sof, rolled }: {
  bay: 0 | 1 | 2; bank: Bank; layer: number; names: string; view: string; sendKind: string; sendBank: number; enc: number; encText: string; sof: boolean; rolled: boolean
}) {
  const du = COLUMN_DU[bay]
  const tag = 'lcr'[bay]
  const x = (px: number, y: number) => X(U(px, y) + du, y)
  const key = (id: string, px: number, y: number, w: number, h: number, face: number, on = false) => <Key key={id} id={`${id}-${tag}`} x={x(px, y)} y={y} w={w} h={h} face={face} led="green" on={on} />
  return (
    <g>
      {bay < 2 && (
        <g>
          <Key id={`view-${tag}`} x={x(996.5, 246)} y={246} w={42} h={24} face={3.6} led="green" on={view === 'selected'} />
          <RangeKeys u={997.8 + du} tag={tag} kind={sendKind} bank={sendBank} />
          <g data-knob={`touch-${tag}`} data-wheel="" className="pm7-knob"><use href="#pm7-touch" x={x(1008, 806)} y={806} /></g>
        </g>
      )}
      <Lcd x={x(945.5, 875)} y={875} w={45} h={29.5} b={5} up>
        <path d={`M-17.5 -10.5H8${ENC_ROWS.map((y, i) => (i === enc ? `V${y - 3.1}H17V${y}H8` : '')).join('')}V11H-17.5Z`} className="pm7-lcd-box" />
        <path d={ENC_ROWS.map((y, i) => (i === enc ? '' : `M10 ${y}H18`)).join('')} className="pm7-lcd-line is-dashed" />
        <L x={-16} y={1} s={6} a="start" c="pm7-lcd-text is-small">{encText}</L>
      </Lcd>
      {key('enc-up', 1007.5, 857, 31, 20, 5)}
      {key('enc-down', 1006.8, 892.5, 31, 20, 5)}
      <GreyKey id={`shift-${tag}`} x={x(943.5, 954)} y={954} w={43} h={35} />
      {key('sof', 941, 1010, 40, 24, 6, sof)}
      {BANK_KEYS.map(([id, b, px, y]) => key(id, px, y, 41, 24, 6.6, b === bank))}
      {['a', 'b', 'c', 'd', 'e', 'f'].map((k, i) => key(`layer-${k}`, [996, 995, 993.7, 992.5, 991.5, 990.5][i], [1261, 1300, 1338, 1377, 1416, 1455][i], 32, 21, 5.4, i === layer && !rolled))}
      {[0, 1, 2].map((i) => {
        const [a, b] = [layerName(bank, i * 2, names.split('|')), layerName(bank, i * 2 + 1, names.split('|'))]
        const y = [1281, 1358.5, 1436][i]
        return (
          <Lcd key={y} x={x([933.5, 931.3, 929][i], y)} y={y} w={49} h={32} b={4.6} up>
            <L x={-21.4} y={-7.6} s={8.6} a="start" c="pm7-lcd-text is-bank">{a}</L>
            <path d="M-22 -0.4H22" className="pm7-lcd-line is-thick" />
            <L x={-21.4} y={7.4} s={8.6} a="start" c="pm7-lcd-text is-bank">{b}</L>
          </Lcd>
        )
      })}
      {key('home', 925, 1531, 32, 21, 5.4)}
    </g>
  )
})

function RangeKeys({ u, tag, kind, bank }: { u: number; tag: string; kind: string; bank: number }) {
  const k = (id: string, d: number, y: number, on: boolean) => <Key key={id} id={`${id}-${tag}`} x={X(u + d, y)} y={y} w={33} h={20} face={3.4} led="green" on={on} />
  return (
    <g>
      {k('range-mix', -23.8, 316.5, kind === 'mix')}
      {k('range-mtx', 22.8, 316.5, kind === 'mtx')}
      {RANGE_Y.map((y, i) => k(`range-${i + 1}`, 0.6, y, i === bank))}
    </g>
  )
}

/** Selected Channel: encoder ring and its knob; (x, y) is the coloured cap. */
function RingKnob({ id, x, y, cap, lit, rim }: { id: string; x: number; y: number; cap: Cap; lit: Lit; rim?: boolean }) {
  return (
    <>
      <Ring x={x - (x - 1812.5) * 0.0008} y={y - 48} from={lit.from} to={lit.to} rim={rim} />
      <PanelKnob id={id} x={x} y={y} cap={cap} glow={lit.to > lit.from} />
    </>
  )
}

const SelectedParts = memo(function SelectedParts({ strip, id, state }: { strip: Strip; id: string; state: Pm7State }) {
  const ch = isChannel(strip) ? strip : undefined
  const lit = (knob: string) => litOf(param(state, ...knobTarget(state, knob)))
  const edit = state.overlay.edit
  const fader = edit ? offsetOf(state, faderKey(id)) : strip.fader
  const cue = cueLamp(state, id)
  const muted = !edit && strip.on && isMuted(state, id)
  const first = state.ui.eqHigh && !ch ? 4 : 0
  const key = (name: string, x: number, y: number, on: boolean, led: 'green' | 'red' | 'amber' | 'blue' = 'red', label?: string) => (
    <Key key={name} id={`sc-${name}`} x={x} y={y} w={33} h={20} face={3.6} led={led} on={on} label={label} size={9.4} />
  )
  const toSt = 'toStereo' in strip ? (strip as Pm7State['channels'][number]).toStereo : [false, false]
  const sends = hasSends(strip) ? strip.sends : undefined
  const [d1, d2] = [strip.dyn[0], strip.dyn[1]]
  // rows top to bottom: bands 4, 3, 2, 1
  const eqRow = (i: number) => {
    const b = strip.eq.bands[first + 3 - i]
    const dy = EQ_ROWS[i]
    const x = (px: number, y: number) => X(U(px, 300), y + dy)
    return (
      <g key={i}>
        <RingKnob id={`eq-q-${4 - i}`} x={x(2400.6, 359.5)} y={359.5 + dy} cap="green" lit={lit(`eq-q-${4 - i}`)} />
        <RingKnob id={`eq-g-${4 - i}`} x={x(2533, 359.5)} y={359.5 + dy} cap="green" lit={lit(`eq-g-${4 - i}`)} rim />
        <PanelKnob id={`eq-f-${4 - i}`} x={x(2467, 373)} y={373 + dy} cap="green" />
        <Lcd x={x(2466.5, 300.5)} y={300.5 + dy} w={49} h={31} b={4}>
          <circle cx={-18.5} cy={-9.4} r={3.4} className="pm7-lcd-ring" />
          <L x={-18.5} y={-9.4} s={5.4} c="pm7-lcd-text is-small">{first + 4 - i}</L>
          <L x={2} y={-9.4} s={6.4}>{`Q=${b.q.toFixed(1)}`}</L>
          <rect x={-22} y={-4.6} width={44} height={9} className="pm7-lcd-sel" />
          <L x={20.5} y={0} s={8.4} a="end" c="pm7-lcd-text is-inv">{lcdFreq(b.freq)}</L>
          <L x={20.5} y={9.8} s={7} a="end">{b.bypass ? 'BYPASS' : `${b.gain.toFixed(1)} db`}</L>
        </Lcd>
      </g>
    )
  }
  const dynBlock = (dy: number, n: 1 | 2, d: typeof d1 | undefined) => {
    const x = (px: number, y: number) => X(U(px, y), y + dy)
    // three parameters to a page; [<] [>] turn it (OM p.66)
    const page = d ? Math.min(dynPages(d.type) - 1, state.ui.dynPage[n - 1]) : 0
    const cells = d ? DYN_PARAMS[d.type].slice(page * 3, page * 3 + 3).map(([k, text]): [string, string] => [text, dynText(k, d)]) : []
    const more = d ? (page < dynPages(d.type) - 1 ? '››' : page ? '‹‹' : '') : ''
    return (
      <g key={n}>
        <MeterLeds x={x(2596, 465)} y={465 + dy} colors={METER_CLASS} read={(m) => (d ? levelLeds(m, id) : 0)} pitch={5.83} />
        <MeterLeds x={x(2625.3, 465)} y={465 + dy} colors={GR_CLASS} read={(m) => grLit((n === 1 ? m.dyn1 : m.dyn2)[id])} pitch={5.83} />
        <Key id={`dyn${n}-on`} x={x(2854.7, 448)} y={448 + dy} w={33} h={20} face={3.6} on={!!d?.on} label="ON" size={9.4} />
        <Key id={`dyn${n}-prev`} x={x(2672.5, 486.4)} y={486.4 + dy} w={33} h={20} face={3.6} />
        <Key id={`dyn${n}-next`} x={x(2853.6, 486.4)} y={486.4 + dy} w={33} h={20} face={3.6} />
        <Lcd x={x(2763.3, 477.5)} y={477.5 + dy} w={87} h={31} b={3.6}>
          {d && <rect x={-31} y={-13.4} width={61} height={9.4} className="pm7-lcd-sel" />}
          <L x={0} y={-8.6} s={8.6} c="pm7-lcd-text is-inv">{d ? (d.type === 'COMP260' ? 'Comp 260' : d.type) : ''}</L>
          <L x={36} y={-8.8} s={9}>{more}</L>
          {d && <path d="M-14.6 -3V14M14.2 -3V14M-42 -3H42" className="pm7-lcd-line" />}
          {cells.map(([k, v], i) => (
            <g key={k}><L x={-28.6 + i * 28.8} y={1.2} s={5.8} c="pm7-lcd-text is-small">{k}</L><L x={-29.4 + i * 29} y={8.8} s={6.8} c="pm7-lcd-text is-small">{v}</L></g>
          ))}
        </Lcd>
        {[2699, 2763, 2827.5].map((px, i) => <PanelKnob key={px} id={`dyn${n}-${i + 1}`} x={x(px, 551)} y={551 + dy * 0.985} cap="silver" />)}
      </g>
    )
  }
  const send = (row: number, side: 0 | 1) => {
    const k = row * 2 + side
    const i = scSend(state, k)
    const on = i >= 0 && !!sends && (edit ? offsetOf(state, sendKey(id, i)) !== 0 : sends.on[i])
    return (
      <g key={k}>
        <RingKnob id={`send-${k + 1}`} x={X(SEND_U.knob[side], 281 + dy(row))} y={281 + dy(row)} cap="silver" lit={lit(`send-${k + 1}`)} />
        <Key id={`send-pre-${k + 1}`} x={X(SEND_U.pre[side], 235 + dy(row))} y={235 + dy(row)} w={33} h={20} face={3.4} led="green" on={i >= 0 && !!sends?.pre[i]} label="PRE" size={8.8} />
        <Key id={`send-on-${k + 1}`} x={X(SEND_U.on[side], 272 + dy(row))} y={272 + dy(row)} w={33} h={20} face={3.4} on={on} label="ON" size={9.4} />
      </g>
    )
  }
  const sendLcd = (row: number) => {
    const y = 254 + dy(row)
    const x = X(SEND_U.lcd, y)
    const buses = [0, 1].map((side) => {
      const k = row * 2 + side
      const i = scSend(state, k)
      const bus = scBus(state, k)
      const b = stripOf(state, bus)
      const p = i >= 0 ? sendParam(state, id, i) : undefined
      const v = edit && i >= 0 ? fmtDb(offsetOf(state, sendKey(id, i))) : !p ? 'FIXED' : p.ring === 'bar' ? panText(p.value) : fmtDb(p.value)
      return i >= 0 && b ? { bus, name: b.name, color: b.color, v } : undefined
    })
    return (
      <g key={row}>
        <g transform={at(x, y)}><rect x={-46.5} y={-19} width={93} height={49.5} rx={2} className="pm7-lcd-bezel" /></g>
        <Lcd x={x} y={y} w={87} h={31} b={0}>
          {buses.some(Boolean) && <rect x={-42.5} y={3.3} width={85} height={4.8} className="pm7-lcd-sel" />}
          {buses.some(Boolean) && <path d="M-42 -7H42M0 -14.6V14.6" className="pm7-lcd-line" />}
          {buses.map((b, s) => {
            if (!b) return null
            const cx = s ? 21 : -22
            const [kind, n] = b.bus.split(' ')
            const [short, tag] = kind === 'mix' ? ['MX', 'mx'] : ['MT', 'mt']
            return (
              <g key={s}>
                <L x={cx} y={-10.6} s={6} c="pm7-lcd-text is-small">{`${short} ${n}`}</L>
                <LcdName small x={cx} y={-2.4} s={6.4} max={38}>{b.name.replace(' ', '') === `${short}${n}` ? `${tag} ${n}` : b.name}</LcdName>
                <L x={cx} y={5.7} s={6} c="pm7-lcd-text is-small is-inv">{b.v}</L>
                <L x={cx} y={11.3} s={6} c="pm7-lcd-text is-small">{b.v}</L>
              </g>
            )
          })}
        </Lcd>
        {[-24, 24].map((d, s) => {
          const c = buses[s]?.color ?? 'OFF'
          return <rect key={d} transform={at(X(SEND_U.lcd, y + 24) + d * 1.01, y + 24)} x={-18.2} y={-2.9} width={36.4} height={5.8} fill={c === 'OFF' ? '#3d4557' : colorOf(c).led} />
        })}
      </g>
    )
  }
  return (
    <g data-selected={id}>
      {key('isolate', 2138.5, 244, strip.isolate)}
      {key('rclsafe', 2203.2, 244, strip.recallSafe, 'green')}
      {key('mutesafe', 2202.8, 283.2, strip.muteSafe, 'amber')}
      {key('sta', 2137.4, 340.4, toSt[0])}
      {key('stb', 2137, 379.4, toSt[1])}
      <RingKnob id="sc-pan" x={2202.5} y={379.5} cap="pink" lit={lit('sc-pan')} />
      <Key id="sc-fn" x={2201.3} y={407.5} w={33} h={20} face={3.6} />
      <Key id="sc-on" x={2200.8} y={450} w={39} h={23} face={4} on={edit ? offsetOf(state, faderKey(id)) !== 0 : strip.on} flash={muted} label="ON" size={11} />
      <RingKnob id="sc-fader" x={2200.5} y={536} cap="dark" lit={lit('sc-fader')} />
      {[2121.7, 2151].map((x) => <MeterLeds key={x} x={x} y={414} colors={METER_CLASS} read={(m) => levelLeds(m, id)} pitch={5.82} />)}
      <Key id="sc-cue" x={2135.8} y={517} w={33} h={20} face={3.6} led="amber" on={cue !== ''} flash={cue === 'flash'} label="CUE" size={8.4} />
      <Key id="sc-copy" x={2142.6} y={565.5} w={33} h={20} face={3.6} />
      <Key id="sc-paste" x={2195.4} y={565.5} w={33} h={20} face={3.6} />
      <g transform={at(2168.7, 625.5)}><rect x={-47.5} y={-25} width={95} height={51} rx={2.5} className="pm7-lcd-bezel" /></g>
      <Lcd x={2168.7} y={620} w={85} h={31} b={0}>
        <path d="M-39 -9.6H39" className="pm7-lcd-line" />
        <LcdName x={1.5} y={-2} s={12} max={78}>{strip.name}</LcdName>
        <L x={-28} y={7.6} s={6} a="start" c="pm7-lcd-text is-small">{lcdId(id)}</L>
        <L x={29} y={7.6} s={6} a="end" c="pm7-lcd-text is-small">{fmtDb(fader)}</L>
      </Lcd>
      <rect x={2126} y={642.4} width={36} height={5.6} fill={colorOf(strip.color).led} />
      <rect x={2174} y={642.4} width={36} height={5.6} fill="#6f7889" />
      <Key id="sc-dec" x={2141.4} y={675.6} w={33} h={20} face={3.6} />
      <Key id="sc-inc" x={2193.8} y={675.6} w={33} h={20} face={3.6} />

      <Key id="sc-input-a" x={2275} y={244} w={33} h={20} face={3.6} led="green" on={!!ch && !useB(state, id)} />
      <Key id="sc-input-b" x={2333} y={244} w={33} h={20} face={3.6} led="green" on={!!ch && useB(state, id)} />
      <RingKnob id="sc-gain" x={2274.8} y={334} cap="white" lit={lit('sc-gain')} rim />
      {key('phantom', 2331.4, 324, !!ch?.phantom)}
      {key('silk-on', 2330.4, 373, !!ch?.silk.on, 'red', 'ON')}
      {key('silk-color', 2329.8, 411.8, !!ch?.silk.on, ch?.silk.color === 'RED' ? 'red' : 'blue')}
      <RingKnob id="sc-texture" x={2273} y={431} cap="dark" lit={ch?.silk.on ? lit('sc-texture') : DARK} rim />
      <RingKnob id="sc-dgain" x={2271} y={535.6} cap="white" lit={lit('sc-dgain')} />
      <g transform={at(2328.4, 487)}><rect x={-11} y={-6} width={22} height={12} className="pm7-ledwin" /><rect x={-8.4} y={-3.6} width={16.8} height={7.2} className={ch?.gc ? 'pm7-ledwin-on' : 'pm7-ledwin-off'} /></g>
      {key('phase', 2328, 525, !!ch?.invert)}
      {key('delay-on', 2327.4, 567, strip.delay.on, 'red', 'ON')}
      <Lcd x={2295.6} y={621} w={46.5} h={31} b={4}>
        <L x={8} y={-4} s={12} a="end">{`${Math.trunc(strip.delay.ms)}.`}</L>
        <L x={8.6} y={-1.8} s={7} a="start">{(strip.delay.ms % 1).toFixed(2).slice(2)}</L>
        <L x={20.5} y={6.6} s={7} a="end">msec</L>
      </Lcd>
      <PanelKnob id="sc-delay" x={2297.6} y={693} cap="dark" />

      {key('eq-1-4', 2441, 244, !first, 'green')}
      {key('eq-5-8', 2494.6, 244, !!first, 'green')}
      {key('eq-on', 2542, 229.5, strip.eq.on, 'red', 'ON')}
      {key('eq-hshelf', 2400.6, 281, strip.eq.highShelf)}
      {key('eq-lshelf', 2394.4, 603.2, strip.eq.lowShelf)}
      {[0, 1, 2, 3].map(eqRow)}

      <PanelKnob id="sc-lpf" x={2619} y={267} cap="green" />
      <PanelKnob id="sc-hpf" x={2616} y={381.5} cap="green" />
      {key('lpf-on', 2679.8, 229.5, strip.lpf.on, 'red', 'ON')}
      {key('lpf-slope', 2678.6, 275, false)}
      {key('hpf-slope', 2676.8, 336, false)}
      {key('hpf-on', 2675.2, 381, strip.hpf.on, 'red', 'ON')}
      <Lcd x={2615.3} y={304.5} w={50} h={31} b={4}>
        <path d="M-23 0H23" className="pm7-lcd-line" />
        {([[strip.lpf, -8], [strip.hpf, 8]] as const).map(([f, y]) => (
          <g key={y}>
            <L x={6} y={y} s={7.8} a="end">{lcdFreq(f.freq)}</L>
            <rect x={8.6} y={y - 4.6} width={13} height={9.2} className="pm7-lcd-sel" />
            <L x={15} y={y} s={6.4} c="pm7-lcd-text is-inv">{`-${f.slope}`}</L>
          </g>
        ))}
      </Lcd>

      {strip.dca.map((on, i) => {
        const k = i % 12
        const [x, y] = i < 12 ? [2739.3 + k * 11.52, 236.5] : [2738 + k * 11.52, 266]
        return <rect key={i} x={x - 4.7} y={y - 3.2} width={9.4} height={6.4} className={on ? 'pm7-assign is-dca' : 'pm7-assign'} />
      })}
      {strip.muteGroups.map((on, i) => <rect key={i} x={2736.6 + i * 11.5 - 4.7} y={317.6} width={9.4} height={6.4} className={on ? 'pm7-assign is-mute' : 'pm7-assign'} />)}
      <Key id="sc-plugins" x={2741.6} y={392} w={31} h={20} face={3.6} />
      <Key id="sc-ins1" x={2799} y={392} w={31} h={20} face={3.6} on={strip.insert[0]} label="ON" size={9.4} />
      <Key id="sc-ins2" x={2856.6} y={392} w={31} h={20} face={3.6} on={strip.insert[1]} label="ON" size={9.4} />
      {dynBlock(0, 1, d1)}
      {dynBlock(143.1, 2, d2)}
      {SEND_Y.map((_, r) => sendLcd(r))}
      {SEND_Y.flatMap((_, r) => [send(r, 0), send(r, 1)])}
      <RangeKeys u={3306} tag="sc" kind={state.ui.sendKind} bank={state.ui.sendBank} />
    </g>
  )
})
const dy = (row: number) => SEND_Y[row]
const panText = (v: number) => (v ? `${v < 0 ? 'L' : 'R'}${Math.abs(v)}` : 'C')
/** A dynamics value as the small display writes it (three figures to a cell). */
function dynText(key: string, d: Strip['dyn'][number]): string {
  switch (key) {
    case 'ratio': return d.ratio >= 1000 ? '∞:1' : `${d.ratio}:1`
    case 'knee': return d.knee ? `SOFT${d.knee}` : 'HARD'
    case 'freq': return lcdFreq(d.freq)
    case 'q': return d.q.toFixed(1)
    case 'attack': return d.type === 'COMP260' ? fmtMs(d.attack) : String(d.attack)
    case 'release': return fmtMs(d.release).replace('m', '')
    case 'hold': return fmtMs(d.hold)
    case 'range': return d.range < -72 ? '-∞' : d.range.toFixed(1)
  }
  return (d as unknown as Record<string, number>)[key].toFixed(1)
}
const GR_CLASS = Array.from({ length: 12 }, () => 'r')
const useB = (s: Pm7State, id: string) => s.patch.useB[numOf(id)]
/** 'ch 1' → 'IN   1', 'mix 3' → 'MX   3'. */
const lcdId = (id: string) => {
  const [k, n] = id.split(' ')
  return k === 'st' ? '' : `${{ ch: 'IN', mix: 'MX', mtx: 'MT' }[k] ?? ''} ${n.padStart(3)}`
}

/** SCENE MEMORY, USER DEFINED KEYS/KNOBS, OVERLAY, UNDO. */
const CentreParts = memo(function CentreParts({ state }: { state: Pm7State }) {
  const big = (id: string, x: number, y: number, on = false, flash = false) => <Key key={id} id={id} x={x} y={y} w={41} h={24} face={6.4} on={on} flash={flash} />
  const { scene, overlay } = state
  const keys = state.udk.keys[state.ui.udkBank]
  const cells = [...state.udk.knobs[state.ui.udkBank], ...keys]
  useStore(pm7Usb, (u) => u.mode) // the lamps of RECORDER keys
  const lit = keys.map((k) => udkLit(state, k))
  return (
    <g>
      {big('overlay', 2139.5, 819, overlay.on, overlay.edit)}
      {big('undo', 2310, 819, scene.undo.kind !== '')}
      <Key id="scene-update" x={2140} y={881.6} w={32} h={20} face={5} />
      <Key id="scene-preview" x={2311} y={881.6} w={32} h={20} face={5} on={scene.live !== ''} />
      <Lcd x={2225.7} y={889} w={87} h={30.5} b={4.4} up>
        <g className={scene.sel === scene.cur ? undefined : 'pm7-blink'}><L x={-38} y={-6.4} s={12} a="start" c="pm7-lcd-text is-name">{sceneNo(scene.sel)}</L></g>
        {scene.live && <L x={39} y={-8} s={6} a="end" c="pm7-lcd-text is-small">[PREVIEW]</L>}
        <L x={-38} y={8} s={9} a="start">{scene.sel === scene.cur ? scene.title : sceneTitle(state, scene.sel)}</L>
      </Lcd>
      {['store', 'dec', 'inc', 'recall'].map((k, i) => <GreyKey key={k} id={`scene-${k}`} x={2140.7 + i * 57} y={953.5} w={41} h={34.5} />)}
      {['a', 'b', 'c', 'd'].map((k, i) => <Key key={k} id={`udk-bank-${k}`} x={2142 + i * 57.4} y={1036.6} w={41} h={24} face={6.6} led="green" on={i === state.ui.udkBank} />)}
      {UDK.map((r, row) => [2171.5, 2286.5].map((px, i) => {
        const x = X(U(px, 1096), r.y)
        return (
          <g key={`${row}${i}`}>
            <g transform={at(x, r.y)}><rect x={-47.5} y={-18.8} width={95} height={49.5} rx={2.5} className="pm7-lcd-bezel" /></g>
            <Lcd x={x} y={r.y} w={86.5} h={31} b={0} up>
              {[0, 1].map((k) => {
                const [a, b] = udkText(cells[row * 4 + i * 2 + k])
                return a && <g key={k}><L x={k ? 21.6 : -21.6} y={-5} s={6.4} c="pm7-lcd-text is-small">{a}</L><L x={k ? 21.6 : -21.6} y={5} s={6.4} c="pm7-lcd-text is-small">{b}</L></g>
              })}
            </Lcd>
            <g transform={at(x, r.y + 24.8)}><rect x={-42.4} y={-2.8} width={38} height={5.6} className="pm7-colorbar" /><rect x={5.6} y={-2.8} width={38} height={5.6} className="pm7-colorbar" /></g>
          </g>
        )
      }))}
      {[0, 1, 2, 3].map((i) => <DeckKnob key={i} id={`udk-knob-${i + 1}`} x={2143.6 + i * 57.5} y={1155} />)}
      {[0, 1, 2, 3].map((i) => big(`udk-${i + 1}`, 2145 + i * 57.8, 1270.5, lit[i]))}
      {[0, 1, 2, 3].map((i) => big(`udk-${i + 5}`, 2146 + i * 58.1, 1389, lit[i + 4]))}
      {[0, 1, 2, 3].map((i) => (
        <g key={i} data-key={`udk-${i + 9}`} role="button" className={lit[i + 8] ? 'pm7-key is-on' : 'pm7-key is-dim'} transform={at(2148 + i * 58.4, 1528)}>
          <rect x={-25.5} y={-28} width={51} height={57} rx={1} className="pm7-big-well" />
          <path d="M-20 -27.6H21V-23H-20ZM-20 25H21V27.6H-20Z" className="pm7-big-glow" />
          <path d="M-23.6 -8V8M24 -8V8" className="pm7-big-side" />
          <rect x={-20.5} y={-23} width={42} height={43} rx={1.5} fill="url(#pm7-orange)" />
          <path d="M-14 -20.4H15M-14 17.6H15" className="pm7-big-hot" />
          <path d="M-18 -20Q0 -14.5 18.5 -20M-18 17Q0 11.5 18.5 17M-18 -20Q-13.5 -1 -18 17M18.5 -20Q14 -1 18.5 17" className="pm7-big-line" />
          <path d="M-14.6 -16.6Q0.5 -13.6 15.4 -16.6Q13.4 -1 15.4 14Q0.5 11 -14.6 14Q-12.6 -1 -14.6 -16.6Z" fill="url(#pm7-orange-c)" />
        </g>
      ))}
    </g>
  )
})

/** Function and parameter of a USER DEFINED key or knob, each as much as half a display holds. */
const udkText = (assign: string) => (assign === 'LAMP' ? ['', ''] : [assign.split('|')[0].replace('BRIGHTNESS', 'BRIGHT').slice(0, 9), assign.split('|').slice(1).join(' ').toUpperCase().slice(0, 9)])

const UtilityParts = memo(function UtilityParts({ monitor, off }: { monitor: Pm7State['monitor']; off: boolean }) {
  return (
    <g>
      <g transform={at(3409, 209)}><rect x={-11.6} y={-6.8} width={23.2} height={13.6} className="pm7-ledwin" /><rect x={-8.2} y={-4.2} width={16.4} height={8.4} className={off ? 'pm7-power is-standby' : 'pm7-power'} /></g>
      <Key id="system" x={3417.6} y={357.3} w={33} h={20} face={3.6} />
      <g transform={at(3394.6, 472.5)}><rect x={-11.4} y={-6.6} width={22.8} height={13.2} className="pm7-ledwin" /><rect x={-8.2} y={-4} width={16.4} height={8} className={monitor.talkback48 ? 'pm7-ledwin-on' : 'pm7-ledwin-off'} /></g>
      <Pointer id="talkback-level" x={3412.4} y={528} turn={monitor.talkbackLevel} />
      <Key id="talkback-on" x={3406.6} y={560} w={33} h={20} face={3.6} on={monitor.talkback} label="ON" size={9.4} />
      <Pointer id="monitor-a" x={3377} y={658} turn={monitor.knob[0]} />
      <Pointer id="monitor-b" x={3432.6} y={658} turn={monitor.knob[1]} />
    </g>
  )
})

const levelLeds = (m: Pm7Meters, id: string) => (m.strips[id] === undefined ? 0 : ledsLit(m.strips[id]))
/** The twelve GR LEDs of the SELECTED CHANNEL, 2.5 dB each. */
const grLit = (gr: number | undefined) => (gr === undefined ? 0 : Math.min(12, Math.round((-gr / 30) * 12)))
const TAG: Record<string, string> = { ch: 'IN', mix: 'MX', mtx: 'MT', dca: 'DC' }
/** Everything a lane shows, from the state. */
function lane(s: Pm7State, key: string) {
  const id = laneStrip(s, key)
  const kind = kindOf(id)
  const x = stripOf(s, id)
  const dca = kind === 'dca' ? s.dcas[numOf(id)] : undefined
  const edit = s.overlay.edit
  const send = laneSend(s, key)
  const on = !id ? false : edit ? offsetOf(s, faderKey(id)) !== 0 : send >= 0 && hasSends(x) ? x.sends.on[send] : levelOf(s, id).on
  const flash = edit ? editable(s, faderKey(id)) && !!id : on && send < 0 && isMuted(s, id)
  const fn = encoderParam(s, id, laneEncoder(s, key))
  const geq = geqLane(s, key)
  const ring = id && !(fn === 'texture' && isChannel(x) && !x.silk.on) ? litOf(param(s, id, fn)) : DARK
  return {
    strip: id,
    name: x?.name ?? dca?.name ?? ({ cue: 'CUE ', mon: 'MON ' }[kind] ?? '') + id.slice(-1).toUpperCase(),
    color: x?.color ?? dca?.color ?? 'OFF',
    tag: TAG[kind] ?? '', num: TAG[kind] ? id.split(' ')[1] : '',
    db: shownFader(s, key),
    on: (geq ? (s.rack.geq[geq.half].gain[geq.band] ? 'on' : '') : flash ? 'flash' : on ? 'on' : '') as Lamp,
    selected: dca ? s.ui.rollout.dca === numOf(id) : id !== '' && keySel(s, (BAY_TAGS as readonly string[]).indexOf(key.split('-')[0])) === id,
    temp: id !== '' && s.ui.temp.split('|').includes(id),
    cue: cueLamp(s, id) as Lamp,
    safeR: !!(x ?? dca)?.recallSafe, safeM: !!x?.muteSafe, iso: !!(x ?? dca)?.isolate,
    from: ring.from, to: ring.to,
  }
}
/** The strip encoder display has room for seven letters (front photo: 'MIX1 SE'). TODO(verify) the other short names. */
const encText = (fn: string) => (({ 'ANALOG GAIN': 'A.GAIN', 'DIGITAL GAIN': 'D.GAIN', 'DYNAMICS1 THRESHOLD': 'DYN1 TH', 'DYNAMICS2 THRESHOLD': 'DYN2 TH' }) as Record<string, string>)[fn] ?? fn.slice(0, 7)

export function Front({ label, state: given, onStateChange }: Pm7FrontProps) {
  const [own, setOwn] = useState(() => given ?? createPm7State())
  const state = given ?? own
  const svg = useRef<SVGSVGElement>(null)
  const { onPointerDown, shift } = usePanel(svg, state, (s) => { if (!given) setOwn(s); onStateChange?.(s) })
  const { ui, bright } = state
  const off = ui.popup === 'off'
  const sel = state.selected
  const views = useMemo(() => [onBay(state, 0), onBay(state, 1)], [state])
  return (
    <svg ref={svg} className={`pm7-root${off ? ' is-off' : ''}${shift ? ' is-shift' : ''}`} width={C.width} height={C.height} viewBox={`0 0 ${C.width} ${C.height}`} role="img" aria-label={`${label} · RIVAGE PM7`}
      onPointerDown={onPointerDown} style={brightness(bright)}>
      <Defs />
      <ScreenDefs />
      <Body />
      {([0, 1] as const).map((b) => {
        const lanes = laneIds(state, b)
        return (
          <g key={b} data-bay-screen={BAY_TAGS[b]}>
            {ui.bays[b].view === 'selected' ? <SelectedScreen state={views[b]} bay={b} lanes={lanes} /> : <OverviewScreen state={views[b]} bay={b} lanes={lanes} />}
            {(ui.popup || alone(state)) && !off && ui.popupBay === b && <Popup state={views[b]} bay={b} lanes={lanes} />}
            {!off && ui.sub.startsWith('list|') && <g className="pm7-screen" transform={b ? undefined : moved(BAYS[0][0] - BAYS[1][0])}><DropList s={views[b]} bay={b} /></g>}
          </g>
        )
      })}
      {ui.locked && !off && ([0, 1] as const).map((b) => <g key={b} transform={b ? undefined : moved(BAYS[0][0] - BAYS[1][0])}><LockScreen s={state} bay={b} /></g>)}
      {BAYS.map((us, b) => us.map((u, i) => {
        const key = `${BAY_TAGS[b]}-${i + 1}`
        return <LaneParts key={key} id={key} u={u} screenKnob={b < 2} {...lane(state, key)} />
      }))}
      {MASTERS.map((u, i) => <LaneParts key={u} id={`m-${i + 1}`} u={u} screenKnob={false} {...lane(state, `m-${i + 1}`)} />)}
      {([0, 1, 2] as const).map((b) => {
        const v = ui.bays[b]
        return <ColumnParts key={b} bay={b} bank={v.bank as Bank} layer={v.layer} view={v.view} sendKind={v.sendKind} sendBank={v.sendBank} names={state.customNames.slice(b * 12, b * 12 + 12).join('|')} enc={v.enc} encText={encText(ui.encoders[v.enc])} sof={v.sof} rolled={ui.rollout.dca >= 0 && ui.rollout.bay !== b} />
      })}
      <SelectedParts strip={stripOf(state, sel) ?? state.channels[0]} id={sel} state={state} />
      <CentreParts state={state} />
      <UtilityParts monitor={state.monitor} off={off} />
      <FrontEdge phones={state.monitor.phones} plug={state.monitor.plug} light={off ? 0 : state.monitor.light} />
    </svg>
  )
}
/** BRIGHTNESS of the displays, screens and lamps; nothing to set at 100 %. */
function brightness(b: Pm7State['bright']) {
  const dim = (v: number) => (v < 1 ? 0.25 + v * 0.75 : undefined)
  return { '--pm7-name': dim(b.name), '--pm7-screen': dim(b.screen), '--pm7-panel': dim(b.panel) } as CSSProperties
}
