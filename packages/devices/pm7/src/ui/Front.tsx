// The PM7's front (OM p.63-72): the fixed drawing (Body.tsx) with everything that lights, turns, slides or
// shows a value on top, read from the state. Two touch screens: Screens.tsx.

import { memo, useSyncExternalStore } from 'react'
import { PM7_CANVAS as C } from '../layout'
import { ledsLit, pm7Meters, type Pm7Meters } from '../meters'
import { createPm7State, OFF_DB, type Channel, type Pm7State, type Strip } from '../model/state'
import { Body, COLUMN_DU, EQ_ROWS, RANGE_Y, SEND_U, SEND_Y, UDK } from './Body'
import { colorOf } from './colors'
import { at, BAYS, faderY, levelPos, MASTERS, U, X } from './geo'
import { centred, DARK, DeckKnob, Defs, GreyKey, Key, L, Lcd, Leds, METER_CLASS, PanelKnob, Pointer, Ring, spread, upTo, type Cap, type Lit } from './parts'
import { OverviewScreen, SelectedScreen } from './Screens'
import { fmtDb, fmtMs, lcdFreq } from './format'

export interface Pm7FrontProps {
  label: string
  state?: Pm7State
  onStateChange?: (state: Pm7State) => void
}

/** The strip a name ('ch 1', 'mix 3', 'mtx 2', 'st a') stands for. */
export function stripOf(s: Pm7State, id: string): Strip {
  const [kind, n] = id.split(' ')
  if (kind === 'st') return s.stereos[n === 'b' ? 1 : 0]
  return (kind === 'mix' ? s.mixes : kind === 'mtx' ? s.matrices : s.channels)[Number(n) - 1]
}
const isChannel = (s: Strip): s is Channel => 'phantom' in s

const Fader = memo(function Fader({ id, u, db, red }: { id: string; u: number; db: number; red: boolean }) {
  const y = faderY(db)
  return (
    <g data-fader={id} className="pm7-fader" transform={at(X(u - 4.6, y), y)}>
      <use href="#pm7-fader-cap" />
      <path d="M-15.2 -7.5Q0 -6.4 15.2 -7.5" className={red ? 'pm7-fader-mark is-red' : 'pm7-fader-mark'} />
    </g>
  )
})

/** One lane's lights, knobs, name display and fader. `line2`: the input number under the name (none on A and B). */
const LaneParts = memo(function LaneParts({ id, u, strip, line2, selected, ring, screenKnob, level, dyn1, dyn2 }: {
  id: string; u: number; strip: Strip; line2: string; selected: boolean; ring: Lit; screenKnob: boolean; level: number; dyn1: number; dyn2: number
}) {
  const x = (d: number, y: number) => X(u, y) + d
  const dot = (d: number, y: number, on: boolean, c: 'g' | 'r') => <circle cx={x(d, y)} cy={y} r={3.1} className={on ? `pm7-dot-${c}` : 'pm7-dot-off'} />
  return (
    <g data-strip={id}>
      {screenKnob && <DeckKnob id={`screen-${id}`} x={x(-1, 803)} y={803} />}
      <Ring x={x(1, 846)} y={846.5} from={ring.from} to={ring.to} />
      <DeckKnob id={`encoder-${id}`} x={x(0, 872)} y={872} glow={ring.to >= ring.from} />
      <Key id={`fn-${id}`} x={x(0, 917)} y={917} w={31} h={20} face={6} />
      <Key id={`sel-${id}`} x={x(0, 956)} y={956} w={40} h={24} face={6.6} led="green" on={selected} label="SEL" size={10.4} />
      <Leds x={x(-14.6, 980)} y={980} colors={METER_CLASS} lit={level} />
      <Leds x={x(14.4, 998)} y={997.8} colors={DYN_CLASS} lit={dyn1} />
      <Leds x={x(14.6, 1032)} y={1032.4} colors={DYN_CLASS} lit={dyn2} />
      <Key id={`on-${id}`} x={x(0, 1068)} y={1068} w={40} h={24} face={6} on={strip.on} label="ON" size={10.4} />
      <Lcd x={x(2.6, 1128)} y={1128} w={49} h={31} b={0} up>
        <L x={0} y={line2 ? -0.6 : 0} s={12.6} c="pm7-lcd-text is-name">{strip.name}</L>
        {line2 && <L x={-22.4} y={9.8} s={6} a="start" c="pm7-lcd-text is-small">IN</L>}
        {line2 && <L x={-4.6} y={9.8} s={6} a="end" c="pm7-lcd-text is-small">{line2}</L>}
        {line2 && <L x={16} y={9.8} s={6} a="end" c="pm7-lcd-text is-small">{fmtDb(strip.fader)}</L>}
      </Lcd>
      <rect transform={at(x(2.8, 1153), 1153.2)} x={-19.2} y={-3} width={38.4} height={6} rx={0.8} fill={colorOf(strip.color).led} />
      <Fader id={id} u={u} db={strip.fader} red={id.startsWith('st')} />
      {dot(-22, 1521.5, strip.recallSafe, 'g')}
      {dot(-22, 1539.5, strip.muteSafe, 'r')}
      {dot(-22, 1557, strip.isolate, 'r')}
      <Key id={`cue-${id}`} x={x(8, 1531)} y={1531} w={32} h={21} face={4.6} led="amber" label="CUE" size={8.4} />
    </g>
  )
})
const DYN_CLASS = ['r', 'y', 'g']
/** Dynamics LEDs of a strip: red over yellow over green, as gain reduction deepens (0 … 3 lit). */
const dynLit = (gr: number | undefined) => (gr === undefined ? 0 : gr <= -10 ? 3 : gr <= -3 ? 2 : 1)

