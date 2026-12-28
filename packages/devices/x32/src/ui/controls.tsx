// The X32's hardware controls, each placed by its middle and drawn as Behringer's top-front photo shows it
// (seen from the chair, light from above): lit rubber keys, endless knobs in an LED collar, motor faders
// (moved by their cap only, like the CL5's), LEDs and colour scribble strips. The panel under them, with all
// the printing, is panel/Body.tsx; places are photo pixels (panel/geo.ts). Colours: x32.css.

import { memo, useEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent, type WheelEvent as ReactWheelEvent } from 'react'
import { faderDb, faderPos } from '../model/fader'
import { FADER_BOTTOM, FADER_CAP_H, FADER_CAP_W, FADER_TOP, leanAt, px, r2 } from './panel/geo'
import type { ScribbleColor } from '../model/state'

const at = (x: number, y: number, w?: number, h?: number): CSSProperties => ({ left: x, top: y, width: w, height: h })

/**
 * A press held by one pointer (knob, encoder, fader cap). It ends on the release, wherever it
 * happens, on a lost pointer capture, and on a move with no button held: a knob must never stay "in
 * the hand" after a release the control did not see (Mert, 11 Dec 2026).
 */
function useHold<T>() {
  const ref = useRef<(T & { id: number }) | null>(null)
  const off = useRef<(() => void) | null>(null)
  const end = () => {
    ref.current = null
    off.current?.()
    off.current = null
  }
  const start = (e: ReactPointerEvent, data: T) => {
    end()
    ref.current = { ...data, id: e.pointerId }
    ;(e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId)
    const up = (ev: PointerEvent) => {
      if (ev.pointerId === undefined || ev.pointerId === ref.current?.id) end()
    }
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)
    off.current = () => {
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
    }
  }
  /** The press this move belongs to, or null; a move with no button held ends it. */
  const held = (e: ReactPointerEvent) => {
    const d = ref.current
    if (!d) return null
    if (e.buttons === 0) {
      end()
      return null
    }
    return d
  }
  useEffect(() => end, [])
  return { start, held, end, ref }
}

/** A wheel event's delta in pixels (deltaMode 1 = lines, 2 = pages), up = positive. */
const wheelUp = (e: ReactWheelEvent) => -(e.deltaMode === 1 ? e.deltaY * 33 : e.deltaMode === 2 ? e.deltaY * 800 : e.deltaY)
/** Fader wheel (over the cap only): a mouse notch (100 px) moves it 15 % of its travel, as the CL5. */
const FADER_WHEEL = 0.0015
/** Knob wheel: a mouse notch (100 px) turns 4 % of the range; touchpad deltas add up. */
const KNOB_WHEEL_PX = 2500
/** Encoder wheel: a detent every 50 px, so a notch is two (as the CL5's encoders). */
const ENCODER_WHEEL_PX = 50

/** cat, arrow: the dark keys of the display's pod (cat: the label lit in its own colour). */
export type BtnColor = 'amber' | 'green' | 'red' | 'white' | 'cat' | 'arrow'

