// The DM7's moving parts, drawn as Yamaha's front photo shows them (seen from the chair, light from above):
// keys with a lit rim, knobs, the chrome TOUCH AND TURN knobs and the metal fader caps. Places: geo.ts.

import { memo, useRef, useState, type PointerEvent as RPointerEvent, type WheelEvent as RWheelEvent } from 'react'
import { DM7_CANVAS as C } from '../../layout'
import { faderDb, faderY } from './scale'
import { CX, grow, leanAt, px, r2, ROW, SLOT_DX } from './geo'
import { T } from './T'

/** svg units per client pixel of the panel (the panel may be scaled; jsdom has no layout: 1). */
export function unit(el: Element): number {
  const svg = el.closest('svg')
  const h = svg?.getBoundingClientRect().height ?? 0
  return h > 0 ? (Number(svg?.getAttribute('viewBox')?.split(' ')[3]) || C.height) / h : 1
}

export type KeyKind = 'sel' | 'cue' | 'on' | 'sq' | 'dk'
/** Half width and height of the well, then of the cap: half width, top, bottom; the face's top and bottom. */
const KEY = {
  sel: { w: 17.5, h: 16.8, r: 0.6, c: 14.8, t: 0.4, b: 15.8, f0: 1.7, f1: 10.2 },
  on: { w: 17.6, h: 17, r: 0.6, c: 15, t: 0.3, b: 16.2, f0: 2, f1: 10.6 },
  cue: { w: 13.1, h: 14.2, r: 0.6, c: 11.5, t: 0.2, b: 13.2, f0: 1.4, f1: 8.1 },
  dk: { w: 13.6, h: 14.4, r: 0.6, c: 10.9, t: 0.3, b: 13.4, f0: 1.5, f1: 7.8 },
  sq: { w: 13.3, h: 19.6, r: 2.2, c: 10.6, t: 2.6, b: 18.5, f0: 4.2, f1: 13.2 },
} as const
const LEGEND = { sel: ['SEL', 5.9, 6.9, 1.34], on: ['ON', 6.2, 7.3, 1.36], cue: ['CUE', 4.7, 5.2, 1.2] } as const

const KeyArt = memo(function KeyArt({ kind }: { kind: KeyKind }) {
  const k = KEY[kind]
  const i = k.c - 1.9
  const led = kind === 'sq' ? [2.5, 6.3, 5.1] : [2.4, 2.9, 3.4]
  return (
    <g>
      <rect x={-k.w} y={0} width={k.w * 2} height={k.h} rx={k.r} className="dm7-key-well" />
      {kind === 'sq' && <path d={`M${-k.w + 3.6} 1.5H${k.w - 3.6}`} className="dm7-key-lip" />}
      <rect x={-k.c} y={k.t} width={k.c * 2} height={k.b - k.t} rx={0.9} className="dm7-key-cap" />
      <rect x={-k.c + 0.1} y={k.f1 + 0.4} width={k.c * 2 - 0.2} height={k.b - k.f1 - 0.4} rx={0.6} className="dm7-key-front" />
      <rect x={-i} y={k.f0} width={i * 2} height={k.f1 - k.f0} className="dm7-key-face" />
      {kind === 'sel' || kind === 'on' || kind === 'cue'
        ? <T x={0.3} y={LEGEND[kind][1]} s={LEGEND[kind][2]} k={LEGEND[kind][3]} c="dm7-key-text">{LEGEND[kind][0]}</T>
        : <rect x={-led[0]} y={led[1]} width={led[0] * 2} height={led[2]} rx={0.6} className="dm7-key-led" />}
    </g>
  )
})

/** A key; (x, y): the middle of its well's top edge, m: how the deck leans there. */
export function Key({ id, kind, x, y, m = 0, on, onClick, onDown, onUp }: {
  id: string; kind: KeyKind; x: number; y: number; m?: number; on: boolean
  onClick?: () => void; onDown?: () => void; onUp?: () => void
}) {
  const h = KEY[kind].h
  return (
    <g data-key={id} className={`dm7-key dm7-key-${kind}${on ? ' is-on' : ''}`} role="button" transform={`matrix(1 0 ${m} 1 ${x} ${y})`}
      onClick={onClick} onPointerDown={onDown} onPointerUp={onUp} onPointerLeave={onUp}>
      {kind !== 'sq' && <ellipse cx={0} cy={h - 1} rx={kind === 'on' ? 17.5 : 13} ry={kind === 'on' ? 17 : 11} className="dm7-key-glow" />}
      <KeyArt kind={kind} />
    </g>
  )
}

