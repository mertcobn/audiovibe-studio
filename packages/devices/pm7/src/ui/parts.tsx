// The pieces the PM7's panel is made of, drawn from the photos (knobs and caps: tilta/tiltb close-ups).
// Every piece is drawn flat around its own origin and set on the panel with `at` (geo.ts).

import { memo, useSyncExternalStore, type ReactNode } from 'react'
import { pm7Meters, type Pm7Meters } from '../meters'
import type { Param } from '../model/params'
import { OFF_DB } from '../model/state'
import { squeeze, textWidth } from './fit'
import { at, CX } from './geo'

/** The panel is printed in an extended Helvetica: Arial set lower and stretched has its proportions. */
export const WIDE = 1.12
const LOW = 0.88
const wide = (s: number) => ({ y: s * LOW * 0.36, fontSize: Math.round(s * LOW * 100) / 100 })
/** Panel printing: x is the centre (or the start / end by `a`), y the middle of the capitals. */
export function T({ x, y, s = 9, a, c = 'pm7-print', children }: { x: number; y: number; s?: number; a?: 'start' | 'end'; c?: string; children: ReactNode }) {
  return <text transform={`${at(x, y)} scale(${WIDE} 1)`} {...wide(s)} textAnchor={a} className={c}>{children}</text>
}

export type Led = 'green' | 'red' | 'amber' | 'blue'

/**
 * A key: black well, framed cap with its LED window (or lit lettering), and the front edge that catches the
 * light. `face` is the height of that edge: deeper on the deck, which the operator sees more from the front.
 */
export const Key = memo(function Key({ id, x, y, w = 32, h = 20, face = 4.5, led = 'red', on = false, flash = false, label, size = 9.5 }: {
  id: string; x: number; y: number; w?: number; h?: number; face?: number; led?: Led; on?: boolean; flash?: boolean; label?: string; size?: number
}) {
  const fw = w - 6
  const top = -h / 2 + 1.7
  const bottom = h / 2 - 1.2
  const mid = (top + bottom - face) / 2 + 0.6
  return (
    <g data-key={id} className={`pm7-key${on ? ` is-on pm7-${led}` : ''}${flash ? ' is-flash' : ''}`} transform={at(x, y)} role="button" aria-pressed={on}>
      <rect x={-w / 2} y={-h / 2} width={w} height={h} rx={2.6} className="pm7-well" />
      <path d={`M${-fw / 2} ${top}H${fw / 2}V${bottom}H${-fw / 2}Z`} className="pm7-key-frame" />
      <rect x={-fw / 2 + 2} y={top + 2} width={fw - 4} height={bottom - face - top - 2} className="pm7-key-cap" />
      <rect x={-fw / 2 + 0.4} y={bottom - face} width={fw - 0.8} height={face} className="pm7-key-face" />
      {label
        ? <text transform={`translate(0 ${mid}) scale(${WIDE} 1)`} {...wide(size)} className="pm7-key-label">{label}</text>
        : <rect x={-3} y={mid - 2.7} width={6} height={5.4} rx={0.8} className="pm7-key-led" />}
    </g>
  )
})

/** The plain light-grey keys: SHIFT, STORE, DEC, INC, RECALL. */
export const GreyKey = memo(function GreyKey({ id, x, y, w = 43, h = 35 }: { id: string; x: number; y: number; w?: number; h?: number }) {
  return (
    <g data-key={id} className="pm7-key" transform={at(x, y)} role="button">
      <rect x={-w / 2 - 1} y={-h / 2 + 2} width={w + 4} height={h} rx={3} className="pm7-soft-shadow" />
      <path d={`M${-w / 2 + 1} ${-h / 2}H${w / 2 - 1}Q${w / 2} ${-h / 2} ${w / 2} ${-h / 2 + 1.5}V${h / 2 - 2}Q${w / 2} ${h / 2} ${w / 2 - 2} ${h / 2}H${-w / 2 + 2}Q${-w / 2} ${h / 2} ${-w / 2} ${h / 2 - 2}V${-h / 2 + 1.5}Q${-w / 2} ${-h / 2} ${-w / 2 + 1} ${-h / 2}Z`} className="pm7-grey" />
      <path d={`M${-w / 2 + 3.6} ${h / 2 - 9.5}H${w / 2 - 3.6}L${w / 2 - 2.6} ${h / 2 - 0.8}H${-w / 2 + 2.6}Z`} className="pm7-grey-face" />
      <path d={`M${-w / 2 + 1} ${-h / 2 + 0.6}H${w / 2 - 1}`} className="pm7-grey-hi" />
    </g>
  )
})