/** A key: the well it stands in, the rubber cap with its front edge; a lit cap glows as a whole. */
const KeyArt = memo(function KeyArt({ w, h }: { w: number; h: number }) {
  const f = h * 0.25
  return (
    <svg className="x32-keyart" width={w + 12} height={h + 14} viewBox={`${-w / 2 - 6} ${-h / 2 - 5} ${w + 12} ${h + 14}`} aria-hidden="true">
      <rect x={-w / 2 - 2.8} y={-h / 2 + 0.6} width={w + 5.6} height={h + 5.6} rx={4.4} className="k-rim" />
      <rect x={-w / 2 - 2} y={-h / 2 + 1.4} width={w + 4} height={h + 4.2} rx={3.8} className="k-well" />
      <path d={`M${-w / 2 + 0.4} 0V${h / 2 + f - 2}Q${-w / 2 + 0.6} ${h / 2 + f} ${-w / 2 + 3} ${h / 2 + f}H${w / 2 - 3}Q${w / 2 - 0.6} ${h / 2 + f} ${w / 2 - 0.4} ${h / 2 + f - 2}V0Z`} className="k-front" />
      <path d={`M${-w / 2 + 2.6} ${-h / 2}Q0 ${-h / 2 - 0.9} ${w / 2 - 2.6} ${-h / 2}Q${w / 2 - 0.2} ${-h / 2 + 0.2} ${w / 2 - 0.1} ${-h / 2 + 2.4}L${w / 2} ${h / 2 - 1.4}Q${w / 2} ${h / 2 + 0.4} ${w / 2 - 2} ${h / 2 + 0.3}Q0 ${h / 2 - 0.6} ${-w / 2 + 2} ${h / 2 + 0.3}Q${-w / 2} ${h / 2 + 0.4} ${-w / 2} ${h / 2 - 1.4}L${-w / 2 + 0.1} ${-h / 2 + 2.4}Q${-w / 2 + 0.2} ${-h / 2 + 0.2} ${-w / 2 + 2.6} ${-h / 2}Z`} className="k-cap" />
      <path d={`M${-w / 2 + 2.6} ${-h / 2 + 0.6}Q0 ${-h / 2 - 0.3} ${w / 2 - 2.6} ${-h / 2 + 0.6}`} className="k-shine" />
    </svg>
  )
})

/** The dark keys of the display's pod: a raised rim, the face, its lettering lit from behind. */
const PodKeyArt = memo(function PodKeyArt({ w, h, label }: { w: number; h: number; label?: string }) {
  const arrow = { '▲': 'M0 -4L4.8 3.4H-4.8Z', '▼': 'M0 4L4.8 -3.4H-4.8Z', '◀': 'M-4.4 0L3.8 -4.4V4.4Z', '▶': 'M4.4 0L-3.8 -4.4V4.4Z' }[label ?? '']
  return (
    <svg className="x32-keyart" width={w + 6} height={h + 6} viewBox={`${-w / 2 - 3} ${-h / 2 - 3} ${w + 6} ${h + 6}`} aria-hidden="true">
      <rect x={-w / 2 - 0.6} y={-h / 2} width={w + 1.2} height={h + 1.6} rx={5.6} className="pk-well" />
      <rect x={-w / 2 + 1.8} y={-h / 2 + 1.6} width={w - 3.6} height={h - 4.4} rx={4} className="pk-face" />
      <path d={`M${-w / 2 + 5} ${-h / 2 + 2.1}H${w / 2 - 5}`} className="pk-shine" />
      <path d={`M${-w / 2 + 5} ${h / 2 + 2}H${w / 2 - 5}`} className="pk-edge" />
      {arrow ? <path d={arrow} transform="translate(0 -1)" className="pk-arrow" /> : <text transform="matrix(1.2,0,0,1,0,2)" className="pk-label">{label}</text>}
    </svg>
  )
})