/** The knob's grip: dark flutes round the cone; they turn with it. */
const flutes = (turn: number, lean: number, chrome: boolean) => {
  const [n, r0, r1, y0, y1, q0, q1] = chrome ? [12, 8.6, 10.6, -19.4, -2, 4.6, 5.6] : [14, 9, 9.9, -18.6, -4, 4.4, 4.8]
  let d = ''
  for (let i = 0; i < n; i++) {
    const t = ((i * 360) / n + turn) * (Math.PI / 180)
    const [s, c] = [Math.sin(t), Math.cos(t)]
    if (c > 0.12) d += `M${r2(lean + s * r0)} ${r2(y0 + c * q0)}L${r2(s * r1)} ${r2(y1 + c * q1)}`
  }
  return d
}

/** The black encoder of a strip; (0, 0) = the middle of its foot. */
const KnobArt = memo(function KnobArt({ lean, turn }: { lean: number; turn: number }) {
  const l = lean
  return (
    <g pointerEvents="none">
      <path d="M-12.4 0V3.6A12.4 7.6 0 0 0 12.6 3.6V0Z" fill="url(#dm7-knob-rim)" />
      <path d={`M${r2(l - 9)} -19.6L${r2(l * 0.55 - 9.7)} -8.4Q-12.6 -5.4 -12.9 -1.6Q-12.6 3 -9 4.8Q0 8 9.2 4.8Q12.9 3 13 -1.6Q12.7 -5.6 ${r2(l * 0.55 + 9.9)} -9.2L${r2(l + 9.2)} -19.6Q${r2(l + 9)} -22.8 ${r2(l + 7.6)} -23.4H${r2(l - 7.6)}Q${r2(l - 9)} -22.8 ${r2(l - 9)} -19.6Z`} className="dm7-knob-body" />
      <path d={flutes(turn, l, false)} className="dm7-knob-flute" />
      <path d="M-9.6 4.9l1.6 -0.7m1.2 1.8l1.7 -0.5m2.4 1.3h2m2.4 -0.2l1.8 -0.6m1.6 -0.8l1.5 -0.9" className="dm7-knob-teeth" />
      <ellipse cx={l + 0.1} cy={-19.2} rx={8.3} ry={6} className="dm7-knob-lip" />
      <ellipse cx={l} cy={-21.4} rx={8.2} ry={5} fill="url(#dm7-knob-top)" />
      <path d={`M${l - 7.6} -19.6A8.2 5 0 0 0 ${l + 7.6} -19.6`} className="dm7-knob-edge" />
    </g>
  )
})

/** TOUCH AND TURN: a chrome cone on a wide polished foot; (0, 0) = the middle of the foot. */
const ChromeArt = memo(function ChromeArt({ lean, turn }: { lean: number; turn: number }) {
  const l = lean
  return (
    <g pointerEvents="none">
      <ellipse cx={0.6} cy={1.8} rx={17.8} ry={13.4} fill="#000" opacity={0.28} />
      <ellipse cx={0} cy={1.4} rx={17.4} ry={12.9} fill="url(#dm7-chrome-edge)" />
      <ellipse cx={0} cy={-0.4} rx={17.3} ry={12.4} fill="url(#dm7-chrome-foot)" />
      <ellipse cx={0} cy={8.4} rx={13.4} ry={3.6} fill="url(#dm7-chrome-shine)" />
      <path d={`M${l - 8.6} -20L-10.6 -2.4Q-10 4 0 4.6Q10 4 10.6 -2.4L${l + 8.6} -20Z`} fill="url(#dm7-chrome-cone)" />
      <path d={flutes(turn, l, true)} className="dm7-chrome-flute" />
      <path d={flutes(turn + 9, l, true)} className="dm7-chrome-flute is-dark" />
      <path d="M-11 -4.6l1.4 0.6M-9.4 0.6l2 1.2M-5 3.4l2.6 0.8M2.6 4.2l2.6 -0.6M7.4 1.8l1.9 -1.2M9.6 -4l1.4 -0.6" className="dm7-chrome-teeth" />
      <ellipse cx={l} cy={-20.8} rx={9.2} ry={5.8} fill="#6f7271" />
      <ellipse cx={l} cy={-20.8} rx={8.9} ry={5.5} className="dm7-chrome-crown" />
      <ellipse cx={l} cy={-22.4} rx={8} ry={5} fill="#2e302f" />
      <ellipse cx={l} cy={-24.4} rx={7.7} ry={5.1} fill="url(#dm7-chrome-top)" stroke="#c3c7c5" strokeWidth={0.6} />
      <path d={`M${l - 5.2} -26.8Q${l} -30 ${l + 5.2} -26.8Q${l} -28 ${l - 5.2} -26.8Z`} fill="#fff" opacity={0.75} />
    </g>
  )
})