// One LED ring: 21 bars around a horseshoe; the first eleven from the top down one side, mirrored.
// Offsets from the top bar and each bar's lean, measured on the ANALOG GAIN ring.
const SIDE: [number, number, number][] = [
  [0, 0, 0], [5.6, 0.5, 15], [11, 2.7, 33], [15.7, 6.4, 50], [19.3, 11.2, 66], [20.9, 16.3, 78],
  [21.5, 21.6, 88], [21.3, 27, 94], [20.7, 32, 96], [19.9, 37.1, 98], [18.8, 42.2, 100],
]
const BARS: [number, number, number][] = [...SIDE.slice(1).reverse().map(([x, y, a]): [number, number, number] => [-x, y, -a]), ...SIDE]
export const RING_BARS = BARS.length
const barPath = ([x, y, a]: [number, number, number]) => {
  const t = (a * Math.PI) / 180
  const [ux, uy] = [Math.sin(t) * 3.7, -Math.cos(t) * 3.7]
  const [vx, vy] = [Math.cos(t) * 1.75, Math.sin(t) * 1.75]
  const p = (i: number, j: number) => `${(x + i * ux + j * vx).toFixed(1)} ${(y + i * uy + j * vy).toFixed(1)}`
  return `M${p(1, 1)}L${p(1, -1)}L${p(-1, -1)}L${p(-1, 1)}Z`
}
const BAR_PATHS = BARS.map(barPath)
const HORSESHOE = 'M-21.5 46.5L-24.8 26C-26.6 9 -16 -4.4 0 -4.4C16 -4.4 26.6 9 24.8 26L21.5 46.5Z'

/** What a ring lights: `from`…`to` bars (0 = lower left, 10 = top, 20 = lower right), none when to < from. */
export interface Lit { from: number; to: number }
export const upTo = (pos: number): Lit => ({ from: 0, to: Math.round(Math.min(1, Math.max(0, pos)) * RING_BARS + 0.4) - 1 })
/** A ring that opens from the top to both sides (Q). */
export const spread = (pos: number): Lit => { const k = Math.round(1 + Math.min(1, Math.max(0, pos)) * 7); return { from: 10 - k, to: 10 + k } }
/** One bar, for pan and gain that rest in the middle. */
export const centred = (pos: number): Lit => { const k = Math.round(Math.min(1, Math.max(0, pos)) * (RING_BARS - 1)); return { from: k, to: k } }
export const DARK: Lit = { from: 0, to: -1 }
/** What a parameter's ring shows; dark for a strip that has none. */
export const litOf = (p: Param | undefined): Lit =>
  !p ? DARK : p.ring === 'spread' ? spread(p.pos) : p.ring === 'bar' ? centred(p.pos) : p.value <= OFF_DB ? DARK : upTo(Math.max(1 / RING_BARS, p.pos))

export const Ring = memo(function Ring({ x, y, from, to, rim }: { x: number; y: number; rim?: boolean } & Lit) {
  const lit = (i: number) => i >= from && i <= to
  return (
    <g transform={at(x, y)}>
      <path d={HORSESHOE} className="pm7-ring-bg" />
      {rim && <path d="M-25.6 18C-24.5 4 -13.5 -4.8 0 -4.8C13.5 -4.8 24.5 4 25.6 18" className="pm7-ring-rim" />}
      <path d={BAR_PATHS.filter((_, i) => !lit(i)).join('')} className="pm7-bar" />
      <path d={BAR_PATHS.filter((_, i) => lit(i)).join('')} className="pm7-bar is-on" />
    </g>
  )
})

/** Tall controls lean away from the middle of the photo. */
const lean = (x: number) => (x - CX) * 0.0008

export type Cap = 'green' | 'pink' | 'white' | 'dark' | 'silver'
/** A clear knob on the deck: (x, y) is its foot, the top stands 19 px above. `glow`: ring light inside it. */
export const DeckKnob = memo(function DeckKnob({ id, x, y, glow }: { id: string; x: number; y: number; glow?: boolean }) {
  return (
    <g data-knob={id} data-wheel="" className="pm7-knob" transform={`matrix(1 0 ${(-lean(x) / 19).toFixed(3)} 1 ${x} ${y})`}>
      <use href="#pm7-deck-foot" />
      {glow && <use href="#pm7-deck-glow" />}
      <use href="#pm7-deck-top" />
    </g>
  )
})

/** The same knob on the upright panel, seen from the front: (x, y) is its coloured cap. */
export const PanelKnob = memo(function PanelKnob({ id, x, y, cap, glow }: { id: string; x: number; y: number; cap: Cap; glow?: boolean }) {
  return (
    <g data-knob={id} data-wheel="" className="pm7-knob" transform={`matrix(1 0 ${(lean(x) / 19).toFixed(3)} 1 ${x} ${y})`}>
      <use href="#pm7-panel-body" />
      {glow && <use href="#pm7-panel-glow" />}
      <use href="#pm7-panel-rim" />
      <circle r={6.8} className={`pm7-cap-${cap}`} />
      <path d="M-4.6 -2.8A5.6 5.6 0 0 1 3.8 -3.8" className="pm7-cap-shine" />
    </g>
  )
})