/** A key by the middle of its cap (w × h); the ones of the pod carry their label. */
export function Button({ x, y, w = 26, h = 16.4, lit = false, blink = false, color = 'amber', label, onClick, onHold, onPress, disabled, aria }: {
  x: number; y: number; w?: number; h?: number; lit?: boolean; color?: BtnColor; label?: string; onClick?: () => void; disabled?: boolean; aria?: string
  /** Lit and blinking (SENDS ON FADER after a short press). */
  blink?: boolean
  /** A non-latching button: on while held (instead of onClick). */
  onHold?: (down: boolean) => void
  /** Told when it goes down and up, besides onClick. */
  onPress?: (down: boolean) => void
}) {
  const pod = color === 'cat' || color === 'arrow'
  const down = useRef(false)
  /** Shift + click holds a key that tells its press (a mouse has one button): the next click lets it go. */
  const latched = useRef(false)
  /** Told once down and once up; leaving the key lets it go. */
  const press = (on: boolean) => {
    if (on === down.current) return
    down.current = on
    const tell = onHold ?? onPress
    tell?.(on)
  }
  return (
    <button type="button" className={`x32-btn x32-btn-${color}${lit || blink ? ' is-lit' : ''}${blink ? ' is-blink' : ''}${color === 'cat' && label ? ` x32-cat-${label.replace(' ', '')}` : ''}`}
      style={{ ...at(r2(x - w / 2), r2(y - h / 2), w, pod ? h : h * 1.25), transform: pod ? undefined : `skewX(${r2(Math.atan(leanAt(x)) * (180 / Math.PI))}deg)` }} disabled={disabled}
      aria-label={aria ?? label} aria-pressed={onClick || onHold ? lit : undefined} onClick={onHold ? undefined : onClick}
      onPointerDown={(e) => {
        if (latched.current) {
          latched.current = false
          return press(false)
        }
        if (e.shiftKey && (onHold || onPress)) latched.current = true
        press(true)
      }} onPointerUp={() => !latched.current && press(false)} onPointerLeave={() => !latched.current && press(false)}>
      {pod ? <PodKeyArt w={w} h={h} label={label} /> : <KeyArt w={w} h={h} />}
    </button>
  )
}

/** Half width of a knob's cap and foot, how high the cap stands, and the half depth of both. */
type KnobLook = 'collar' | 'pot' | 'encoder'
const LOOK = {
  collar: { top: 11.7, topY: 9.2, foot: 16, footY: 13.4, rise: 20.4, sink: 1 },
  pot: { top: 11.4, topY: 8.8, foot: 14.8, footY: 11.8, rise: 26, sink: 0.6 },
  encoder: { top: 13.4, topY: 10.6, foot: 16.8, footY: 11.4, rise: 17.4, sink: 0 },
} as const
/** Slots of the collar's light and the pointer, seen as the knob turns. */
const SLOTS = [0, 52, 104, 156, 208, 260, 312]

/** The knob itself, a black cone that leans away from the middle of the console; `turn` in degrees. */
function KnobArt({ x, look, turn, dark }: { x: number; look: KnobLook; turn: number; dark: boolean }) {
  const { top, topY, foot, footY, rise, sink } = LOOK[look]
  const lean = r2((x - 1000) * 0.0068 * (look === 'encoder' ? 0 : 1))
  const side = (deg: number, k0: number, k1: number) => {
    const t = (deg * Math.PI) / 180
    const [s, c] = [Math.sin(t), Math.cos(t)]
    // a line down the cone's side, from under the cap's edge to just above its foot
    const p = (k: number) => `${r2(lean * (1 - k) + s * (top + (foot - top) * k))} ${r2(-rise * (1 - k) + c * (topY + (footY - topY) * k) + sink * k)}`
    return { d: `M${p(k0)}L${p(k1)}`, front: c }
  }
  const cone = `M${lean - top} ${-rise}L${-foot} ${sink}A${foot} ${footY} 0 0 0 ${foot} ${sink}L${lean + top} ${-rise}A${top} ${topY} 0 0 1 ${lean - top} ${-rise}Z`
  return (
    <g>
      <ellipse cx={0.6} cy={sink + 4.4} rx={foot * (look === 'encoder' ? 1.02 : 1.08)} ry={footY} className="x32-knob-cast" />
      <path d={cone} className="x32-knob-side" />
      <path d={cone} fill="url(#x32-knob-round)" />
      {look === 'collar' && SLOTS.map((a) => {
        const l = side(a + turn, 0.2, 0.84)
        return l.front > 0.3 ? <path key={a} d={l.d} className="x32-knob-light" opacity={r2((dark ? 0.16 : 1) * Math.min(1, l.front ** 2 * 1.1))} /> : null
      })}
      {look === 'encoder' && [-60, -20, 20, 60].map((a) => <path key={a} d={side(a + (turn % 40), 0.3, 1).d} className="x32-knob-flute" />)}
      <ellipse cx={lean} cy={-rise + 1.2} rx={top + 0.5} ry={topY + 0.4} className="x32-knob-lip" />
      <ellipse cx={lean} cy={-rise} rx={top} ry={topY} fill={`url(#x32-knob-${look === 'encoder' ? 'top2' : 'top'})`} />
      {look === 'pot' && (() => {
        const t = (turn * Math.PI) / 180
        const [s, c] = [Math.sin(t), -Math.cos(t)]
        const l = side(180 - turn, 0, 0.72)
        return (
          <>
            {l.front > -0.35 && <path d={l.d} className="x32-pot-line" />}
            <path d={`M${r2(lean + s * top * 0.42)} ${r2(-rise + c * topY * 0.42)}L${r2(lean + s * top)} ${r2(-rise + c * topY)}`} className="x32-pot-line" />
          </>
        )
      })()}
    </g>
  )
}