/** An endless encoder: wheel detents or vertical drag (4 px per step). (x, y): the middle of its foot. */
export function Knob({ id, x, y, chrome = false, onTurn }: { id: string; x: number; y: number; chrome?: boolean; onTurn: (steps: number) => void }) {
  const drag = useRef<{ y: number; rest: number } | null>(null)
  const [turned, setTurned] = useState(0)
  const turn = (n: number) => { setTurned((t) => (t + n * 9) % 360); onTurn(n) }
  const end = () => { drag.current = null }
  const lean = r2((x - CX) * 0.0042)
  const Art = chrome ? ChromeArt : KnobArt
  return (
    <g transform={`translate(${x} ${y})`}>
      <Art lean={chrome ? r2(lean * 0.6) : lean} turn={turned} />
      <path data-knob={id} className="dm7-knob-hit" d={chrome ? 'M-10 -30H10L13 -12L17.6 0A17.6 13 0 0 1 -17.6 0L-13 -12Z' : 'M-9.4 -26H9.4L13 -3V4A13 8 0 0 1 -13 4V-3Z'}
        onWheel={(e: RWheelEvent) => turn(e.deltaY < 0 ? 1 : -1)}
        onPointerDown={(e: RPointerEvent) => {
          drag.current = { y: e.clientY, rest: 0 }
          ;(e.target as Element).setPointerCapture?.(e.pointerId)
        }}
        onPointerMove={(e: RPointerEvent) => {
          const d = drag.current
          if (!d) return
          const p = (d.y - e.clientY) * unit(e.target as Element) + d.rest
          const steps = Math.trunc(p / 4)
          if (steps) turn(steps)
          drag.current = { y: e.clientY, rest: p - steps * 4 }
        }}
        onPointerUp={end} onPointerCancel={end} onLostPointerCapture={end} />
    </g>
  )
}

/** The fader cap standing at y 0 on the slot's line; m: lean of the slot, from the middle of the console. */
export const CapArt = memo(function CapArt({ m, red }: { m: number; red: boolean }) {
  // the cap stands up from the deck: each of its faces sits a little off the slot's line, its inner side shows
  const at = (dx: number, y: number) => `${r2(dx + m * (y < -8.3 ? (y + 25.6) * 0.2 : y < 1.2 ? 9.3 + (y + 7.5) * 1.84 : 26))} ${r2(y)}`
  const slot = (dx: number, y: number) => `${r2(dx + m * y)} ${y}`
  const w = 12.7
  const s = m < 0 ? 1 : -1
  const side = Math.min(3.2, Math.abs(m) * 20)
  return (
    <g pointerEvents="none">
      <path d={`M${slot(-19, 14)}L${slot(-3.2, 14)}L${slot(-3.2, 34)}L${slot(-19, 34)}ZM${slot(3.2, 14)}L${slot(17, 14)}L${slot(17, 34)}L${slot(3.2, 34)}Z`} className="dm7-cap-light" />
      <path d={`M${at(-w - 1, 16)}Q${at(0, 21.4)} ${at(w + 1.4, 16)}L${at(w + 0.6, 19.6)}Q${at(0, 17.4)} ${at(-w + 0.6, 20)}Z`} className="dm7-cap-cast" />
      {/* back lip, the far lobe */}
      <path d={`M${at(-w + 1, -27.4)}Q${at(-w * 0.4, -27.6)} ${at(-1, -26.6)}Q${at(w * 0.5, -27.9)} ${at(w + 1, -27.6)}L${at(w + 0.4, -24)}L${at(-w + 0.4, -24)}Z`} fill="url(#dm7-cap-lip)" />
      <path d={`M${at(-w, -25.6)}L${at(w, -25.6)}L${at(w + 0.4, -8.6)}Q${at(0, -7.6)} ${at(-w + 0.2, -8.6)}Z`} fill="url(#dm7-cap-far)" />
      <path d="M-8.4 -22.6q2.6 -1.7 5.6 -0.9t3.4 0.3t3.6 -0.3t4.4 0.9l0.4 0.9q-3.6 0.6 -7.4 0t-9.6 0.3Z" className="dm7-cap-smudge" />
      <path d="M-12.2 -13.6H12.4M-12.4 -11.6H12.6" className="dm7-cap-speck" /><path d="M-12.4 -12.6H12.4M-12.6 -10.4H12.6" className="dm7-cap-speck is-dark" />
      {/* the groove's inner side */}
      <path d={`M${at(s * w, -8)}L${at(s * (w + 0.5 + side * 0.4), -4.4)}L${at(s * (w - 0.3), 2)}L${at(s * (w - 1), 0)}Z`} className="dm7-cap-side" />
      <path d={`M${at(-w - 0.2, -8)}Q${at(0, -6.9)} ${at(w + 0.2, -8)}L${at(w + 0.4, 1)}Q${at(0, 2.8)} ${at(-w - 0.4, 1)}Z`} fill="url(#dm7-cap-mid)" />
      <path d={`M${at(-w * s - 0.3 * s, -7.4)}L${at(-w * s, -8.2)}Q${at(0, -7.2)} ${at(w * s, -8.4)}L${at(s * (w + 0.8), -4.9)}`} className={red ? 'dm7-cap-line is-red' : 'dm7-cap-line'} />
      {/* the near lobe: a bright edge over the face with its thumb hollow */}
      <path d={`M${at(-w, 1.4)}Q${at(0, 2.6)} ${at(w, 1.4)}L${at(w + 0.6, 17.6)}Q${at(w * 0.5, 17.6)} ${at(w * 0.2, 16.4)}Q${at(0, 15.8)} ${at(-w * 0.2, 16.4)}Q${at(-w * 0.5, 17.6)} ${at(-w - 0.2, 18)}Z`} fill="url(#dm7-cap-near)" />
      <path d={`M${at(-9.6, 14.4)}Q${at(-9.4, 3.4)} ${at(0, 3)}Q${at(9.6, 3.4)} ${at(9.4, 14.4)}Q${at(0, 17.6)} ${at(-9.6, 14.4)}Z`} fill="url(#dm7-cap-thumb)" />
      <path d={`M${at(-7.4, 5.4)}Q${at(-4.4, 3.1)} ${at(0, 3)}Q${at(4.6, 3.1)} ${at(7.6, 5.4)}`} className="dm7-cap-brow" />
    </g>
  )
})

