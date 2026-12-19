// The X32's hardware controls, drawn at canvas size (the panel scales the whole console): endless
// knobs with an amber LED collar, lit buttons, motor faders (moved by their cap only, like the CL5's),
// LED meters and colour scribble strips.

import { useEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent, type ReactNode, type WheelEvent as ReactWheelEvent } from 'react'
import { faderDb, faderPos } from '../model/fader'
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

/** Text printed on the panel. */
export function Print({ x, y, w, children, align = 'center', size = 13, className = '' }: { x: number; y: number; w: number; children: ReactNode; align?: 'left' | 'center' | 'right'; size?: number; className?: string }) {
  return <div className={`x32-print ${className}`} style={{ ...at(x, y, w), textAlign: align, fontSize: size }}>{children}</div>
}

/** A panel section frame with its title. */
export function Section({ x, y, w, h, title }: { x: number; y: number; w: number; h: number; title?: string }) {
  return (
    <div className="x32-section" style={at(x, y, w, h)}>
      {title && <div className="x32-section-title">{title}</div>}
    </div>
  )
}

/** cat: the display's category buttons (dark, the label lit in its own colour). */
export type BtnColor = 'amber' | 'green' | 'red' | 'white' | 'blue' | 'cat'

export function Button({ x, y, w = 26, h = 20, lit = false, color = 'amber', label, caption, onClick, onHold, disabled, aria, className = '' }: {
  x: number; y: number; w?: number; h?: number; lit?: boolean; color?: BtnColor; label?: string; caption?: string; onClick?: () => void; disabled?: boolean; aria?: string; className?: string
  /** A non-latching button: on while held (instead of onClick). */
  onHold?: (down: boolean) => void
}) {
  return (
    <>
      <button type="button" className={`x32-btn x32-btn-${color}${lit ? ' is-lit' : ''}${color === 'cat' && label ? ` x32-cat-${label.replace(' ', '')}` : ''} ${className}`} style={at(x, y, w, h)} disabled={disabled}
        aria-label={aria ?? caption?.replace('\n', ' ') ?? label} aria-pressed={onClick || onHold ? lit : undefined} onClick={onHold ? undefined : onClick}
        onPointerDown={onHold ? () => onHold(true) : undefined} onPointerUp={onHold ? () => onHold(false) : undefined} onPointerLeave={onHold && lit ? () => onHold(false) : undefined}>
        {label}
      </button>
      {caption && <div className="x32-print x32-caption" style={at(x - 30, y + h + 3, w + 60)}>{caption}</div>}
    </>
  )
}

/**
 * Endless knob with a 15-LED amber collar. Held and dragged up/down (200 px from end to end), the
 * wheel (a notch is 4 % of the range) or the arrow keys turn it; it stops when let go; `bipolar` lights the collar from the middle (pan, EQ gain). Without `onChange`
 * the collar is dark (UM p6: a dark collar is a parameter the selected channel has not).
 */
