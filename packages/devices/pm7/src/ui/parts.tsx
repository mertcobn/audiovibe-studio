// The pieces the PM7's panel is made of, drawn from the photos (knobs and caps: tilta/tiltb close-ups).
// Every piece is drawn flat around its own origin and set on the panel with `at` (geo.ts).

import { memo, type ReactNode } from 'react'
import { at, CX } from './geo'

/** Panel printing: x is the centre (or the start / end by `a`), y the middle of the capitals. */
export function T({ x, y, s = 9, a, c = 'pm7-print', children }: { x: number; y: number; s?: number; a?: 'start' | 'end'; c?: string; children: ReactNode }) {
  return <text transform={at(x, y)} y={s * 0.36} fontSize={s} textAnchor={a} className={c}>{children}</text>
}

export type Led = 'green' | 'red' | 'amber' | 'blue'

/**
 * A key: black well, framed cap with its LED window (or lit lettering), and the front edge that catches the
 * light. `face` is the height of that edge: deeper on the deck, which the operator sees more from the front.
 */
export const Key = memo(function Key({ id, x, y, w = 32, h = 20, face = 4.5, led = 'red', on = false, label, size = 9.5 }: {
  id: string; x: number; y: number; w?: number; h?: number; face?: number; led?: Led; on?: boolean; label?: string; size?: number
}) {
  const fw = w - 6
  const top = -h / 2 + 1.7
  const bottom = h / 2 - 1.2
  const mid = (top + bottom - face) / 2 + 0.6
  return (
    <g data-key={id} className={`pm7-key${on ? ` is-on pm7-${led}` : ''}`} transform={at(x, y)} role="button" aria-pressed={on}>
      <rect x={-w / 2} y={-h / 2} width={w} height={h} rx={2.6} className="pm7-well" />
      <path d={`M${-fw / 2} ${top}H${fw / 2}V${bottom}H${-fw / 2}Z`} className="pm7-key-frame" />
      <rect x={-fw / 2 + 2} y={top + 2} width={fw - 4} height={bottom - face - top - 2} className="pm7-key-cap" />
      <rect x={-fw / 2 + 0.4} y={bottom - face} width={fw - 0.8} height={face} className="pm7-key-face" />
      {label
        ? <text y={mid + size * 0.36} fontSize={size} className="pm7-key-label">{label}</text>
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
      <path d={`M${-w / 2 + 5} ${h / 2 - 9.5}H${w / 2 - 5}L${w / 2 - 2} ${h / 2 - 0.8}H${-w / 2 + 2}Z`} className="pm7-grey-face" />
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
/** One bar, for pan and gain that rest in the middle. */
export const centred = (pos: number): Lit => { const k = Math.round(Math.min(1, Math.max(0, pos)) * (RING_BARS - 1)); return { from: k, to: k } }
export const DARK: Lit = { from: 0, to: -1 }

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
const lean = (x: number) => (x - CX) * 0.0014

export type Cap = 'green' | 'pink' | 'white' | 'dark' | 'silver'
/** A clear knob on the deck: (x, y) is its foot, the top stands 19 px above. `glow`: ring light inside it. */
export const DeckKnob = memo(function DeckKnob({ id, x, y, glow }: { id: string; x: number; y: number; glow?: boolean }) {
  return (
    <g data-knob={id} className="pm7-knob" transform={`matrix(1 0 ${(-lean(x) / 19).toFixed(3)} 1 ${x} ${y})`}>
      <use href="#pm7-deck-foot" />
      {glow && <use href="#pm7-deck-glow" />}
      <use href="#pm7-deck-top" />
    </g>
  )
})

/** The same knob on the upright panel, seen from the front: (x, y) is its coloured cap. */
export const PanelKnob = memo(function PanelKnob({ id, x, y, cap, glow }: { id: string; x: number; y: number; cap: Cap; glow?: boolean }) {
  return (
    <g data-knob={id} className="pm7-knob" transform={`matrix(1 0 ${(lean(x) / 19).toFixed(3)} 1 ${x} ${y})`}>
      <use href="#pm7-panel-body" />
      {glow && <use href="#pm7-panel-glow" />}
      <use href="#pm7-panel-rim" />
      <circle r={7.6} className={`pm7-cap-${cap}`} />
      <path d="M-5.6 -3.4A6.6 6.6 0 0 1 4.6 -4.6" className="pm7-cap-shine" />
    </g>
  )
})

/** The black pointer knobs: TALKBACK LEVEL, MONITOR A / B. `turn`: 0 … 1 of the travel. */
export const Pointer = memo(function Pointer({ id, x, y, turn }: { id: string; x: number; y: number; turn: number }) {
  const dots = Array.from({ length: 21 }, (_, i) => ((-150 + i * 15) * Math.PI) / 180)
  return (
    <g data-knob={id} className="pm7-knob" transform={at(x, y)}>
      <path d={dots.map((t, i) => (i % 2 ? '' : `M${(Math.sin(t) * 17.5).toFixed(1)} ${(-Math.cos(t) * 17.5 - 18).toFixed(1)}L${(Math.sin(t) * 20.5).toFixed(1)} ${(-Math.cos(t) * 20.5 - 18).toFixed(1)}`)).join('')} className="pm7-tick" />
      {dots.map((t, i) => (i % 2 ? <circle key={i} cx={Math.sin(t) * 19} cy={-Math.cos(t) * 19 - 18} r={0.9} className="pm7-dot" /> : null))}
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
/** LCD lettering inside an `Lcd` (origin: middle of the glass). */
export function L({ x, y, s, a, c = 'pm7-lcd-text', children }: { x: number; y: number; s: number; a?: 'start' | 'end'; c?: string; children: ReactNode }) {
  return <text x={x} y={y + s * 0.34} fontSize={s} textAnchor={a} className={c}>{children}</text>
}

export const METER_CLASS = ['r', 'r', 'y', 'y', 'y', 'y', 'y', 'g', 'g', 'g', 'g', 'g']
/** A column of LEDs from the top down; `lit` from the bottom. Colours: r(ed), y(ellow), g(reen). */
export const Leds = memo(function Leds({ x, y, colors, lit, w = 8.6, h = 4.4, pitch = 5.77 }: { x: number; y: number; colors: readonly string[]; lit: number; w?: number; h?: number; pitch?: number }) {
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
      {v('pm7-side', 680, 1580, [[680, '#272d39'], [740, '#3a4251'], [765, '#474f60'], [810, '#353d4b'], [1100, '#363e4c'], [1580, '#2e3540']])}
      {v('pm7-black', 100, 705, [[100, '#333a48'], [124, '#5a6275'], [142, '#2f3542'], [165, '#292f3b'], [300, '#252b37'], [600, '#232935'], [705, '#262c39']])}
      {v('pm7-back', 0, 100, [[0, '#767c86'], [5, '#3d4353'], [20, '#404959'], [100, '#424b5a']])}
      {v('pm7-trim', 98, 1580, [[98, '#8f96a3'], [112, '#c6cbd4'], [126, '#ffffff'], [142, '#d8dce4'], [200, '#c3c8d1'], [640, '#aeb5c1'], [710, '#c5cbd5'], [755, '#f6f8fb'], [800, '#d8dde6'], [900, '#aab1be'], [1200, '#b5bbc8'], [1580, '#c4c9d5']])}
      {v('pm7-rail', 1579, 1610, [[1579, '#8b92a1'], [1582, '#dde1ea'], [1587, '#b3bac8'], [1597, '#c3c9d6'], [1602, '#a8afbe'], [1604, '#5e6675'], [1610, '#2f3643']])}
      {v('pm7-arm', 1609, 1825, [[1609, '#101318'], [1612, '#020203'], [1750, '#030303'], [1762, '#333333'], [1772, '#444444'], [1784, '#2c2c2c'], [1796, '#020203'], [1805, '#010102'], [1806.5, '#4a5160'], [1812, '#353b48'], [1814, '#0a0c11'], [1825, '#090b10']])}
      {v('pm7-cheek-v', 98, 1825, [[98, '#5a6373', ], [125, '#474f60'], [150, '#2c3340'], [640, '#2a303d'], [735, '#3b4351'], [800, '#2c323f'], [1500, '#262c38'], [1700, '#2e3543'], [1790, '#394152'], [1825, '#2a303d']])}
      {h('pm7-cheek-l', [[0, '#4a5364'], [0.35, '#394150', 0.8], [0.62, '#1d232d', 0.9], [1, '#161b24', 0.95]])}
      {h('pm7-cheek-r', [[0, '#161b24', 0.95], [0.38, '#1d232d', 0.9], [0.65, '#394150', 0.8], [1, '#4a5364']])}
      {h('pm7-knob-g', [[0, '#e4e9f1', 0.8], [0.12, '#79839a', 0.45], [0.3, '#cfd6e2', 0.55], [0.4, '#4b5466', 0.45], [0.52, '#e3e8f0', 0.62], [0.64, '#444d5e', 0.5], [0.8, '#aab3c3', 0.5], [1, '#f1f4f9', 0.85]])}
      {h('pm7-body-g', [[0, '#8b93a3'], [0.1, '#2c3340'], [0.25, '#58616f'], [0.33, '#12161d'], [0.48, '#3b4452'], [0.6, '#0e1218'], [0.75, '#555e6d'], [0.9, '#1c212b'], [1, '#8b93a3']])}
      <linearGradient id="pm7-well-g" x1="0.2" y1="0" x2="0.7" y2="1">
        <stop offset="0" stopColor="#39404e" /><stop offset="0.55" stopColor="#6d7687" /><stop offset="1" stopColor="#a4acba" />
      </linearGradient>
      <radialGradient id="pm7-foot-shadow"><stop offset="0.45" stopColor="#0b0e14" stopOpacity="0.6" /><stop offset="1" stopColor="#0b0e14" stopOpacity="0" /></radialGradient>
      <radialGradient id="pm7-hot" cx="0.5" cy="0.45"><stop offset="0" stopColor="#ff5a33" stopOpacity="0.95" /><stop offset="0.6" stopColor="#d1361c" stopOpacity="0.75" /><stop offset="1" stopColor="#7e1f12" stopOpacity="0" /></radialGradient>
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
      <linearGradient id="pm7-orange"><stop offset="0" stopColor="#ff4a10" /><stop offset="0.5" stopColor="#ff7a1c" /><stop offset="1" stopColor="#ff4a10" /></linearGradient>
      <radialGradient id="pm7-orange-c" cx="0.5" cy="0.55" r="0.62"><stop offset="0" stopColor="#ffffa8" /><stop offset="0.55" stopColor="#ffff78" /><stop offset="0.82" stopColor="#ffd23e" /><stop offset="1" stopColor="#ff9a1e" /></radialGradient>

      <symbol id="pm7-screw" overflow="visible">
        <circle r={7.4} fill="#3a4251" stroke="#10141b" strokeWidth={1.7} />
        <circle r={4.4} fill="#4d5668" />
        <path d="M0 -3.2L1 -1.2L3.2 0L1 1.2L0 3.2L-1 1.2L-3.2 0L-1 -1.2Z" fill="#06080c" />
        <path d="M-6 5.4A8 8 0 0 0 6 5.4" fill="none" stroke="#6b7588" strokeWidth={0.7} />
      </symbol>
      <symbol id="pm7-screw-light" overflow="visible">
        <circle r={7} fill="#c3c9d5" stroke="#4e5665" strokeWidth={1.3} />
        <path d="M0 -4L1.2 -1.2L4 0L1.2 1.2L0 4L-1.2 1.2L-4 0L-1.2 -1.2Z" fill="#12161d" />
      </symbol>

      <symbol id="pm7-deck-foot" overflow="visible">
        <ellipse cx={3} cy={3} rx={24} ry={17} fill="url(#pm7-foot-shadow)" />
        <path d={scallop(15.6, 1.7, 10)} fill="#8d97a8" fillOpacity={0.3} stroke="#c3cad6" strokeOpacity={0.75} strokeWidth={0.7} />
        <path d="M-13.6 3.5Q0 19 13.6 3.5" fill="none" stroke="#eef1f6" strokeOpacity={0.8} strokeWidth={1.5} />
        <path d="M-11 7.5Q0 17.6 11 7.5" fill="none" stroke="#39414f" strokeOpacity={0.55} strokeWidth={1.4} />
      </symbol>
      <symbol id="pm7-deck-glow" overflow="visible">
        <path d="M-15 -7L-11 -3L-13 2L-8 7M11.5 -15L14.5 -9L15.6 -3L11 3L6 8" fill="none" stroke="#e2492c" strokeOpacity={0.8} strokeWidth={1.8} />
      </symbol>
      <symbol id="pm7-deck-top" overflow="visible">
        <path d="M-9.6 -17L-13.8 3Q0 15 13.8 3L9.6 -17Z" fill="url(#pm7-knob-g)" />
        <path d="M-5 -9L-6.5 8M0 -8V10M5 -9L6.5 8" stroke="#f4f6fa" strokeOpacity={0.4} strokeWidth={0.8} />
        <path d="M-13.8 3L-7 6.5L-4.5 9.6L0 8L4.5 9.6L7 6.5L13.8 3" fill="none" stroke="#f5f7fb" strokeOpacity={0.75} strokeWidth={1} />
        {[[-11, 8.4], [-6, 12], [0, 13.4], [6, 12], [11, 8.4]].map(([x, y]) => <circle key={x} cx={x} cy={y} r={1.2} fill="#fff" fillOpacity={0.95} />)}
        <path d={scallop(11.2, 1.1, 11)} transform="translate(0 -16.6)" fill="#6a7384" stroke="#e9edf3" strokeWidth={0.9} />
        <circle cy={-18.6} r={9.6} fill="#c9cfd9" stroke="#f7f9fc" strokeWidth={1.3} />
        <circle cy={-18.9} r={7.4} fill="url(#pm7-well-g)" stroke="#59616f" strokeWidth={0.7} />
      </symbol>

      <symbol id="pm7-panel-body" overflow="visible">
        <ellipse cy={-12} rx={27} ry={20} fill="url(#pm7-foot-shadow)" />
        <circle cy={-18} r={15.6} fill="#0c0f15" />
        <path d={scallop(14.8, 1.5, 11)} transform="translate(0 -17.4)" fill="url(#pm7-body-g)" stroke="#5d6677" strokeWidth={0.6} />
        <path d="M-14 -17L-9 1H9L14 -17Q0 -27 -14 -17Z" fill="url(#pm7-body-g)" fillOpacity={0.85} />
        <path d="M-11.6 -24.5Q0 -34 11.6 -24.5" fill="none" stroke="#9aa3b3" strokeOpacity={0.8} strokeWidth={1.2} />
        {[[-9.5, -29.6], [0, -32], [9.5, -29.6]].map(([x, y]) => <circle key={x} cx={x} cy={y} r={1.2} fill="#d9dee6" />)}
      </symbol>
      <symbol id="pm7-panel-glow" overflow="visible">
        <ellipse cy={-15} rx={12.5} ry={11} fill="url(#pm7-hot)" />
        <path d="M-7 -22L-4 -7M0 -23V-7M7 -22L4 -7" stroke="#320a05" strokeOpacity={0.6} strokeWidth={1.3} />
      </symbol>
      <symbol id="pm7-panel-rim" overflow="visible">
        <path d={scallop(11.4, 1.2, 11)} fill="#aeb6c3" stroke="#3a414e" strokeWidth={0.7} />
        <circle r={9.4} fill="#e9ecf1" stroke="#8a92a1" strokeWidth={0.8} />
      </symbol>

      <symbol id="pm7-pointer" overflow="visible">
        <ellipse cy={-6} rx={30} ry={22} fill="url(#pm7-foot-shadow)" />
        <path d="M-15 -25A15 14.5 0 0 1 15 -25L13.6 0H-13.6Z" fill="#14171d" />
        <path d="M-11 -34V-6M-7 -37V-9M-2.5 -38V-10M2.5 -38V-10M7 -37V-9M11 -34V-6" stroke="#3b4250" strokeWidth={1.2} />
        <circle r={14} fill="#3c4453" stroke="#191d25" strokeWidth={1} strokeDasharray="3 1.4" />
        <circle r={11.6} fill="#424b5b" />
      </symbol>

      <symbol id="pm7-fader-cap" overflow="visible">
        <path d="M-12 -26L20 -22L26 30L-6 30Z" fill="#0a0d13" fillOpacity={0.32} />
        <path d="M-14.8 -31Q0 -28.6 14.8 -31L15.2 -7.5H-15.2Z" fill="url(#pm7-fader-a)" />
        <path d="M-14.8 -31Q0 -28.6 14.8 -31L15.2 -7.5H-15.2Z" fill="url(#pm7-fader-shine)" />
        <path d="M-15.2 -7.5H15.2L15 7Q0 9.6 -15 7Z" fill="url(#pm7-fader-b)" />
        <path d="M-15.6 9.4Q0 6.6 15.6 9.4L15 25.5Q12.4 27.6 11.4 23.5H-11.4Q-12.4 27.6 -15 25.5Z" fill="#c5cad4" />
        <path d="M-15.6 9.4Q0 6.6 15.6 9.4L15.4 13Q0 9.8 -15.4 13Z" fill="#eef1f5" />
        <path d="M-11 22.5A11 11 0 0 1 11 22.5Z" fill="#474f5f" />
        <path d="M-7.4 22.5A11 12 0 0 1 -5 14.4M-2.6 22.5V12M2.6 22.5V12M7.4 22.5A11 12 0 0 0 5 14.4" fill="none" stroke="#8c94a4" strokeWidth={1} />
        <path d="M-14.8 -31Q0 -28.6 14.8 -31" fill="none" stroke="#fff" strokeWidth={0.8} />
      </symbol>
    </defs>
  )
})