const BANK_LCD = [['IN  1- 12', 'IN 13- 24'], ['IN 25- 36', 'IN 37- 48'], ['IN 49- 60', 'IN 61- 72']]
/** Keys and small displays right of a bay. */
const ColumnParts = memo(function ColumnParts({ bay }: { bay: 0 | 1 | 2 }) {
  const du = COLUMN_DU[bay]
  const tag = 'lcr'[bay]
  const x = (px: number, y: number) => X(U(px, y) + du, y)
  const key = (id: string, px: number, y: number, w: number, h: number, face: number, on = false) => <Key key={id} id={`${id}-${tag}`} x={x(px, y)} y={y} w={w} h={h} face={face} led="green" on={on} />
  return (
    <g>
      {bay < 2 && (
        <g>
          <Key id={`view-${tag}`} x={x(996.5, 246)} y={246} w={42} h={24} face={3.6} led="green" />
          <RangeKeys u={997.8 + du} tag={tag} />
          <g data-knob={`touch-${tag}`} className="pm7-knob"><use href="#pm7-touch" x={x(1008, 806)} y={806} /></g>
        </g>
      )}
      <Lcd x={x(945.5, 875)} y={875} w={45} h={29.5} b={5} up>
        <path d="M-17.5 -10.5H17V-7.4H8V11H-17.5Z" className="pm7-lcd-box" />
        <path d="M10 -3H18M10 1.4H18M10 5.8H18M10 10.2H18" className="pm7-lcd-line is-dashed" />
        <L x={-16} y={1} s={6} a="start" c="pm7-lcd-text is-small">MIX1 SE</L>
      </Lcd>
      {key('enc-up', 1007.5, 857, 31, 20, 5)}
      {key('enc-down', 1006.8, 892.5, 31, 20, 5)}
      <GreyKey id={`shift-${tag}`} x={x(943.5, 954)} y={954} w={43} h={35} />
      {key('sof', 941, 1010, 40, 24, 6)}
      {key('bank-in1', 940, 1068, 41, 24, 6.6, true)}
      {key('bank-in2', 997, 1068, 41, 24, 6.6)}
      {key('bank-mix', 938.5, 1120, 41, 24, 6.6)}
      {key('bank-mtx', 996, 1120, 41, 24, 6.6)}
      {key('bank-dca', 965.5, 1168, 41, 24, 6.6)}
      {key('bank-c1', 935, 1220.5, 41, 24, 6.6)}
      {key('bank-c2', 993, 1220.5, 41, 24, 6.6)}
      {['a', 'b', 'c', 'd', 'e', 'f'].map((k, i) => key(`layer-${k}`, [996, 995, 993.7, 992.5, 991.5, 990.5][i], [1261, 1300, 1338, 1377, 1416, 1455][i], 32, 21, 5.4, i === 0))}
      {BANK_LCD.map(([a, b], i) => {
        const y = [1281, 1358.5, 1436][i]
        return (
          <Lcd key={y} x={x([933.5, 931.3, 929][i], y)} y={y} w={49} h={32} b={4.6} up>
            <L x={-20} y={-7.6} s={8.4} a="start" c="pm7-lcd-text is-bank">{a}</L>
            <path d="M-22 -0.4H22" className="pm7-lcd-line is-thick" />
            <L x={-20} y={7.4} s={8.4} a="start" c="pm7-lcd-text is-bank">{b}</L>
          </Lcd>
        )
      })}
      {key('home', 925, 1531, 32, 21, 5.4)}
    </g>
  )
})