/** The black pointer knobs: TALKBACK LEVEL, MONITOR A / B. `turn`: 0 … 1 of the travel. */
export const Pointer = memo(function Pointer({ id, x, y, turn }: { id: string; x: number; y: number; turn: number }) {
  // the scale lies on the panel, a little off the cap that stands out of it: 0 … 10 with four dots between two marks
  const marks = Array.from({ length: 51 }, (_, i) => ((-135 + i * 5.4) * Math.PI) / 180)
  const mark = (t: number, r: number) => `${(Math.sin(t) * r - 3.6).toFixed(1)} ${(-Math.cos(t) * r - 16.6).toFixed(1)}`
  return (
    <g data-knob={id} data-wheel="" className="pm7-knob" transform={at(x, y)}>
      <path d={marks.map((t, i) => (i % 5 ? '' : `M${mark(t, 18.6)}L${mark(t, 23)}`)).join('')} className="pm7-tick" />
      <path d={marks.map((t, i) => (i % 5 ? `M${mark(t, 20.2)}L${mark(t, 21.7)}` : '')).join('')} className="pm7-tick is-dot" />
      <use href="#pm7-pointer" />
      <rect x={-1.7} y={-11.5} width={3.4} height={13} rx={0.8} transform={`rotate(${-150 + turn * 300})`} className="pm7-pointer-line" />
    </g>
  )
})

/** An LCD in its black bezel. (x, y): middle of the glass. */
export function Lcd({ x, y, w, h, b = 5, up, children }: { x: number; y: number; w: number; h: number; b?: number; up?: boolean; children?: ReactNode }) {
  return (
    <g transform={at(x, y)}>
      {b > 0 && <rect x={-w / 2 - b} y={-h / 2 - b * 0.8} width={w + 2 * b} height={h + 1.6 * b} rx={2.5} className="pm7-lcd-bezel" />}
      <rect x={-w / 2} y={-h / 2} width={w} height={h} className={up ? 'pm7-lcd is-up' : 'pm7-lcd'} />
      {children}
    </g>
  )
}
/** The displays write wide and open, like their dot matrix. */
const LCD_WIDE = 1.14
/** LCD lettering inside an `Lcd` (origin: middle of the glass). */
export function L({ x, y, s, a, c = 'pm7-lcd-text', fit, children }: { x: number; y: number; s: number; a?: 'start' | 'end'; c?: string; fit?: object; children: ReactNode }) {
  return <text transform={`translate(${x} ${y}) scale(${LCD_WIDE} 1)`} y={s * 0.3} fontSize={s * 0.92} textAnchor={a} className={c} {...fit}>{children}</text>
}
/** A name on an LCD: a long one is written narrower, so that all of it (8 characters) stays within `max` of the glass. */
export function LcdName({ x, y, s, max, small, children }: { x: number; y: number; s: number; max: number; small?: boolean; children: string }) {
  // the spacing of .pm7-lcd-text.is-small and .is-name
  const [gap, word] = small ? [0.5, 0] : [0.9, 2.4]
  return <L x={x} y={y} s={s} c={`pm7-lcd-text ${small ? 'is-small' : 'is-name'}`} fit={squeeze(textWidth('lcd', children, s * 0.92, gap, word), max / LCD_WIDE)}>{children}</L>
}

export const METER_CLASS = ['r', 'r', 'y', 'y', 'y', 'y', 'y', 'g', 'g', 'g', 'g', 'g']
/** A column of LEDs from the top down; `lit` from the bottom. Colours: r(ed), y(ellow), g(reen). */
export const Leds = memo(function Leds({ x, y, colors, lit, w = 7.9, h = 3.9, pitch = 5.77 }: { x: number; y: number; colors: readonly string[]; lit: number; w?: number; h?: number; pitch?: number }) {
  const n = colors.length
  return (
    <g transform={at(x, y)}>
      {['r', 'y', 'g'].flatMap((c) => [true, false].map((on) => {
        const d = colors.map((k, i) => (k === c && i >= n - lit === on ? `M${-w / 2} ${(i * pitch - h / 2).toFixed(2)}h${w}v${h}h${-w}Z` : '')).join('')
        return d && <path key={`${c}${on}`} d={d} className={on ? `pm7-led-${c}` : 'pm7-led-off'} />
      }))}
    </g>
  )
})

/** A value read from the meters: whoever reads it is drawn again only when the value changes, not at every report. */
export const useMeter = <T extends string | number | boolean>(read: (m: Pm7Meters) => T): T =>
  useSyncExternalStore(pm7Meters.subscribe, () => read(pm7Meters.getState()), () => read(pm7Meters.getInitialState()))
/** `Leds` lit by the meters. */
export function MeterLeds({ read, ...leds }: { x: number; y: number; colors: readonly string[]; pitch?: number; read: (m: Pm7Meters) => number }) {
  return <Leds {...leds} lit={useMeter(read)} />
}

export const Screw = ({ x, y }: { x: number; y: number }) => <use href="#pm7-screw" x={x} y={y} />

