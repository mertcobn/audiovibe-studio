// The DM7 Control's moving parts: its LCDs, the user knobs (they also press), the two level pots, the jog wheel, the panner's stick and
// encoder, and the faders E / F. Places come from Control.tsx in the photo's pixels (Body.tsx `wall`, `deck`).

import { memo, useRef, useState, type PointerEvent as RPointerEvent, type WheelEvent as RWheelEvent } from 'react'
import { CapArt, FADER_WHEEL, unit } from '../panel/controls'
import { faderDb, faderY, scaleOf } from '../panel/scale'
import { T } from '../panel/T'
import { DECK_Y, K, lean, SCALE_Y, SLOT, slotX } from './Body'

const r2 = (n: number) => Math.round(n * 100) / 100
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))
/** As wide as it may be: the photo's letters are about 11 px apart, a long word is set narrower. */
const wide = (t: string, s: number, w: number) => r2(Math.min(1.24, w / (Math.max(1, t.length) * 0.6 * s)))

export interface LcdGeo { frame: [number, number, number, number]; glass: [number, number, number, number]; split: number; bars: [number, number, number, number] }
/** A mini LCD: two halves with a blue title and up to three lines, a colour bar under each. Coordinates: the half's own pixels. */
export const Lcd = memo(function Lcd({ id, g, text, bars, menu }: { id: string; g: LcdGeo; text: [string[], string[]]; bars: [string, string]; menu?: string[] }) {
  const [x0, x1, y0, y1] = g.glass
  const h = y1 - y0
  // the jog section's displays are seen at more of a slant
  const [step, s] = h < 90 ? [15.8, 13.5] : [20.2, 15]
  return (
    <g data-lcd={id}>
      <rect x={g.frame[0]} y={g.frame[2]} width={g.frame[1] - g.frame[0]} height={g.frame[3] - g.frame[2]} rx={4} className="dm7-lcdframe" />
      <rect x={x0} y={y0} width={x1 - x0} height={h} rx={3} className="dm7c-lcd" />
      {menu ? (
        <g data-ctl-menu>
          <rect x={x0 + 6} y={y0 + 7} width={x1 - x0 - 12} height={19} className="dm7-lcdhead" />
          {menu.map((t, i) => <T key={i} x={i ? x0 + 12 : (x0 + x1) / 2} y={r2(y0 + 17 + i * 21)} s={15} k={i ? 1.1 : 1.2} a={i ? 'start' : undefined} c={`dm7-dot${i ? '' : ' is-head'}`}>{t}</T>)}
        </g>
      ) : (
        <g>
          <rect x={x0 + 6} y={y0 + 8} width={x1 - x0 - 12} height={19} className="dm7-lcdhead" />
          <rect x={g.split - 2} y={y0 + 26} width={4} height={h - 34} className="dm7-lcdhead" />
          {text.map((t, k) => {
            const [a, b] = k ? [g.split, x1] : [x0, g.split]
            const c = (a + b) / 2 + (k ? 2 : 4)
            return <g key={k}>{t.slice(0, 4).map((l, i) => l && <T key={i} x={c} y={r2(y0 + 17.5 + (i ? 1.5 + i * step : 0))} s={s} k={wide(l, s, b - a - 8)} c={`dm7-dot${i ? ' is-line' : ' is-head'}`}>{l}</T>)}</g>
          })}
        </g>
      )}
      {bars.map((c, k) => { const [a, b] = k ? [g.bars[2], x1 + 2] : [x0 + 2, g.bars[1]]; return <rect key={k} data-bar={`${id}-${k + 1}`} x={a} y={y1 + 21} width={b - a} height={18.5} rx={3} fill={c} className="dm7-lcdbar" /> })}
      <rect x={x0} y={y0} width={x1 - x0} height={h} rx={3} className="dm7-lcddim" />
    </g>
  )
})

/** What a drag or the wheel of a round control gives: steps of 4 panel pixels. `onPress`: a click that did not turn it. */
function useTurn(onTurn: (n: number) => void, onPress?: () => void) {
  const drag = useRef<{ y: number; rest: number; moved: boolean } | null>(null)
  return {
    'data-wheel': '',
    onWheel: (e: RWheelEvent) => onTurn(e.deltaY < 0 ? 1 : -1),
    onPointerDown: (e: RPointerEvent) => {
      drag.current = { y: e.clientY, rest: 0, moved: false }
      ;(e.target as Element).setPointerCapture?.(e.pointerId)
    },
    onPointerMove: (e: RPointerEvent) => {
      const d = drag.current
      if (!d) return
      const p = (d.y - e.clientY) * unit(e.target as Element) + d.rest
      const steps = Math.trunc(p / 4)
      if (steps) onTurn(steps)
      drag.current = { y: e.clientY, rest: p - steps * 4, moved: d.moved || steps !== 0 }
    },
    onPointerUp: () => { const d = drag.current; drag.current = null; if (d && !d.moved) onPress?.() },
    onPointerCancel: () => { drag.current = null },
  }
}