/**
 * Endless knob with a 15-LED amber collar. Held and dragged up/down (200 px from end to end), the
 * wheel (a notch is 4 % of the range) or the arrow keys turn it; it stops when let go; `bipolar` lights the collar from the middle (pan, EQ gain). Without `onChange`
 * the collar is dark (UM p6: a dark collar is a parameter the selected channel has not).
 */
export function Knob({ x, y, value, min, max, step, onChange, bipolar = false, aria, look = 'collar' }: {
  x: number; y: number; value: number; min: number; max: number; step: number; onChange?: (v: number) => void; bipolar?: boolean; aria: string
  /** The channel strip's knobs stand in an LED collar; the monitor pots have a white line, the display's encoders nothing. */
  look?: KnobLook
}) {
  const drag = useHold<{ y: number; v: number }>()
  const wheel = useRef(0)
  // the value last set: wheel events can come faster than the console re-renders
  const latest = useRef(value)
  latest.current = value
  const t = max > min ? (Math.max(min, Math.min(max, value)) - min) / (max - min) : 0
  const set = (v: number) => {
    const next = Math.round(Math.max(min, Math.min(max, v)) / step) * step
    latest.current = next
    onChange?.(next)
  }
  const LEDS = 15
  const lit = (k: number) => {
    if (!onChange) return false
    const p = k / (LEDS - 1)
    if (!bipolar) return p <= t + 1e-9
    return t >= 0.5 ? p >= 0.5 && p <= t + 1e-9 : p <= 0.5 && p >= t - 1e-9
  }
  const angle = (look === 'pot' ? -146 : -138) + t * (look === 'pot' ? 292 : 276)
  const { foot, footY, rise } = LOOK[look]
  const [hx, up, dn] = look === 'collar' ? [28, 30, 28] : [foot + 4, rise + 12, footY + 6]
  return (
      <div className={`x32-knob${onChange ? '' : ' is-off'}`} style={{ ...at(r2(x - hx), r2(y - up), hx * 2, up + dn), touchAction: onChange ? 'none' : undefined }}
        role="slider" aria-label={aria} aria-valuemin={min} aria-valuemax={max} aria-valuenow={value} tabIndex={onChange ? 0 : -1}
        data-wheel={onChange ? '' : undefined}
        onPointerDown={(e) => {
          if (!onChange || e.button !== 0) return
          e.preventDefault()
          drag.start(e, { y: e.clientY, v: value })
        }}
        onPointerMove={(e) => {
          const d = drag.held(e)
          if (!d) return
          // the console is scaled into the tab: a drag is measured on screen
          set(d.v + ((d.y - e.clientY) / 200) * (max - min))
        }}
        onPointerUp={drag.end}
        onPointerCancel={drag.end}
        onLostPointerCapture={drag.end}
        onWheel={(e) => {
          if (!onChange) return
          wheel.current += (wheelUp(e) / KNOB_WHEEL_PX) * (max - min) * (e.shiftKey ? 0.2 : 1)
          const n = Math.trunc(wheel.current / step)
          if (!n) return
          wheel.current -= n * step
          set(latest.current + n * step)
        }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowUp' || e.key === 'ArrowRight') set(value + step)
          else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') set(value - step)
        }}>
        <svg width={hx * 2} height={up + dn} viewBox={`${-hx} ${-up} ${hx * 2} ${up + dn}`}>
          {look === 'collar' && (
            <>
              <ellipse cy={3} rx={27.4} ry={25.6} className="x32-collar-cast" />
              <ellipse rx={27} ry={25.4} className="x32-collar-rim" />
              <ellipse rx={26.2} ry={24.6} cy={-0.3} fill="url(#x32-collar)" />
              {Array.from({ length: LEDS }, (_, k) => {
                const a = ((-138 + (k / (LEDS - 1)) * 276) * Math.PI) / 180
                const [c, d] = [Math.sin(a), -Math.cos(a)]
                return <path key={k} d={`M${r2(c * 18)} ${r2(d * 16.6)}L${r2(c * 24)} ${r2(d * 22.2)}`} className={lit(k) ? 'x32-ring is-on' : 'x32-ring'} />
              })}
            </>
          )}
          <KnobArt x={x} look={look} turn={angle} dark={!onChange} />
        </svg>
      </div>
  )
}

