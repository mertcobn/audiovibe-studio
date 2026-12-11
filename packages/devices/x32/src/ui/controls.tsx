// The X32's hardware controls, drawn at canvas size (the panel scales the whole console): endless
// knobs with an amber LED collar, lit buttons, motor faders (moved by their cap only, like the CL5's),
// LED meters and colour scribble strips.

import { useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { faderDb, faderPos } from '../model/fader'
import type { ScribbleColor } from '../model/state'

const at = (x: number, y: number, w?: number, h?: number): CSSProperties => ({ left: x, top: y, width: w, height: h })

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
 * Endless knob with a 15-LED amber collar. Drag up/down (200 px from end to end), the wheel or the
 * arrow keys turn it; `bipolar` lights the collar from the middle (pan, EQ gain). Without `onChange`
 * the collar is dark (UM p6: a dark collar is a parameter the selected channel has not).
 */
export function Knob({ x, y, size = 40, value, min, max, step, onChange, bipolar = false, caption, aria, collar = true, plain = false }: {
  x: number; y: number; size?: number; value: number; min: number; max: number; step: number; onChange?: (v: number) => void; bipolar?: boolean; caption?: string; aria: string
  /** The LED ring of the channel strip's knobs; the monitor and display encoders have none. */
  collar?: boolean
  /** No scale either (the display encoders). */
  plain?: boolean
}) {
  const drag = useRef<{ y: number; v: number } | null>(null)
  const t = max > min ? (Math.max(min, Math.min(max, value)) - min) / (max - min) : 0
  const set = (v: number) => onChange?.(Math.round(Math.max(min, Math.min(max, v)) / step) * step)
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
      <div className={`x32-knob${onChange ? '' : ' is-off'}`} style={at(x - r - 12, y - r - 12, size + 24, size + 24)}
        role="slider" aria-label={aria} aria-valuemin={min} aria-valuemax={max} aria-valuenow={value} tabIndex={onChange ? 0 : -1}
        onPointerDown={(e) => {
          if (!onChange) return
          e.preventDefault()
          ;(e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId)
          drag.current = { y: e.clientY, v: value }
        }}
        onPointerMove={(e) => {
          const d = drag.current
          if (!d) return
          // the console is scaled into the tab: a drag is measured on screen
          set(d.v + ((d.y - e.clientY) / 200) * (max - min))
        }}
        onPointerUp={() => (drag.current = null)}
        onPointerCancel={() => (drag.current = null)}
        onWheel={(e) => onChange && set(value + (e.deltaY < 0 ? step : -step))}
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
  const drag = useRef<{ y: number; pos: number; scale: number } | null>(null)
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
      <div className="x32-fader-cap" style={{ top: capY }} role="slider" aria-label={aria} aria-valuemin={-90} aria-valuemax={10} aria-valuenow={Math.round(db * 10) / 10}
        tabIndex={0}
        onPointerDown={(e) => {
          if (!onChange) return
          e.preventDefault()
          e.stopPropagation()
          ;(e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId)
          const rect = (e.currentTarget.parentElement as HTMLElement).getBoundingClientRect()
          // screen px per canvas px (the console is scaled into the tab)
          drag.current = { y: e.clientY, pos, scale: rect.height / h || 1 }
        }}
        onPointerMove={(e) => {
          const d = drag.current
          if (!d || !onChange) return
          onChange(faderDb(d.pos - (e.clientY - d.y) / d.scale / travel))
        }}
        onPointerUp={() => (drag.current = null)}
        onPointerCancel={() => (drag.current = null)}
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
 * A push encoder under the display (endless, no scale): a drag of 8 px, a wheel step or an arrow key
 * is one detent; a click without a drag, Enter or Space pushes it.
 */
export function Encoder({ x, y, size = 40, aria, onTurn, onPush }: { x: number; y: number; size?: number; aria: string; onTurn?: (detents: number) => void; onPush?: () => void }) {
  const drag = useRef<{ y: number; moved: boolean } | null>(null)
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
      <div className="x32-encoder" style={at(x - r - 4, y - r - 4, size + 8, size + 8)} role="button" tabIndex={0} aria-label={aria}
        onPointerDown={(e) => {
          e.preventDefault()
          ;(e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId)
          drag.current = { y: e.clientY, moved: false }
        }}
        onPointerMove={(e) => {
          const d = drag.current
          if (!d) return
          const n = Math.trunc((d.y - e.clientY) / 8)
          if (n) {
            d.y -= n * 8
            d.moved = true
            turn(n)
          }
        }}
        onPointerUp={() => {
          if (drag.current && !drag.current.moved) onPush?.()
          drag.current = null
        }}
        onPointerCancel={() => (drag.current = null)}
        onWheel={(e) => turn(e.deltaY < 0 ? 1 : -1)}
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