/** Mouse wheel / touchpad: a 100 px notch moves the cap 15 % of its travel (as the CL5's 1.5 steps a px). */
export const FADER_WHEEL = 0.0015
/**
 * A fader, held only by its cap as on the CL5 (Mert, 10 Dec 2026): a press on the slot does nothing (no
 * jump), the cap follows the pointer from where it was taken (SHIFT: fine, 1/5), the wheel moves it only
 * over the cap, and the slot lets touch gestures through so a zoomed view pans over it.
 */
export function Fader({ id, xb, db, onChange, onTouch, red = false }: { id: string; xb: number; db: number; onChange?: (db: number) => void; onTouch?: () => void; red?: boolean }) {
  const drag = useRef<{ y: number; from: number } | null>(null)
  const end = () => { drag.current = null }
  const y = faderY(db)
  const line = xb + SLOT_DX
  const x = (at: number) => px(line, at)
  const travel = ROW.slotBottom - ROW.slotTop
  const moveTo = (to: number) => onChange?.(faderDb(Math.min(ROW.slotBottom, Math.max(ROW.slotTop, to))))
  const m = leanAt(line)
  return (
    <g data-fader={id} className="dm7-fader">
      <path d={`M${x(ROW.slotTop) - 13} ${ROW.slotTop}H${x(ROW.slotTop) + 13}L${x(ROW.slotBottom) + 13} ${ROW.slotBottom}H${x(ROW.slotBottom) - 13}Z`} className="dm7-hitbox" />
      <g transform={`translate(${x(y)} ${r2(y)}) scale(${r2((grow(y) / grow(733.5)) * 100) / 100})`}>
        <CapArt m={m} red={red} />
        <path data-fader-cap={id} d={`M-13 -27.5H13.6L${r2(13.4 + m * 26)} 18h-26.8Z`} className="dm7-cap-hit" data-wheel=""
          onPointerDown={(e) => {
            if (e.button !== 0) return
            e.stopPropagation()
            ;(e.target as Element).setPointerCapture?.(e.pointerId)
            drag.current = { y: e.clientY, from: y }
            onTouch?.()
          }}
          onPointerMove={(e) => {
            const d = drag.current
            if (!d) return
            moveTo(d.from + (e.clientY - d.y) * unit(e.target as Element) * (e.shiftKey ? 0.2 : 1))
          }}
          onPointerUp={end} onPointerCancel={end} onLostPointerCapture={end}
          onWheel={(e) => {
            const p = e.deltaMode === 1 ? e.deltaY * 33 : e.deltaMode === 2 ? e.deltaY * 800 : e.deltaY
            moveTo(y + p * FADER_WHEEL * travel * (e.shiftKey ? 0.2 : 1))
          }} />
      </g>
    </g>
  )
}