/** Travel of the cap: from +10 dB to −∞ on the printed scale. */
const TRAVEL = FADER_BOTTOM - FADER_TOP

/** The brushed metal cap: a lit back edge, the hollow for the finger, the front edge and its dark skirt. */
const CapArt = memo(function CapArt() {
  const w = FADER_CAP_W
  return (
    <svg className="x32-capart" width={w + 12} height={FADER_CAP_H + 10} viewBox={`-6 -2 ${w + 12} ${FADER_CAP_H + 10}`} aria-hidden="true">
      <path d={`M2 8L-1.6 38L-2.6 ${FADER_CAP_H - 2}Q${w / 2} ${FADER_CAP_H + 7} ${w + 2.6} ${FADER_CAP_H - 2}L${w + 3} 36V8Z`} className="cap-cast" />
      <path d={`M1.6 0.9Q${w / 2} -0.7 ${w - 1.6} 0.9Q${w} 1.2 ${w} 3L${w - 0.3} 28L${w - 0.8} 38.6H0.4L0.2 28L0 3Q0 1.2 1.6 0.9Z`} fill="url(#x32-cap-top)" />
      {/* the shaded roll at the back, bowed by the hollow */}
      <path d={`M0.1 4Q${w / 2} 1.2 ${w - 0.1} 4L${w - 0.1} 11.4Q${w / 2} 14 0.1 11.4Z`} fill="url(#x32-cap-roll)" />
      <path d={`M0.4 3.2Q5 1 9 2.6Q${w / 2} 4 ${w - 9} 2.6Q${w - 5} 1 ${w - 0.4} 3.2`} className="cap-glint" />
      {/* light and dark bands down the hollow */}
      <path d={`M0.2 22.6Q${w / 2} 26.4 ${w - 0.2} 20.4L${w - 0.3} 25Q${w / 2} 28.4 0.2 25Z`} fill="#b4b1aa" />
      <path d={`M0.2 24.4Q${w / 2} 27.6 ${w - 0.2} 23.4L${w - 0.3} 31Q${w / 2} 33 0.2 30.4Z`} fill="url(#x32-cap-band)" />
      <path d={`M0.2 31.4Q${w / 2} 34.4 ${w - 0.4} 31.2`} className="cap-line" />
      <path d={`M0.3 33.4Q${w / 2} 36.4 ${w - 0.5} 33.2L${w - 0.6} 37.4Q${w / 2} 41 0.2 37.4Z`} fill="#928f89" />
      {/* the front edge catches the light, its skirt falls into the dark */}
      <path d={`M-0.9 38Q-0.6 36 1.4 36.6Q${w / 2} 41.6 ${w - 2} 36.6Q${w - 0.4} 36 ${w - 0.6} 38L${w - 0.6} ${FADER_CAP_H - 1.6}Q${w - 0.8} ${FADER_CAP_H - 0.4} ${w - 2} ${FADER_CAP_H - 0.4}H0.4Q-0.8 ${FADER_CAP_H - 0.4} -0.9 ${FADER_CAP_H - 1.6}Z`} fill="url(#x32-cap-skirt)" />
      <path d={`M-0.9 38Q-0.6 36 1.4 36.6Q${w / 2} 41.6 ${w - 2} 36.6Q${w - 0.4} 36 ${w - 0.6} 38L${w - 0.6} ${FADER_CAP_H - 1.6}Q${w - 0.8} ${FADER_CAP_H - 0.4} ${w - 2} ${FADER_CAP_H - 0.4}H0.4Q-0.8 ${FADER_CAP_H - 0.4} -0.9 ${FADER_CAP_H - 1.6}Z`} fill="url(#x32-cap-mid)" />
      <path d={`M-0.5 37.6Q0 36.6 1.6 37.2Q${w / 2} 42 ${w - 2.2} 37.2Q${w - 0.8} 36.6 ${w - 0.8} 37.8`} className="cap-edge" />
    </svg>
  )
})