function RangeKeys({ u, tag }: { u: number; tag: string }) {
  const k = (id: string, d: number, y: number, on: boolean) => <Key key={id} id={`${id}-${tag}`} x={X(u + d, y)} y={y} w={33} h={20} face={3.4} led="green" on={on} />
  return (
    <g>
      {k('range-mix', -23.8, 316.5, true)}
      {k('range-mtx', 22.8, 316.5, false)}
      {RANGE_Y.map((y, i) => k(`range-${i + 1}`, 0.6, y, i === 0))}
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

const logPos = (v: number, lo: number, hi: number) => Math.log(v / lo) / Math.log(hi / lo)

const SelectedParts = memo(function SelectedParts({ strip, id, level, gr1, gr2, state }: { strip: Strip; id: string; level: number; gr1: number; gr2: number; state: Pm7State }) {
  const ch = isChannel(strip) ? strip : undefined
  const key = (name: string, x: number, y: number, on: boolean, led: 'green' | 'red' | 'amber' | 'blue' = 'red', label?: string) => (
    <Key key={name} id={`sc-${name}`} x={x} y={y} w={33} h={20} face={3.6} led={led} on={on} label={label} size={9.4} />
  )
  const toSt = 'toStereo' in strip ? (strip as Channel).toStereo : [false, false]
  const sends = 'sends' in strip ? (strip as Channel).sends : undefined
  const [d1, d2] = [strip.dyn[0], strip.dyn[1] ?? strip.dyn[0]]
  // rows top to bottom: bands 4, 3, 2, 1
  const eqRow = (i: number) => {
    const b = strip.eq.bands[3 - i]
    const dy = EQ_ROWS[i]
    const x = (px: number, y: number) => X(U(px, 300), y + dy)
    return (
      <g key={i}>
        <RingKnob id={`eq-q-${4 - i}`} x={x(2400.6, 359.5)} y={359.5 + dy} cap="green" lit={spread(1 - logPos(b.q, 0.1, 16))} />
        <RingKnob id={`eq-g-${4 - i}`} x={x(2533, 359.5)} y={359.5 + dy} cap="green" lit={centred((b.gain + 18) / 36)} rim />
        <PanelKnob id={`eq-f-${4 - i}`} x={x(2467, 373)} y={373 + dy} cap="green" />
        <Lcd x={x(2466.5, 300.5)} y={300.5 + dy} w={49} h={31} b={4}>
          <circle cx={-18.5} cy={-9.4} r={3.4} className="pm7-lcd-ring" />
          <L x={-18.5} y={-9.4} s={5.4} c="pm7-lcd-text is-small">{4 - i}</L>
          <L x={2} y={-9.4} s={6.4}>{`Q=${b.q.toFixed(1)}`}</L>
          <rect x={-22} y={-4.6} width={44} height={9} className="pm7-lcd-sel" />
          <L x={20.5} y={0} s={8.4} a="end" c="pm7-lcd-text is-inv">{lcdFreq(b.freq)}</L>
          <L x={20.5} y={9.8} s={7} a="end">{`${b.gain.toFixed(1)} db`}</L>
        </Lcd>
      </g>
    )
  }
  const dynBlock = (dy: number, n: 1 | 2, d: typeof d1, gr: number) => {
    const x = (px: number, y: number) => X(U(px, y), y + dy)
    const cells: [string, string][] = d.type === 'GATE'
      ? [['THR', d.threshold.toFixed(1)], ['ATK', String(d.attack)], ['RANGE', d.range.toFixed(1)]]
      : [['THR', d.threshold.toFixed(1)], ['ATK', fmtMs(d.attack)], ['REL', fmtMs(d.release).replace('m', '')]]
    return (
      <g key={n}>
        <Leds x={x(2596, 465)} y={465 + dy} colors={METER_CLASS} lit={level} pitch={5.83} />
        <Leds x={x(2625.3, 465)} y={465 + dy} colors={GR_CLASS} lit={gr} pitch={5.83} />
        <Key id={`dyn${n}-on`} x={x(2854.7, 448)} y={448 + dy} w={33} h={20} face={3.6} on={d.on} label="ON" size={9.4} />
        <Key id={`dyn${n}-prev`} x={x(2672.5, 486.4)} y={486.4 + dy} w={33} h={20} face={3.6} />
        <Key id={`dyn${n}-next`} x={x(2853.6, 486.4)} y={486.4 + dy} w={33} h={20} face={3.6} />
        <Lcd x={x(2763.3, 477.5)} y={477.5 + dy} w={87} h={31} b={3.6}>
          <rect x={-31} y={-13.4} width={61} height={9.4} className="pm7-lcd-sel" />
          <L x={0} y={-8.6} s={8.6} c="pm7-lcd-text is-inv">{d.type === 'COMP260' ? 'Comp 260' : d.type}</L>
          <L x={36} y={-8.8} s={9}>{'››'}</L>
          <path d="M-14.6 -3V14M14.2 -3V14M-42 -3H42" className="pm7-lcd-line" />
          {cells.map(([k, v], i) => (
            <g key={k}><L x={-28.6 + i * 28.8} y={1.2} s={5.8} c="pm7-lcd-text is-small">{k}</L><L x={-29.4 + i * 29} y={8.8} s={6.8} c="pm7-lcd-text is-small">{v}</L></g>
          ))}
        </Lcd>
        {[2699, 2763, 2827.5].map((px, i) => <PanelKnob key={px} id={`dyn${n}-${i + 1}`} x={x(px, 551)} y={551 + dy * 0.985} cap="silver" />)}
      </g>
    )
  }
  const send = (row: number, side: 0 | 1) => {
    const i = row * 2 + side
    const dy = SEND_Y[row]
    const level = sends?.level[i] ?? OFF_DB
    const lit = level <= OFF_DB ? DARK : upTo(levelPos(level))
    return (
      <g key={i}>
        <RingKnob id={`send-${i + 1}`} x={X(SEND_U.knob[side], 281 + dy)} y={281 + dy} cap="silver" lit={lit} />
        <Key id={`send-pre-${i + 1}`} x={X(SEND_U.pre[side], 235 + dy)} y={235 + dy} w={33} h={20} face={3.4} led="green" on={!!sends?.pre[i]} label="PRE" size={8.8} />
        <Key id={`send-on-${i + 1}`} x={X(SEND_U.on[side], 272 + dy)} y={272 + dy} w={33} h={20} face={3.4} on={!!sends?.on[i]} label="ON" size={9.4} />
      </g>
    )
  }
  const sendLcd = (row: number) => {
    const y = 254 + SEND_Y[row]
    const x = X(SEND_U.lcd, y)
    return (
      <g key={row}>
        <g transform={at(x, y)}><rect x={-46.5} y={-19} width={93} height={49.5} rx={2} className="pm7-lcd-bezel" /></g>
        <Lcd x={x} y={y} w={87} h={31} b={0}>
          <rect x={-42.5} y={3.3} width={85} height={4.8} className="pm7-lcd-sel" />
          <path d="M-42 -7H42M0 -14.6V14.6" className="pm7-lcd-line" />
          {[0, 1].map((s) => {
            const i = row * 2 + s
            const cx = s ? 21 : -22
            const v = fmtDb(sends?.level[i] ?? OFF_DB)
            return (
              <g key={s}>
                <L x={cx} y={-10.6} s={6} c="pm7-lcd-text is-small">{`MX ${i + 1}`}</L>
                <L x={cx} y={-2.4} s={6.4} c="pm7-lcd-text is-small">{state.mixes[i].name === `MX${i + 1}` ? `mx ${i + 1}` : state.mixes[i].name}</L>
                <L x={cx} y={5.7} s={6} c="pm7-lcd-text is-small is-inv">{v}</L>
                <L x={cx} y={11.3} s={6} c="pm7-lcd-text is-small">{v}</L>
              </g>
            )
          })}
        </Lcd>
        {[-24, 24].map((d, s) => {
          const c = state.mixes[row * 2 + s].color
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
      <RingKnob id="sc-pan" x={2202.5} y={379.5} cap="pink" lit={centred((strip.pan + 63) / 126)} />
      <Key id="sc-fn" x={2201.3} y={407.5} w={33} h={20} face={3.6} />
      <Key id="sc-on" x={2200.8} y={450} w={39} h={23} face={4} on={strip.on} label="ON" size={11} />
      <RingKnob id="sc-fader" x={2200.5} y={536} cap="dark" lit={strip.fader <= OFF_DB ? DARK : upTo(levelPos(strip.fader))} />
      {[2121.7, 2151].map((x) => <Leds key={x} x={x} y={414} colors={METER_CLASS} lit={level} pitch={5.82} />)}
      <Key id="sc-cue" x={2135.8} y={517} w={33} h={20} face={3.6} led="amber" label="CUE" size={8.4} />
      <Key id="sc-copy" x={2142.6} y={565.5} w={33} h={20} face={3.6} />
      <Key id="sc-paste" x={2195.4} y={565.5} w={33} h={20} face={3.6} />
      <g transform={at(2168.7, 625.5)}><rect x={-47.5} y={-25} width={95} height={51} rx={2.5} className="pm7-lcd-bezel" /></g>
      <Lcd x={2168.7} y={620} w={85} h={31} b={0}>
        <path d="M-39 -9.6H39" className="pm7-lcd-line" />
        <L x={1.5} y={-2} s={12} c="pm7-lcd-text is-name">{strip.name}</L>
        <L x={-28} y={7.6} s={6} a="start" c="pm7-lcd-text is-small">{lcdId(id)}</L>
        <L x={29} y={7.6} s={6} a="end" c="pm7-lcd-text is-small">{fmtDb(strip.fader)}</L>
      </Lcd>
      <rect x={2126} y={642.4} width={36} height={5.6} fill={colorOf(strip.color).led} />
      <rect x={2174} y={642.4} width={36} height={5.6} fill="#6f7889" />
      <Key id="sc-dec" x={2141.4} y={675.6} w={33} h={20} face={3.6} />
      <Key id="sc-inc" x={2193.8} y={675.6} w={33} h={20} face={3.6} />

      <Key id="sc-input-a" x={2275} y={244} w={33} h={20} face={3.6} led="green" on={!!ch && !useB(state, id) && hasInput(state, id)} />
      <Key id="sc-input-b" x={2333} y={244} w={33} h={20} face={3.6} led="green" on={!!ch && useB(state, id)} />
      <RingKnob id="sc-gain" x={2274.8} y={334} cap="white" lit={ch ? upTo(Math.max(1 / 21, (ch.gain + 6) / 72)) : DARK} rim />
      {key('phantom', 2331.4, 324, !!ch?.phantom)}
      {key('silk-on', 2330.4, 373, !!ch?.silk.on, 'red', 'ON')}
      {key('silk-color', 2329.8, 411.8, !!ch?.silk.on, ch?.silk.color === 'RED' ? 'red' : 'blue')}
      <RingKnob id="sc-texture" x={2273} y={431} cap="dark" lit={ch?.silk.on ? upTo(ch.silk.texture / 10) : DARK} rim />
      <RingKnob id="sc-dgain" x={2271} y={535.6} cap="white" lit={ch ? centred(ch.dgain <= 0 ? 0.8 + ch.dgain / 120 : 0.8 + ch.dgain / 120) : DARK} />
      <g transform={at(2328.4, 487)}><rect x={-11} y={-6} width={22} height={12} className="pm7-ledwin" /><rect x={-8.4} y={-3.6} width={16.8} height={7.2} className={ch?.gc ? 'pm7-ledwin-on' : 'pm7-ledwin-off'} /></g>
      {key('phase', 2328, 525, !!ch?.invert)}
      {key('delay-on', 2327.4, 567, strip.delay.on, 'red', 'ON')}
      <Lcd x={2295.6} y={621} w={46.5} h={31} b={4}>
        <L x={8} y={-4} s={12} a="end">{`${Math.trunc(strip.delay.ms)}.`}</L>
        <L x={8.6} y={-1.8} s={7} a="start">{(strip.delay.ms % 1).toFixed(2).slice(2)}</L>
        <L x={20.5} y={6.6} s={7} a="end">msec</L>
      </Lcd>
      <PanelKnob id="sc-delay" x={2297.6} y={693} cap="dark" />

      {key('eq-1-4', 2441, 244, true, 'green')}
      {key('eq-5-8', 2494.6, 244, false, 'green')}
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
      {dynBlock(0, 1, d1, gr1)}
      {dynBlock(143.1, 2, d2, gr2)}
      {SEND_Y.map((_, r) => sendLcd(r))}
      {SEND_Y.flatMap((_, r) => [send(r, 0), send(r, 1)])}
      <RangeKeys u={3306} tag="sc" />
    </g>
  )
})
const GR_CLASS = Array.from({ length: 12 }, () => 'r')
const num = (id: string) => Number(id.split(' ')[1]) - 1
const useB = (s: Pm7State, id: string) => s.patch.useB[num(id)]
const hasInput = (s: Pm7State, id: string) => s.patch.inputs[num(id)] !== ''
/** 'ch 1' → 'IN   1', 'mix 3' → 'MX   3'. */
const lcdId = (id: string) => {
  const [k, n] = id.split(' ')
  return k === 'st' ? '' : `${{ ch: 'IN', mix: 'MX', mtx: 'MT' }[k] ?? ''} ${n.padStart(3)}`
}

/** SCENE MEMORY, USER DEFINED KEYS/KNOBS, OVERLAY, UNDO. */
const CentreParts = memo(function CentreParts() {
  const big = (id: string, x: number, y: number) => <Key key={id} id={id} x={x} y={y} w={41} h={24} face={6.4} />
  return (
    <g>
      {big('overlay', 2139.5, 819)}
      {big('undo', 2310, 819)}
      <Key id="scene-update" x={2140} y={881.6} w={32} h={20} face={5} />
      <Key id="scene-preview" x={2311} y={881.6} w={32} h={20} face={5} />
      <Lcd x={2225.7} y={889} w={87} h={30.5} b={4.4} up />
      {['store', 'dec', 'inc', 'recall'].map((k, i) => <GreyKey key={k} id={`scene-${k}`} x={2140.7 + i * 57} y={953.5} w={41} h={34.5} />)}
      {['a', 'b', 'c', 'd'].map((k, i) => <Key key={k} id={`udk-bank-${k}`} x={2142 + i * 57.4} y={1036.6} w={41} h={24} face={6.6} led="green" on={i === 0} />)}
      {UDK.map((r, row) => [2171.5, 2286.5].map((px, i) => {
        const x = X(U(px, 1096), r.y)
        return (
          <g key={`${row}${i}`}>
            <g transform={at(x, r.y)}><rect x={-47.5} y={-18.8} width={95} height={49.5} rx={2.5} className="pm7-lcd-bezel" /></g>
            <Lcd x={x} y={r.y} w={86.5} h={31} b={0} up />
            <g transform={at(x, r.y + 24.8)}><rect x={-42.4} y={-2.8} width={38} height={5.6} className="pm7-colorbar" /><rect x={5.6} y={-2.8} width={38} height={5.6} className="pm7-colorbar" /></g>
          </g>
        )
      }))}
      {[0, 1, 2, 3].map((i) => <DeckKnob key={i} id={`udk-knob-${i + 1}`} x={2143.6 + i * 57.5} y={1155} />)}
      {[0, 1, 2, 3].map((i) => big(`udk-${i + 1}`, 2145 + i * 57.8, 1270.5))}
      {[0, 1, 2, 3].map((i) => big(`udk-${i + 5}`, 2146 + i * 58.1, 1389))}
      {[0, 1, 2, 3].map((i) => (
        <g key={i} data-key={`udk-${i + 9}`} className="pm7-key is-on" transform={at(2148 + i * 58.4, 1528)}>
          <rect x={-25.5} y={-28} width={51} height={57} rx={1} className="pm7-big-well" />
          <path d="M-24 -27.6H24V-23H-24ZM-24 24H24V28H-24Z" className="pm7-big-glow" />
          <rect x={-20.5} y={-23} width={42} height={43} rx={1.5} fill="url(#pm7-orange)" />
          <path d="M-18 -20Q0 -14.5 18.5 -20M-18 17Q0 11.5 18.5 17M-18 -20Q-12.5 -1 -18 17M18.5 -20Q13 -1 18.5 17" className="pm7-big-line" />
          <rect x={-14.5} y={-16.5} width={29.5} height={30} rx={4} fill="url(#pm7-orange-c)" />
        </g>
      ))}
    </g>
  )
})

const UtilityParts = memo(function UtilityParts() {
  return (
    <g>
      <g transform={at(3409, 209)}><rect x={-11.6} y={-6.8} width={23.2} height={13.6} className="pm7-ledwin" /><rect x={-8.2} y={-4.2} width={16.4} height={8.4} className="pm7-power" /></g>
      <Key id="system" x={3417.6} y={357.3} w={33} h={20} face={3.6} />
      <g transform={at(3394.6, 472.5)}><rect x={-11.4} y={-6.6} width={22.8} height={13.2} className="pm7-ledwin" /><rect x={-8.2} y={-4} width={16.4} height={8} className="pm7-ledwin-off" /></g>
      <Pointer id="talkback-level" x={3412.4} y={528} turn={0} />
      <Key id="talkback-on" x={3406.6} y={560} w={33} h={20} face={3.6} label="ON" size={9.4} />
      <Pointer id="monitor-a" x={3377} y={658} turn={0} />
      <Pointer id="monitor-b" x={3432.6} y={658} turn={0.05} />
    </g>
  )
})

const EMPTY = createPm7State()
const levelOf = (m: Pm7Meters, id: string) => (m.strips[id] === undefined ? 0 : ledsLit(m.strips[id]))

export function Front({ label, state = EMPTY }: Pm7FrontProps) {
  const meters = useSyncExternalStore(pm7Meters.subscribe, pm7Meters.getState, pm7Meters.getInitialState)
  const lane = (id: string, u: number, strip: Strip, line2: string, screenKnob: boolean) => {
    const send = isChannel(strip) ? strip.sends.level[0] : OFF_DB
    return (
      <LaneParts key={id} id={id} u={u} strip={strip} line2={line2} screenKnob={screenKnob} selected={state.selected === id}
        ring={send <= OFF_DB ? DARK : upTo(levelPos(send))} level={levelOf(meters, id)} dyn1={dynLit(meters.dyn1[id])} dyn2={dynLit(meters.dyn2[id])} />
    )
  }
  const sel = state.selected
  const gr = (v: number | undefined) => (v === undefined ? 0 : Math.min(12, Math.round((-v / 30) * 12)))
  return (
    <svg className="pm7-root" width={C.width} height={C.height} viewBox={`0 0 ${C.width} ${C.height}`} role="img" aria-label={`${label} · RIVAGE PM7`}>
      <Defs />
      <Body />
      <OverviewScreen state={state} first={0} meters={meters} />
      <SelectedScreen state={state} first={12} meters={meters} />
      {BAYS.map((us, b) => us.map((u, i) => {
        const n = b * 12 + i
        return lane(`ch ${n + 1}`, u, state.channels[n], String(n + 1), b < 2)
      }))}
      {MASTERS.map((u, i) => lane(i ? 'st b' : 'st a', u, state.stereos[i], '', false))}
      <ColumnParts bay={0} />
      <ColumnParts bay={1} />
      <ColumnParts bay={2} />
      <SelectedParts strip={stripOf(state, sel)} id={sel} level={levelOf(meters, sel)} gr1={gr(meters.dyn1[sel])} gr2={gr(meters.dyn2[sel])} state={state} />
      <CentreParts />
      <UtilityParts />
    </svg>
  )
}