export function Knob({ x, y, size = 40, value, min, max, step, onChange, bipolar = false, caption, aria, collar = true, plain = false }: {
  x: number; y: number; size?: number; value: number; min: number; max: number; step: number; onChange?: (v: number) => void; bipolar?: boolean; caption?: string; aria: string
  /** The LED ring of the channel strip's knobs; the monitor and display encoders have none. */
  collar?: boolean
  /** No scale either (the display encoders). */
  plain?: boolean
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
  const r = size / 2
  const angle = -135 + t * 270
  return (
    <>
      <div className={`x32-knob${onChange ? '' : ' is-off'}`} style={{ ...at(x - r - 12, y - r - 12, size + 24, size + 24), touchAction: onChange ? 'none' : undefined }}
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
        <svg width={size + 24} height={size + 24} viewBox={`${-r - 12} ${-r - 12} ${size + 24} ${size + 24}`}>
          {/* the dark collar the knob stands in; its LEDs show only when lit (top photo) */}
          {collar && <circle r={r * 1.22} className="x32-knob-collar" />}
          {collar && Array.from({ length: LEDS }, (_, k) => {
            const a0 = ((-135 + (k / (LEDS - 1)) * 270 - 90 - 5) * Math.PI) / 180
            const a1 = a0 + (10 * Math.PI) / 180
            const R = r * 1.1
            return lit(k) ? <path key={k} d={`M${Math.cos(a0) * R} ${Math.sin(a0) * R}A${R} ${R} 0 0 1 ${Math.cos(a1) * R} ${Math.sin(a1) * R}`} className="x32-collar is-on" /> : null
          })}
          {!collar && !plain && Array.from({ length: 11 }, (_, k) => {
            const a = ((-135 + k * 27 - 90) * Math.PI) / 180
            return <circle key={k} cx={Math.cos(a) * (r + 5)} cy={Math.sin(a) * (r + 5)} r={0.9} className="x32-knob-dot" />
          })}
          {/* a knurled black cylinder seen from a little above: its side, then its top face */}
          <ellipse cy={r * 0.12} rx={r * 0.8} ry={r * 0.82} className="x32-knob-shadow" />
          <ellipse cy={r * 0.06} rx={r * 0.76} ry={r * 0.78} className="x32-knob-side" />
          {Array.from({ length: 13 }, (_, k) => {
            const t = -0.9 + (k * 1.8) / 12
            const xx = t * r * 0.76
            const hh = Math.sqrt(Math.max(0, 1 - t * t)) * r * 0.74
            return <line key={k} x1={xx} y1={-hh * 0.4 + r * 0.06} x2={xx} y2={hh + r * 0.06} className="x32-knob-knurl" />
          })}
          <circle cy={-r * 0.14} r={r * 0.6} className="x32-knob-cap" />
          <line x1={0} y1={-r * 0.14} x2={0} y2={-r * 0.14 - r * 0.58} transform={`rotate(${angle} 0 ${-r * 0.14})`} className={collar ? 'x32-knob-mark' : plain ? 'x32-knob-mark is-plain' : 'x32-knob-mark is-white'} />
        </svg>
      </div>
      {caption && <div className="x32-print x32-caption" style={at(x - 60, y + r + 7, 120)}>{caption}</div>}
    </>
  )
}

const SCALE = [10, 5, 0, -5, -10, -20, -30, -40, -50, -60]
/** Height of the fader cap, canvas px. */
const CAP_H = 40

/** A 100 mm motor fader: only the cap moves it (a click on the track does nothing). */
export function Fader({ x, y, h, db, onChange, aria }: { x: number; y: number; h: number; db: number; onChange?: (db: number) => void; aria: string }) {
  const drag = useHold<{ y: number; pos: number; scale: number }>()
  const travel = h - CAP_H
  const pos = faderPos(db)
  const capY = (1 - pos) * travel
  const top = CAP_H / 2
  return (
    <div className="x32-fader" style={at(x - 24, y, 48, h)}>
      {/* the two boxes printed around the 0 dB area, then the comb of ticks on both sides of the slot */}
      <div className="x32-fader-box" style={{ top: top + (1 - faderPos(7)) * travel, height: ((faderPos(7) - faderPos(1)) * travel) }} />
      <div className="x32-fader-box" style={{ top: top + (1 - faderPos(-1)) * travel, height: ((faderPos(-1) - faderPos(-7)) * travel) }} />
      {Array.from({ length: 41 }, (_, k) => {
        const yy = top + (k / 40) * travel
        return (
          <div key={k}>
            <div className="x32-fader-comb" style={{ top: yy, left: 14 }} />
            <div className="x32-fader-comb" style={{ top: yy, left: 29 }} />
          </div>
        )
      })}
      <div className="x32-fader-slot" style={{ top: top - 4, height: travel + 8 }} />
      {SCALE.map((d) => (
        <div key={d}>
          <div className="x32-fader-tick" style={{ top: top + (1 - faderPos(d)) * travel - 4 }}>{d}</div>
          <div className="x32-fader-line" style={{ top: top + (1 - faderPos(d)) * travel }} />
          <div className="x32-fader-line x32-fader-line-r" style={{ top: top + (1 - faderPos(d)) * travel }} />
        </div>
      ))}
      <div className="x32-fader-tick" style={{ top: top + travel - 4 }}>-∞</div>
      <div className="x32-fader-cap" style={{ top: capY, touchAction: 'none' }} role="slider" aria-label={aria} aria-valuemin={-90} aria-valuemax={10} aria-valuenow={Math.round(db * 10) / 10}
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
          onChange(faderDb(d.pos - ((e.clientY - d.y) / d.scale / travel) * (e.shiftKey ? 0.2 : 1)))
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
        }} />
    </div>
  )
}

/** LED meter: segments from the top (dB thresholds), lit at or above the level. */
export function Meter({ x, y, w = 8, h, level, marks, labels }: { x: number; y: number; w?: number; h: number; level: number; marks: number[]; labels?: string[] }) {
  const seg = h / marks.length
  return (
    <div className="x32-meter" style={at(x, y, w, h)}>
      {marks.map((m, k) => (
        <div key={k} className={`x32-seg ${k === 0 ? 'x32-seg-red' : m >= -12 ? 'x32-seg-amber' : 'x32-seg-green'}${level >= m ? ' is-on' : ''}`}
          style={{ top: k * seg + 1, height: seg - 2 }} />
      ))}
      {labels && labels.map((l, k) => <div key={l} className="x32-meter-label" style={{ top: k * seg - 4 }}>{l}</div>)}
    </div>
  )
}

const SCRIBBLE: Record<ScribbleColor, string> = { OFF: 'off', RD: 'red', GN: 'green', YE: 'yellow', BL: 'blue', MG: 'magenta', CY: 'cyan', WH: 'white' }

/** The channel's colour LCD (UM p7): number, name, and its backlight colour. */
export function Scribble({ x, y, w, h = 28, number, name, color, selected }: { x: number; y: number; w: number; h?: number; number: string; name: string; color: ScribbleColor; selected?: boolean }) {
  return (
    <div className={`x32-lcd x32-lcd-${SCRIBBLE[color]}${selected ? ' is-selected' : ''}`} style={at(x, y, w, h)}>
      <div className="x32-lcd-num">{number}</div>
      <div className="x32-lcd-name">{name}</div>
    </div>
  )
}

/**
 * A push encoder under the display (endless, no scale): a drag of 8 px, 50 px of wheel (a notch is two)
 * or an arrow key is one detent; a click without a drag, Enter or Space pushes it.
 */
export function Encoder({ x, y, size = 40, aria, onTurn, onPush }: { x: number; y: number; size?: number; aria: string; onTurn?: (detents: number) => void; onPush?: () => void }) {
  const drag = useHold<{ y: number; moved: boolean }>()
  const wheel = useRef(0)
  const [turns, setTurns] = useState(0)
  const r = size / 2
  const turn = (n: number) => {
    if (!n || !onTurn) return
    setTurns((t) => t + n)
    onTurn(n)
  }
  return (
    <>
      <Knob x={x} y={y} size={size} collar={false} plain value={(((turns % 20) + 20) % 20) / 20} min={0} max={1} step={0.05} aria={`${aria} knob`} />
      <div className="x32-encoder" style={{ ...at(x - r - 4, y - r - 4, size + 8, size + 8), touchAction: 'none' }} role="button" tabIndex={0} aria-label={aria}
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