/** Shared gradients of the controls (one hidden drawing per console). */
export const ControlDefs = memo(function ControlDefs() {
  return (
    <svg className="x32-defs" width={0} height={0} aria-hidden="true">
      <defs>
        <radialGradient id="x32-collar" cx=".5" cy=".62" r=".62"><stop offset="0" stopColor="#1c1c1b" /><stop offset=".6" stopColor="#30302f" /><stop offset="1" stopColor="#3a3a39" /></radialGradient>
        <linearGradient id="x32-knob-round" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#fff" stopOpacity=".07" /><stop offset=".12" stopColor="#fff" stopOpacity="0" /><stop offset=".6" stopColor="#fff" stopOpacity=".035" /><stop offset=".9" stopColor="#fff" stopOpacity="0" /><stop offset="1" stopColor="#fff" stopOpacity=".09" /></linearGradient>
        <linearGradient id="x32-knob-top" x1=".3" y1="0" x2=".6" y2="1"><stop offset="0" stopColor="#2a2a29" /><stop offset=".55" stopColor="#393938" /><stop offset="1" stopColor="#474746" /></linearGradient>
        <linearGradient id="x32-knob-top2" x1=".4" y1="0" x2=".6" y2="1"><stop offset="0" stopColor="#3a3a39" /><stop offset=".45" stopColor="#4a4a49" /><stop offset=".95" stopColor="#666463" /><stop offset="1" stopColor="#4c4c4b" /></linearGradient>
        <linearGradient id="x32-cap-top" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#d9d6d0" /><stop offset=".3" stopColor="#f0eee9" /><stop offset=".36" stopColor="#fdfdfd" /><stop offset=".6" stopColor="#fbfbfa" /><stop offset=".74" stopColor="#c0bcb5" /><stop offset=".82" stopColor="#8d8a85" /><stop offset="1" stopColor="#8a8782" /></linearGradient>
        <linearGradient id="x32-cap-roll" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#c4c0b8" /><stop offset=".3" stopColor="#98948d" /><stop offset=".6" stopColor="#85817a" /><stop offset="1" stopColor="#bdb9b1" /></linearGradient>
        <linearGradient id="x32-cap-band" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#8f8c87" /><stop offset=".25" stopColor="#c9c6bf" /><stop offset=".55" stopColor="#8b8883" /><stop offset=".85" stopColor="#b3afa8" /><stop offset="1" stopColor="#807d79" /></linearGradient>
        <linearGradient id="x32-cap-skirt" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#d8d5ce" /><stop offset=".2" stopColor="#bfbbb4" /><stop offset=".38" stopColor="#918e89" /><stop offset=".66" stopColor="#63605e" /><stop offset="1" stopColor="#444241" /></linearGradient>
        <radialGradient id="x32-cap-mid" cx=".5" cy="1.02" r=".5" gradientTransform="matrix(.8,0,0,1,.1,0)"><stop offset="0" stopColor="#1b1b1a" stopOpacity=".8" /><stop offset=".4" stopColor="#262525" stopOpacity=".4" /><stop offset="1" stopColor="#2a2a29" stopOpacity="0" /></radialGradient>
      </defs>
    </svg>
  )
})