/** USB trident, 26 wide. */
export const UsbMark = ({ x, y, s = 1 }: { x: number; y: number; s?: number }) => (
  <g transform={`${at(x, y)} scale(${s})`} className="pm7-usbmark">
    <circle cx={-9} cy={0} r={1.9} />
    <path d="M-9 0H9M-4 0L0 -3.2H3.5M-6 0L-2.5 3H2" className="is-line" />
    <path d="M8.5 -1.8L12.5 0L8.5 1.8Z" />
    <circle cx={4} cy={-3.2} r={1.3} />
    <rect x={1.6} y={1.8} width={2.4} height={2.4} />
  </g>
)

/** Gradients and symbols of the front. */
export const Defs = memo(function Defs() {
  const v = (id: string, y1: number, y2: number, stops: [number, string][]) => (
    <linearGradient id={id} gradientUnits="userSpaceOnUse" x1="0" x2="0" y1={y1} y2={y2}>
      {stops.map(([y, c]) => <stop key={y} offset={(y - y1) / (y2 - y1)} stopColor={c} />)}
    </linearGradient>
  )
  const h = (id: string, stops: [number, string, number?][]) => (
    <linearGradient id={id}>
      {stops.map(([o, c, op]) => <stop key={o} offset={o} stopColor={c} stopOpacity={op ?? 1} />)}
    </linearGradient>
  )
  const scallop = (r: number, d: number, n: number) => {
    let p = ''
    for (let i = 0; i < n * 2; i++) {
      const t = (i * Math.PI) / n
      const q = i % 2 ? r - d : r
      const m = t + Math.PI / n / 2
      p += `${i ? 'L' : 'M'}${(Math.cos(t - Math.PI / n / 2) * q).toFixed(1)} ${(Math.sin(t - Math.PI / n / 2) * q).toFixed(1)}L${(Math.cos(m) * q).toFixed(1)} ${(Math.sin(m) * q).toFixed(1)}`
    }
    return `${p}Z`
  }
  return (
    <defs>
      {v('pm7-face', 100, 1580, [[100, '#566072'], [108, '#657082'], [124, '#828d9f'], [140, '#5a6375'], [160, '#495163'], [300, '#464f60'], [600, '#434c5c'], [690, '#495263'], [720, '#545d6e'], [745, '#687385'], [762, '#778294'], [780, '#727d8f'], [805, '#667082'], [850, '#575f70'], [930, '#555e6f'], [1580, '#555e6f']])}
      {v('pm7-lane-a', 680, 1580, [[680, '#454e5f'], [712, '#495263'], [740, '#657082'], [765, '#758092'], [800, '#656f81'], [835, '#565f70'], [900, '#545d6e'], [1580, '#525b6c']])}
      {v('pm7-lane-b', 680, 1580, [[680, '#292f3c'], [712, '#2d3341'], [740, '#454e5f'], [762, '#545d6d'], [800, '#3c4454'], [835, '#303846'], [900, '#2f3643'], [1580, '#303642']])}
      {v('pm7-side', 680, 1580, [[680, '#272d39'], [740, '#3a4251'], [765, '#474f60'], [810, '#2f3542'], [1100, '#2f3642'], [1580, '#2e3540']])}
      {v('pm7-black', 100, 705, [[100, '#333a48'], [124, '#5a6275'], [142, '#2f3542'], [165, '#292f3b'], [300, '#252b37'], [600, '#232935'], [705, '#262c39']])}
      {v('pm7-back', 0, 100, [[0, '#767c86'], [5, '#3d4353'], [20, '#404959'], [100, '#424b5a']])}
      {v('pm7-trim', 98, 1580, [[98, '#8f96a3'], [112, '#c6cbd4'], [126, '#ffffff'], [142, '#d8dce4'], [200, '#c3c8d1'], [640, '#aeb5c1'], [710, '#c5cbd5'], [755, '#f6f8fb'], [800, '#d8dde6'], [900, '#aab1be'], [1200, '#b5bbc8'], [1580, '#c4c9d5']])}
      {v('pm7-rail', 1579, 1610, [[1579, '#8b92a1'], [1582, '#dde1ea'], [1587, '#b3bac8'], [1597, '#c3c9d6'], [1602, '#a8afbe'], [1604, '#5e6675'], [1610, '#2f3643']])}
      {v('pm7-under', 1825, 1967, [[1825, '#07080a'], [1840, '#15181c'], [1855, '#2a2f36'], [1868, '#4a505a'], [1880, '#535a65'], [1888, '#2e333a'], [1891, '#101215'], [1932, '#0c0e10'], [1942, '#2b3036'], [1954, '#59616b'], [1963, '#6b747f'], [1967, '#3a4048']])}
      {v('pm7-underlight', 1825, 1967, [[1825, '#e9f1ff'], [1860, '#7f93b8'], [1910, '#33405a'], [1967, '#151b28']])}
      {v('pm7-edge-plate', 1855, 1961, [[1855, '#383e48'], [1908, '#4c535f'], [1961, '#58606b']])}
      {v('pm7-edge-face', 1890, 1967, [[1890, '#22262c'], [1897, '#4a5059'], [1945, '#5c636d'], [1963, '#6b747f'], [1967, '#3a4048']])}
      {v('pm7-hanger', -19, 19, [[-19, '#4a5362'], [0, '#262c37'], [19, '#1a1f28']])}
      {v('pm7-arm', 1609, 1825, [[1609, '#101318'], [1612, '#020203'], [1750, '#030303'], [1762, '#333333'], [1772, '#444444'], [1784, '#2c2c2c'], [1796, '#020203'], [1805, '#010102'], [1806.5, '#4a5160'], [1812, '#353b48'], [1814, '#0a0c11'], [1825, '#090b10']])}
      {v('pm7-cheek', 98, 1825, [[98, '#4a5465'], [112, '#3b4453'], [124, '#566171'], [136, '#444d5d'], [152, '#2a303d'], [200, '#1c212b'], [600, '#1c222c'], [690, '#212732'], [738, '#39414f'], [760, '#505b6b'], [784, '#454e5e'], [812, '#2d3441'], [845, '#1f252f'], [900, '#1d232d'], [1500, '#20252f'], [1700, '#232833'], [1825, '#1b2029']])}
      {h('pm7-knob-g', [[0, '#dfe5ee', 0.75], [0.1, '#6f7a8d', 0.35], [0.26, '#3d4656', 0.5], [0.36, '#aeb7c6', 0.4], [0.5, '#e3e8f0', 0.5], [0.6, '#3d4656', 0.5], [0.78, '#8a94a5', 0.4], [0.9, '#59637a', 0.4], [1, '#e6ebf2', 0.8]])}
      {h('pm7-body-g', [[0, '#6f7787'], [0.1, '#232934'], [0.25, '#3a424f'], [0.33, '#141920'], [0.48, '#2c333f'], [0.6, '#12161d'], [0.75, '#3a414e'], [0.9, '#1a1f28'], [1, '#6f7787']])}
      <linearGradient id="pm7-well-g" x1="0.2" y1="0" x2="0.4" y2="1">
        <stop offset="0" stopColor="#60687b" /><stop offset="0.45" stopColor="#4a5364" /><stop offset="1" stopColor="#3c4451" />
      </linearGradient>
      <linearGradient id="pm7-chrome" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#d6d4d0" /><stop offset="0.35" stopColor="#8f8d8d" /><stop offset="0.6" stopColor="#6a6866" /><stop offset="0.8" stopColor="#c9c6c1" /><stop offset="1" stopColor="#7d7b79" /></linearGradient>
      <linearGradient id="pm7-satin" x1="0" y1="0" x2="0.6" y2="1"><stop offset="0" stopColor="#e2e3e3" /><stop offset="0.5" stopColor="#d2d3d3" /><stop offset="1" stopColor="#b3b2b0" /></linearGradient>
      <radialGradient id="pm7-ball-g" cx="0.5" cy="0.35"><stop offset="0" stopColor="#2c333f" /><stop offset="0.55" stopColor="#181d25" /><stop offset="0.85" stopColor="#2c333f" /><stop offset="1" stopColor="#737c8c" /></radialGradient>
      <radialGradient id="pm7-foot-shadow"><stop offset="0.45" stopColor="#0b0e14" stopOpacity="0.6" /><stop offset="1" stopColor="#0b0e14" stopOpacity="0" /></radialGradient>
      <radialGradient id="pm7-hot" cx="0.5" cy="0.45"><stop offset="0" stopColor="#e2583e" stopOpacity="0.85" /><stop offset="0.6" stopColor="#b03822" stopOpacity="0.65" /><stop offset="1" stopColor="#7e1f12" stopOpacity="0" /></radialGradient>
      <linearGradient id="pm7-touch-foot" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#dfe3ea" /><stop offset="0.3" stopColor="#8f98a8" /><stop offset="0.55" stopColor="#c9ced8" /><stop offset="0.8" stopColor="#8a93a3" /><stop offset="1" stopColor="#e8ebf0" /></linearGradient>
      {h('pm7-touch-g', [[0, '#e9edf3'], [0.14, '#7b8494'], [0.3, '#c5cbd6'], [0.46, '#6a7383'], [0.6, '#d9dee6'], [0.78, '#717a8a'], [1, '#eef1f5']])}
      <linearGradient id="pm7-touch-cap" x1="0" y1="0" x2="0.3" y2="1"><stop offset="0" stopColor="#8f98a8" /><stop offset="0.45" stopColor="#b9c0cc" /><stop offset="0.75" stopColor="#f3f5f8" /><stop offset="1" stopColor="#9aa3b2" /></linearGradient>
      <linearGradient id="pm7-silk-g" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#c4cbd3" /><stop offset="0.35" stopColor="#d9dee5" /><stop offset="0.65" stopColor="#a9b0bd" /><stop offset="1" stopColor="#c5cbd6" />
      </linearGradient>
      <linearGradient id="pm7-fader-a" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#f2f4f8" /><stop offset="0.12" stopColor="#a9afbb" /><stop offset="0.35" stopColor="#dfe3ea" /><stop offset="0.75" stopColor="#c3c8d2" /><stop offset="1" stopColor="#7d8492" />
      </linearGradient>
      <radialGradient id="pm7-fader-shine" cx="0.72" cy="0.58" r="0.4"><stop offset="0" stopColor="#fff" /><stop offset="0.45" stopColor="#fff" stopOpacity="0.85" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></radialGradient>
      <linearGradient id="pm7-fader-b" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#c9ced8" /><stop offset="0.35" stopColor="#8d94a3" /><stop offset="0.5" stopColor="#5d6473" /><stop offset="0.7" stopColor="#a7adba" /><stop offset="1" stopColor="#d5d9e1" />
      </linearGradient>
      <linearGradient id="pm7-orange"><stop offset="0" stopColor="#f0280a" /><stop offset="0.5" stopColor="#ff6414" /><stop offset="1" stopColor="#e8300c" /></linearGradient>
      <radialGradient id="pm7-orange-c" cx="0.5" cy="0.55" r="0.62"><stop offset="0" stopColor="#ffffb0" /><stop offset="0.72" stopColor="#ffff80" /><stop offset="0.88" stopColor="#ffe04a" /><stop offset="1" stopColor="#ff9a1e" /></radialGradient>

      <symbol id="pm7-screw" overflow="visible">
        <circle r={7.6} fill="#454e5f" stroke="#151a22" strokeWidth={1.5} />
        <circle r={5.6} fill="none" stroke="#6b7588" strokeWidth={0.9} />
        <circle r={4.6} fill="#424b5b" />
        <path d="M0 -3.4L0.8 -0.8L3.4 0L0.8 0.8L0 3.4L-0.8 0.8L-3.4 0L-0.8 -0.8Z" fill="#080a0f" />
        <path d="M-6 5.6A8.2 8.2 0 0 0 6 5.6" fill="none" stroke="#7b8598" strokeWidth={0.7} />
      </symbol>
      <symbol id="pm7-screw-light" overflow="visible">
        <circle r={7} fill="#c3c9d5" stroke="#4e5665" strokeWidth={1.3} />
        <path d="M0 -4L1.2 -1.2L4 0L1.2 1.2L0 4L-1.2 1.2L-4 0L-1.2 -1.2Z" fill="#12161d" />
      </symbol>

      <symbol id="pm7-screw-black" overflow="visible">
        <circle r={7.6} fill="#050608" />
        <circle r={6.4} fill="#1b1e23" stroke="#3a3f47" strokeWidth={0.7} />
        <path d="M-1 -4.2H1V-1H4.2V1H1V4.2H-1V1H-4.2V-1H-1Z" fill="#030405" />
        <path d="M-4.6 -3.4A5.7 5.7 0 0 1 2 -5.3" fill="none" stroke="#8b919b" strokeOpacity={0.6} strokeWidth={0.8} />
      </symbol>

      <symbol id="pm7-deck-foot" overflow="visible">
        <ellipse cx={15} cy={1} rx={30} ry={15} fill="url(#pm7-foot-shadow)" />
        <path d="M-14.8 -2Q-15.6 6 -10.6 11Q0 17 10.6 11Q15.6 6 14.8 -2Z" fill="#1b212b" fillOpacity={0.55} />
        <path d={scallop(15, 1.2, 12)} fill="#566070" fillOpacity={0.55} stroke="#c3cad6" strokeOpacity={0.45} strokeWidth={0.6} />
        <path d="M-10.8 11.2Q0 16.4 10.8 11.2" fill="none" stroke="#12161d" strokeOpacity={0.8} strokeWidth={1.6} />
      </symbol>
      <symbol id="pm7-deck-glow" overflow="visible">
        <path d="M-12.8 -7L-13.8 -1L-9.6 2.6M10.8 -13L13 -7L14.6 -2L11.4 1.6" fill="none" stroke="#e2492c" strokeOpacity={0.8} strokeWidth={1.7} />
        <path d="M-10 -8L-8.4 1M9.4 -9L8 0M-6 8.4L-2 10M6 8.4L2.4 10" stroke="#c23a20" strokeOpacity={0.6} strokeWidth={1.4} />
      </symbol>
      <symbol id="pm7-deck-top" overflow="visible">
        <path d="M-10.4 -14L-12.8 -4L-14.4 1Q-9 8.6 0 8.8Q9 8.6 14.4 1L12.8 -4L10.4 -14Z" fill="url(#pm7-knob-g)" />
        <path d="M-9.6 -9L-11.4 1.6L-6.8 5M-4.4 -6.4L-5.4 5.4M4.4 -6.4L5.4 5.4M9.6 -9L11.4 1.6L6.8 5" fill="none" stroke="#10141b" strokeOpacity={0.6} strokeWidth={1.5} />
        <path d="M-7.2 -7.4L-8.6 2.4M-1.6 -6V5M2.2 -6L2.6 4M7.8 -7.6L9.2 1.8" stroke="#e9edf4" strokeOpacity={0.5} strokeWidth={0.9} />
        <path d="M-14.4 1L-9.8 6.4L-4.8 5.8L0 9L4.8 5.8L9.8 6.4L14.4 1" fill="none" stroke="#eef1f6" strokeOpacity={0.4} strokeWidth={0.9} />
        <path d="M-13.4 5.6Q-8.6 12.4 0 12.8Q8.6 12.4 13.4 5.6" fill="none" stroke="#f2f4f8" strokeOpacity={0.5} strokeWidth={1.1} />
        {[[-13.6, 5], [-7.6, 10.6], [0, 12.6], [7.6, 10.6], [13.6, 5]].map(([x, y]) => <circle key={x} cx={x} cy={y} r={1} fill="#fff" fillOpacity={0.6} />)}
        <path d={scallop(11, 0.8, 12)} transform="translate(0 -13.2) scale(1 0.8)" fill="#525c6b" stroke="#dbe0e8" strokeWidth={0.7} />
        <circle cy={-16.6} r={9.6} fill="#7f8999" stroke="#dce1e9" strokeWidth={1} />
        <path d="M-9 -13.8A9.6 9.6 0 0 0 9 -13.8" fill="none" stroke="#fff" strokeOpacity={0.7} strokeWidth={1.2} />
        <circle cy={-17.4} r={7.3} fill="url(#pm7-well-g)" stroke="#3b4350" strokeWidth={0.8} />
      </symbol>
      {/* TOUCH AND TURN: a clear dome on a wide foot, over the plate's light */}
      <symbol id="pm7-touch" overflow="visible">
        <ellipse cx={10} cy={3} rx={28} ry={19} fill="url(#pm7-foot-shadow)" fillOpacity={0.55} />
        <circle r={20} fill="url(#pm7-touch-foot)" stroke="#7d8697" strokeWidth={0.8} />
        <path d="M-18.6 4Q-15 16.6 0 18Q15 16.6 18.6 4" fill="none" stroke="#fff" strokeWidth={2.2} strokeOpacity={0.9} />
        <path d="M-15.4 -8Q-17.4 4 -9 10.4M15 -9Q17.4 2 11 9.6" fill="none" stroke="#fff" strokeOpacity={0.55} strokeWidth={2.4} />
        <path d="M-12.4 20Q0 25 12.4 20L11.6 25.2Q0 28.6 -11.6 25.2Z" fill="#8a93a3" stroke="#626b7b" strokeWidth={0.9} />
        <path d="M-10 -15L-11.4 6Q0 14 11.4 6L10 -15Z" fill="url(#pm7-touch-g)" />
        <path d="M-7.4 -8L-8 7.4M-2.6 -6V9.6M7.6 -8L8.4 7" stroke="#2f3643" strokeOpacity={0.7} strokeWidth={1.9} />
        <path d="M-5 -7L-5.4 8M2 -6.6V9M5 -7.6L5.4 7.6" stroke="#fff" strokeOpacity={0.85} strokeWidth={1.3} />
        <path d="M-11.4 6Q-6 12.6 0 12.8Q6 12.6 11.4 6" fill="none" stroke="#5d6676" strokeWidth={1.2} />
        <path d="M-10.8 -16Q-10.4 -9.4 0 -8.4Q10.4 -9.4 10.8 -16Z" fill="#aab1be" stroke="#f4f6f9" strokeWidth={1} />
        <circle cy={-19.6} r={9.8} fill="url(#pm7-touch-cap)" stroke="#e9ecf2" strokeWidth={0.9} />
        <path d="M-8.6 -17Q0 -10.6 8.6 -17" fill="none" stroke="#566072" strokeOpacity={0.7} strokeWidth={1.2} />
      </symbol>

      <symbol id="pm7-panel-body" overflow="visible">
        <ellipse cx={-6} cy={-6} rx={30} ry={24} fill="url(#pm7-foot-shadow)" />
        <circle cy={-18.4} r={15.4} fill="#11151c" stroke="#3b4350" strokeWidth={0.8} />
        <path d={scallop(14.4, 1.3, 11)} transform="translate(0 -18)" fill="url(#pm7-ball-g)" stroke="#6b7484" strokeWidth={0.7} />
        <path d="M-13.4 -15L-9 0H9L13.4 -15Q8 -9 0 -9Q-8 -9 -13.4 -15Z" fill="url(#pm7-body-g)" />
        <path d="M-9.6 -26V-13M-5 -28.4V-10.6M5 -28.4V-10.6M9.6 -26V-13" stroke="#aeb7c6" strokeOpacity={0.18} strokeWidth={1.1} />
        <path d="M-11.4 -25.6Q0 -35 11.4 -25.6" fill="none" stroke="#c1c9d6" strokeOpacity={0.75} strokeWidth={1.3} />
        <path d="M-7 -23.4Q0 -27.6 7 -23.4" fill="none" stroke="#8ea0bb" strokeOpacity={0.5} strokeWidth={1.6} />
        {[[-9.5, -29], [0, -32.4], [9.5, -29], [-14.4, -20], [14.4, -20]].map(([x, y]) => <circle key={x} cx={x} cy={y} r={1.1} fill="#e8ecf2" />)}
      </symbol>
      <symbol id="pm7-panel-glow" overflow="visible">
        <ellipse cy={-13.4} rx={11} ry={9} fill="url(#pm7-hot)" />
        <path d="M-7.4 -21L-5 -8M-2.6 -22L-2 -8M2.6 -22L2 -8M7.4 -21L5 -8" stroke="#2c0a06" strokeOpacity={0.65} strokeWidth={1.4} />
      </symbol>
      {/* chrome bezel round the cap (photo, 1:1): a bright ring r 7.5-10.6 with ten small notches on its edge, a thin
          dark gap, the cap inside r 6.8 */}
      <symbol id="pm7-panel-rim" overflow="visible">
        <circle r={10.9} fill="#3d4451" />
        <circle r={10.2} fill="#cdd2db" stroke="#eef0f5" strokeWidth={0.8} />
        <circle r={10.3} fill="none" stroke="#4b5260" strokeWidth={1.3} strokeDasharray="1.1 5.37" />
        <circle r={8.4} fill="none" stroke="#a3a9b5" strokeWidth={0.7} />
        <circle r={7.5} fill="#151a22" />
      </symbol>

      <symbol id="pm7-pointer" overflow="visible">
        <ellipse cy={-4} rx={32} ry={24} fill="url(#pm7-foot-shadow)" />
        <path d="M-17.4 -15A14.2 13 0 0 1 10.8 -17L13.2 -2H-13.6Z" fill="#06080b" />
        <path d="M-13.6 -25L-10.4 -4M-9.4 -28L-6.6 -8M-5 -29.6L-2.4 -10M-0.4 -29.4L1.8 -10M4 -27.6L6 -8M8 -24.4L10 -4" stroke="#222833" strokeWidth={1.1} />
        <path d="M-15.6 -21Q-11 -28.6 -3.4 -28.8Q5 -28.6 9.2 -22" fill="none" stroke="#39414f" strokeWidth={0.9} />
        <circle r={13.6} fill="#454e5e" stroke="#0d1015" strokeWidth={1.3} strokeDasharray="4.6 1.6" />
        <circle r={12} fill="#4b5465" />
      </symbol>

      <symbol id="pm7-fader-cap" overflow="visible">
        <ellipse cx={20} cy={0} rx={18} ry={32} fill="url(#pm7-foot-shadow)" />
        <path d="M-14.6 -30.2Q-13 -31 -11 -30L-4 -29.4Q6 -29.8 11 -30.2L14.4 -30.6L14.8 -7.5H-14.9Z" fill="url(#pm7-fader-a)" />
        <path d="M-14.6 -30.2Q0 -28.6 14.4 -30.6L14.8 -7.5H-14.9Z" fill="url(#pm7-fader-shine)" />
        <path d="M-14.6 -30.2L-12.6 -30L-13 -8H-14.9ZM14.4 -30.4L13.2 -30.2L13.6 -8H14.8Z" fill="#6d7584" fillOpacity={0.55} />
        <path d="M-14.9 -7.5H14.8L14.6 7.6Q0 9.6 -14.8 7.6Z" fill="url(#pm7-fader-b)" />
        <path d="M-14.6 -5.4Q-4 -3 2 -5T14.6 -4.4V-2Q6 -3 0 -1.6T-14.6 -1.8Z" fill="#dfe3ea" fillOpacity={0.7} />
        <path d="M-14.6 2.4Q-8 0.4 -2 2.6T14.4 1.6V4Q6 3.4 0 4.8T-14.6 4.6Z" fill="#454d5b" fillOpacity={0.55} />
        <path d="M-15.8 7.4Q0 11.4 14.6 7.4L14.8 23.6Q12.6 26.4 11.2 22.6H-11.6Q-12.8 26.4 -15.4 23.6Z" fill="#b7bdc9" />
        <path d="M-15.8 7.4Q0 11.4 14.6 7.4L14.6 11.6Q0 13.4 -15.8 11.6Z" fill="#fafbfd" />
        <path d="M-15.6 14Q-13.6 18 -13.4 25M14.6 14Q13 18 12.8 25" fill="none" stroke="#737b8a" strokeWidth={1} />
        <path d="M-11 22.8Q-9.6 11.4 0 11.2Q9.2 11.4 10.6 22.8Z" fill="#2c333f" />
        <path d="M-7.6 21.6Q-6.6 15.6 -4 13.4M-3 21.6V12.8M2.4 21.6V12.8M7 21.6Q6.2 15.6 3.6 13.4" fill="none" stroke="#7d8595" strokeWidth={1.1} />
        <path d="M-14.6 -30.2Q-13 -31 -11 -30L-4 -29.4Q6 -29.8 11 -30.2L14.4 -30.6" fill="none" stroke="#fff" strokeWidth={0.8} />
      </symbol>
    </defs>
  )
})