const teeth = Array.from({ length: 12 }, (_, i) => (i * 30 * Math.PI) / 180)
/** A user knob, seen almost from above: a knurled skirt and a grey cap; it turns and presses. */
export function PushKnob({ id, x, y, onTurn, onPress }: { id: string; x: number; y: number; onTurn: (n: number) => void; onPress: () => void }) {
  const [turned, setTurned] = useState(0)
  const on = useTurn((n) => { setTurned((t) => (t + n * 9) % 360); onTurn(n) }, onPress)
  const a = (turned * Math.PI) / 180
  return (
    <g transform={`translate(${x} ${y})`}>
      <ellipse cx={0} cy={30} rx={34} ry={22} fill="#000" opacity={0.35} />
      <path d={teeth.map((t, i) => { const [p, q] = [t + a, t + a + 0.36]; return `${i ? 'L' : 'M'}${r2(Math.sin(p) * 41)} ${r2(-Math.cos(p) * 41)}L${r2(Math.sin(q) * 38.5)} ${r2(-Math.cos(q) * 38.5)}` }).join('') + 'Z'} className="dm7c-skirt" />
      <path d={teeth.map((t) => `M${r2(Math.sin(t + a) * 30)} ${r2(-Math.cos(t + a) * 30)}L${r2(Math.sin(t + a) * 39)} ${r2(-Math.cos(t + a) * 39)}`).join('')} className="dm7c-flute" />
      <circle r={31} className="dm7c-cone" />
      <circle cx={1} cy={2} r={25.5} fill="url(#dm7c-knobtop)" />
      <circle data-knob={id} r={42} className="dm7-knob-hit" {...on} />
    </g>
  )
}

/** LEVEL A / B: a pot from 0 to 10; `pos` 0…1. */
export function Pot({ id, x, y, pos, onTurn }: { id: string; x: number; y: number; pos: number; onTurn: (n: number) => void }) {
  const on = useTurn(onTurn)
  return (
    <g transform={`translate(${x} ${y})`}>
      <ellipse cx={0} cy={26} rx={38} ry={26} fill="#000" opacity={0.35} />
      <circle r={43} fill="url(#dm7c-pot)" stroke="#0c0c0c" strokeWidth={2} />
      <path d={teeth.map((t) => `M${r2(Math.sin(t) * 36)} ${r2(-Math.cos(t) * 36)}L${r2(Math.sin(t) * 42)} ${r2(-Math.cos(t) * 42)}`).join('')} className="dm7c-flute" />
      <ellipse cx={0} cy={-15} rx={30} ry={24} fill="#1d1d1d" />
      <g transform={`rotate(${r2(-150 + pos * 300)})`}><path d="M0 -3V-35" className="dm7c-pointer" /></g>
      <circle data-knob={id} r={44} className="dm7-knob-hit" {...on} />
    </g>
  )
}

/** The jog wheel: turned round its middle (a drag along the rim, 12° a detent) or with the mouse wheel. */
export function JogWheel({ onTurn }: { onTurn: (n: number) => void }) {
  const [turned, setTurned] = useState(0)
  const drag = useRef<{ a: number; rest: number } | null>(null)
  const turn = (n: number) => { setTurned((t) => (t + n * 12) % 360); onTurn(n) }
  const angle = (e: RPointerEvent) => { const b = (e.target as Element).getBoundingClientRect(); return (Math.atan2((e.clientY - b.top - b.height / 2) * 1.4, e.clientX - b.left - b.width / 2) * 180) / Math.PI }
  const brush = Array.from({ length: 36 }, (_, i) => ((i * 10 + turned) * Math.PI) / 180)
  return (
    <g transform="translate(950 772)">
      <path d="M-184 0V44Q-176 150 0 152Q176 150 184 44V0Z" fill="url(#dm7c-wheelside)" />
      <path d="M-183 30Q-170 134 0 136Q170 134 183 30" className="dm7c-wheelgroove" />
      <ellipse rx={184} ry={127} fill="url(#dm7c-wheelrim)" />
      <ellipse cx={1} cy={-2} rx={168} ry={113} fill="url(#dm7c-wheelin)" />
      <ellipse cx={1} cy={-1} rx={148} ry={98} fill="url(#dm7c-wheeldish)" />
      <path d={brush.map((a) => `M${r2(2 + Math.cos(a) * 20)} ${r2(Math.sin(a) * 14)}L${r2(2 + Math.cos(a) * 142)} ${r2(Math.sin(a) * 94)}`).join('')} className="dm7c-brush" />
      <ellipse data-knob="jog" cy={10} rx={184} ry={135} className="dm7-knob-hit" data-wheel=""
        onWheel={(e) => turn(e.deltaY < 0 ? 1 : -1)}
        onPointerDown={(e) => { drag.current = { a: angle(e), rest: 0 }; (e.target as Element).setPointerCapture?.(e.pointerId) }}
        onPointerMove={(e) => {
          const d = drag.current
          if (!d) return
          const a = angle(e)
          const p = ((a - d.a + 540) % 360) - 180 + d.rest
          const n = Math.trunc(p / 12)
          if (n) turn(n)
          drag.current = { a, rest: p - n * 12 }
        }}
        onPointerUp={() => { drag.current = null }} onPointerCancel={() => { drag.current = null }} />
    </g>
  )
}