/** A 100 mm motor fader on its slot (printed on the panel): only the cap moves it (a click on the track does nothing). */
export function Fader({ x, db, onChange, aria }: { x: number; db: number; onChange?: (db: number) => void; aria: string }) {
  const drag = useHold<{ y: number; pos: number; scale: number }>()
  const pos = faderPos(db)
  const mid = FADER_TOP + (1 - pos) * TRAVEL
  const top = FADER_TOP - FADER_CAP_H / 2
  const h = TRAVEL + FADER_CAP_H
  return (
    <div className="x32-fader" style={at(r2(px(x, (FADER_TOP + FADER_BOTTOM) / 2) - 24), top, 48, h)}>
      <div className="x32-fader-slot" />
      <div className="x32-fader-cap" style={{ top: r2(mid - FADER_CAP_H / 2 - top), left: r2(24 + leanAt(x) * (mid - (FADER_TOP + FADER_BOTTOM) / 2) - FADER_CAP_W / 2), width: FADER_CAP_W, height: FADER_CAP_H, transform: `skewX(${r2(Math.atan(leanAt(x)) * (180 / Math.PI))}deg)`, touchAction: 'none' }} role="slider" aria-label={aria} aria-valuemin={-90} aria-valuemax={10} aria-valuenow={Math.round(db * 10) / 10}
        tabIndex={0}
        onPointerDown={(e) => {
          if (!onChange || e.button !== 0) return
          e.preventDefault()
          e.stopPropagation()
          const rect = (e.currentTarget.parentElement as HTMLElement).getBoundingClientRect()
          // screen px per canvas px (the console is scaled into the tab)
          drag.start(e, { y: e.clientY, pos, scale: rect.height / h || 1 })
        }}
        onPointerMove={(e) => {
          const d = drag.held(e)
          if (!d || !onChange) return
          onChange(faderDb(d.pos - ((e.clientY - d.y) / d.scale / TRAVEL) * (e.shiftKey ? 0.2 : 1)))
        }}
        data-wheel=""
        onWheel={(e) => {
          // the wheel moves it only over the cap, as on the CL5: a 100 px notch is 15 % of the travel (SHIFT: fine)
          if (!onChange) return
          onChange(faderDb(pos + wheelUp(e) * FADER_WHEEL * (e.shiftKey ? 0.2 : 1)))
        }}
        onPointerUp={drag.end}
        onPointerCancel={drag.end}
        onLostPointerCapture={drag.end}
        onKeyDown={(e) => {
          if (!onChange) return
          if (e.key === 'ArrowUp') onChange(faderDb(pos + 0.01))
          else if (e.key === 'ArrowDown') onChange(faderDb(pos - 0.01))
        }}>
        <CapArt />
      </div>
    </div>
  )
}

/** One lamp of a meter. */
export function Led({ x, y, color, on, w = 7, h = 2.7 }: { x: number; y: number; color: 'red' | 'amber' | 'green'; on: boolean; w?: number; h?: number }) {
  return <div className={`x32-led x32-led-${color}${on ? ' is-on' : ''}`} style={at(r2(x - w / 2), r2(y - h / 2), w, h)} />
}

const SCRIBBLE: Record<ScribbleColor, string> = { OFF: 'off', RD: 'red', GN: 'green', YE: 'yellow', BL: 'blue', MG: 'magenta', CY: 'cyan', WH: 'white' }