const stops = (l: [number, string][]) => l.map(([o, c]) => <stop key={o} offset={o} stopColor={c} />)
export function ControlDefs() {
  return (
    <defs>
      <radialGradient id="dm7-onglow"><stop offset="0" stopColor="#ff5a3c" stopOpacity=".55" /><stop offset=".5" stopColor="#ff5a3c" stopOpacity=".16" /><stop offset="1" stopColor="#ff5a3c" stopOpacity="0" /></radialGradient>
      <radialGradient id="dm7-greenglow"><stop offset="0" stopColor="#00ff9d" stopOpacity=".2" /><stop offset="1" stopColor="#00ff9d" stopOpacity="0" /></radialGradient>
      <radialGradient id="dm7-capglow" gradientUnits="userSpaceOnUse" cx="0" cy="18" r="17"><stop offset="0" stopColor="#fff" stopOpacity=".26" /><stop offset=".6" stopColor="#fff" stopOpacity=".13" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></radialGradient>
      <linearGradient id="dm7-onfront" x1="0" y1="0" x2="0" y2="1">{stops([[0, '#ffd9bd'], [0.35, '#ffc398'], [1, '#ff9a5e']])}</linearGradient>
      <linearGradient id="dm7-keyfront" x1="0" y1="0" x2="0" y2="1">{stops([[0, '#d2d2d2'], [1, '#c0c0c0']])}</linearGradient>
      <linearGradient id="dm7-knob-rim" x1="0" y1="0" x2="1" y2="0">{stops([[0, '#3c3c3c'], [0.25, '#585858'], [0.6, '#545454'], [1, '#474747']])}</linearGradient>
      <linearGradient id="dm7-knob-top" x1="0" y1="0" x2="0.2" y2="1">{stops([[0, '#626265'], [1, '#535356']])}</linearGradient>
      <radialGradient id="dm7-chrome-foot" cx=".5" cy=".46" r=".56">{stops([[0, '#0d0d0d'], [0.66, '#1c1c1c'], [0.8, '#555'], [0.92, '#8c8c8c'], [1, '#6c6c6c']])}</radialGradient>
      <radialGradient id="dm7-chrome-shine"><stop offset="0" stopColor="#fff" /><stop offset=".55" stopColor="#fff" stopOpacity=".8" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></radialGradient>
      <linearGradient id="dm7-chrome-cone" x1="0" y1="0" x2="1" y2="0">{stops([[0, '#4a4d4b'], [0.14, '#8f9290'], [0.3, '#555856'], [0.5, '#7b7e7c'], [0.7, '#4c4f4d'], [0.88, '#8a8d8b'], [1, '#3e413f']])}</linearGradient>
      <linearGradient id="dm7-chrome-edge" x1="0" y1="0" x2="1" y2="0">{stops([[0, '#8a8a8a'], [0.3, '#cfcfcf'], [0.6, '#e6e6e6'], [1, '#949494']])}</linearGradient>
      <linearGradient id="dm7-chrome-top" x1="0" y1="0" x2="0" y2="1">{stops([[0, '#c6cac8'], [0.3, '#747a77'], [0.6, '#565c59'], [1, '#8d9390']])}</linearGradient>
      <linearGradient id="dm7-cap-lip" x1="0" y1="0" x2="0" y2="1">{stops([[0, '#a09a99'], [0.5, '#747474'], [1, '#8a8a8a']])}</linearGradient>
      <linearGradient id="dm7-cap-far" x1="0" y1="0" x2="0" y2="1">{stops([[0, '#f1f1f1'], [0.12, '#fff'], [0.6, '#fdfdfd'], [0.72, '#cfcfcf'], [0.86, '#9f9f9f'], [1, '#8a8a8a']])}</linearGradient>
      <linearGradient id="dm7-cap-mid" x1="0" y1="0" x2="0" y2="1">{stops([[0, '#7c7c7c'], [0.6, '#878787'], [0.85, '#7a7a7a'], [1, '#6e6e6e']])}</linearGradient>
      <linearGradient id="dm7-cap-near" x1="0" y1="0" x2="0" y2="1">{stops([[0, '#fff'], [0.13, '#fbfbfb'], [0.24, '#b4b4b4'], [0.34, '#868686'], [0.8, '#727272'], [1, '#8a8a8a']])}</linearGradient>
      <linearGradient id="dm7-cap-thumb" x1="0" y1="0" x2="0" y2="1">{stops([[0, '#777'], [0.6, '#7c7c7c'], [1, '#6c6c6c']])}</linearGradient>
    </defs>
  )
}