/** PANNER's joystick: pushed in X and Y (-1…1). */
export function Stick({ x, y, onMove }: { x: number; y: number; onMove: (x: number, y: number) => void }) {
  const drag = useRef<{ cx: number; cy: number; x: number; y: number } | null>(null)
  const [dx, dy] = [x * 17, -y * 12]
  const up = () => { drag.current = null }
  return (
    <g transform="translate(1025 150)">
      <path d={`M-20 4L${r2(dx - 26)} ${r2(dy - 74)}H${r2(dx + 26)}L22 4Q0 14 -20 4Z`} fill="#000" opacity={0.4} />
      <path d={`M-19 -8L${r2(dx - 27)} ${r2(dy - 78)}H${r2(dx + 27)}L21 -8Q0 4 -19 -8Z`} fill="url(#dm7c-stick)" />
      <ellipse cx={r2(dx)} cy={r2(dy - 78)} rx={27} ry={15} fill="#c4c4c4" stroke="#8d8d8d" strokeWidth={2} />
      <ellipse cx={r2(dx)} cy={r2(dy - 79)} rx={19} ry={10} fill="#8a8a8a" />
      <path data-stick="" className="dm7c-stickhit" d={`M-34 20L${r2(dx - 34)} ${r2(dy - 92)}H${r2(dx + 34)}L34 20Z`}
        onPointerDown={(e) => { drag.current = { cx: e.clientX, cy: e.clientY, x, y }; (e.target as Element).setPointerCapture?.(e.pointerId) }}
        onPointerMove={(e) => {
          const d = drag.current
          if (!d) return
          const u = unit(e.target as Element)
          onMove(r2(clamp(d.x + ((e.clientX - d.cx) * u) / 14, -1, 1)), r2(clamp(d.y - ((e.clientY - d.cy) * u) / 14, -1, 1)))
        }}
        onPointerUp={up} onPointerCancel={up} onLostPointerCapture={up} />
    </g>
  )
}

const CTL_SCALE = scaleOf(SCALE_Y)
/** Fader E or F, held only by its cap like the DM7's own (Mert, 10 Dec 2026). */
export function CtlFader({ k, db, onChange, onTouch }: { k: 0 | 1; db: number; onChange: (db: number) => void; onTouch: () => void }) {
  const id = 'ef'[k]
  const drag = useRef<{ y: number; from: number } | null>(null)
  const end = () => { drag.current = null }
  const y = faderY(db, CTL_SCALE)
  const moveTo = (to: number) => onChange(faderDb(clamp(to, SLOT.top, SLOT.bottom), CTL_SCALE))
  const m = lean(slotX(k, y))
  return (
    <g data-fader={id} className="dm7-fader">
      <g transform={`translate(${r2(slotX(k, y) * K)} ${r2(DECK_Y + y * K)}) scale(1.07)`}>
        <CapArt m={m} red />
        <path data-fader-cap={id} d={`M-13 -27.5H13.6L${r2(13.4 + m * 26)} 18h-26.8Z`} className="dm7-cap-hit" data-wheel=""
          onPointerDown={(e) => {
            if (e.button !== 0) return
            e.stopPropagation()
            ;(e.target as Element).setPointerCapture?.(e.pointerId)
            drag.current = { y: e.clientY, from: y }
            onTouch()
          }}
          onPointerMove={(e) => { const d = drag.current; if (d) moveTo(d.from + ((e.clientY - d.y) * unit(e.target as Element) * (e.shiftKey ? 0.2 : 1)) / K) }}
          onPointerUp={end} onPointerCancel={end} onLostPointerCapture={end}
          onWheel={(e) => {
            const p = e.deltaMode === 1 ? e.deltaY * 33 : e.deltaMode === 2 ? e.deltaY * 800 : e.deltaY
            moveTo(y + p * FADER_WHEEL * (SLOT.bottom - SLOT.top) * (e.shiftKey ? 0.2 : 1))
          }} />
      </g>
    </g>
  )
}