/** The channel's colour LCD (UM p7): number, name, an icon, in its backlight colour. */
export function Scribble({ x, y, w = 45, h = 28, number, name, color, selected, icon = 'list', source = '' }: { x: number; y: number; w?: number; h?: number; number: string; name: string; color: ScribbleColor; selected?: boolean; icon?: 'list' | 'fader' | 'main'
  /** The input it plays when that is not its own (QSG p13: "Ch01 Aux5"). */
  source?: string }) {
  return (
    <div className={`x32-lcd x32-lcd-${SCRIBBLE[color]}${selected ? ' is-selected' : ''}`} style={{ ...at(r2(x - w / 2), r2(y - h / 2), w, h), transform: `skewX(${r2(Math.atan(leanAt(x)) * (180 / Math.PI))}deg)` }}>
      <div className="x32-lcd-num">{number}</div>
      {source && <div className="x32-lcd-src">{source}</div>}
      <div className="x32-lcd-name">{name}</div>
      {number && (
        <svg className="x32-lcd-icon" width={12} height={20} viewBox="0 0 12 20" aria-hidden="true">
          {icon === 'list' ? <path d="M2 7H10M2 9.6H10M2 12.2H10M2 14.8H10" strokeWidth={1.3} /> : icon === 'fader' ? <path d="M7 2V18M5.4 5H8.6V9.4H5.4Z" strokeWidth={1.1} /> : <path d="M-6.4 8L-1.2 5.8L2 13.4L-3.2 15.6ZM10.6 7.4L5.6 5.6L3.6 13.2L8.6 15.4ZM-3.6 10.4L-1.4 9.4M7 9L9.2 9.8" strokeWidth={1.3} />}
        </svg>
      )}
    </div>
  )
}

/**
 * A push encoder under the display (endless, no scale): a drag of 8 px, 50 px of wheel (a notch is two)
 * or an arrow key is one detent; a click without a drag, Enter or Space pushes it.
 */
export function Encoder({ x, y, aria, onTurn, onPush }: { x: number; y: number; aria: string; onTurn?: (detents: number) => void; onPush?: () => void }) {
  const drag = useHold<{ y: number; moved: boolean }>()
  const wheel = useRef(0)
  const [turns, setTurns] = useState(0)
  const turn = (n: number) => {
    if (!n || !onTurn) return
    setTurns((t) => t + n)
    onTurn(n)
  }
  return (
    <>
      <Knob x={x} y={y} look="encoder" value={(((turns % 20) + 20) % 20) / 20} min={0} max={1} step={0.05} aria={`${aria} knob`} />
      <div className="x32-encoder" style={{ ...at(x - 20, y - 30, 40, 44), touchAction: 'none' }} role="button" tabIndex={0} aria-label={aria}
        data-wheel=""
        onPointerDown={(e) => {
          if (e.button !== 0) return
          e.preventDefault()
          drag.start(e, { y: e.clientY, moved: false })
        }}
        onPointerMove={(e) => {
          const d = drag.held(e)
          if (!d) return
          const n = Math.trunc((d.y - e.clientY) / 8)
          if (n) {
            d.y -= n * 8
            d.moved = true
            turn(n)
          }
        }}
        onPointerUp={() => {
          if (drag.ref.current && !drag.ref.current.moved) onPush?.()
          drag.end()
        }}
        onPointerCancel={drag.end}
        onLostPointerCapture={drag.end}
        onWheel={(e) => {
          wheel.current += wheelUp(e)
          const n = Math.trunc(wheel.current / ENCODER_WHEEL_PX)
          wheel.current -= n * ENCODER_WHEEL_PX
          turn(n)
        }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowUp' || e.key === 'ArrowRight') turn(1)
          else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') turn(-1)
          else if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault()
            onPush?.()
          }
        }} />
    </>
  )
}
