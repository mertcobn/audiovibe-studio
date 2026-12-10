// The X32's hardware controls, drawn at canvas size (the panel scales the whole console): endless
// knobs with an amber LED collar, lit buttons, motor faders (moved by their cap only, like the CL5's),
// LED meters and colour scribble strips.

import { useRef, type CSSProperties, type ReactNode } from 'react'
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

export type BtnColor = 'amber' | 'green' | 'red' | 'white' | 'blue'

export function Button({ x, y, w = 44, h = 30, lit = false, color = 'amber', label, caption, onClick, disabled, aria }: {
  x: number; y: number; w?: number; h?: number; lit?: boolean; color?: BtnColor; label?: string; caption?: string; onClick?: () => void; disabled?: boolean; aria?: string
}) {
  return (
    <>
      <button type="button" className={`x32-btn x32-btn-${color}${lit ? ' is-lit' : ''}`} style={at(x, y, w, h)} disabled={disabled}
        aria-label={aria ?? caption ?? label} aria-pressed={onClick ? lit : undefined} onClick={onClick}>
        {label}
      </button>
      {caption && <div className="x32-print x32-caption" style={at(x - 30, y + h + 4, w + 60)}>{caption}</div>}
    </>
  )
}

/**
 * Endless knob with a 15-LED amber collar. Drag up/down (200 px from end to end), the wheel or the
 * arrow keys turn it; `bipolar` lights the collar from the middle (pan, EQ gain). Without `onChange`
 * the collar is dark (UM p6: a dark collar is a parameter the selected channel has not).
 */
export function Knob({ x, y, size = 58, value, min, max, step, onChange, bipolar = false, caption, aria }: {
  x: number; y: number; size?: number; value: number; min: number; max: number; step: number; onChange?: (v: number) => void; bipolar?: boolean; caption?: string; aria: string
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
          {Array.from({ length: LEDS }, (_, k) => {
            const a = ((-135 + (k / (LEDS - 1)) * 270 - 90) * Math.PI) / 180
            return <circle key={k} cx={Math.cos(a) * (r + 6)} cy={Math.sin(a) * (r + 6)} r={2.6} className={lit(k) ? 'x32-collar is-on' : 'x32-collar'} />
          })}
          <circle r={r * 0.86} className="x32-knob-skirt" />
          <circle r={r * 0.66} className="x32-knob-cap" />
          <line x1={0} y1={-r * 0.2} x2={0} y2={-r * 0.8} transform={`rotate(${angle})`} className="x32-knob-mark" />
        </svg>
      </div>
      {caption && <div className="x32-print x32-caption" style={at(x - 60, y + r + 10, 120)}>{caption}</div>}
    </>
  )
}

const SCALE = [10, 5, 0, -5, -10, -20, -30, -40, -50, -60]

/** A 100 mm motor fader: only the cap moves it (a click on the track does nothing). */
export function Fader({ x, y, h, db, onChange, aria }: { x: number; y: number; h: number; db: number; onChange?: (db: number) => void; aria: string }) {
  const drag = useRef<{ y: number; pos: number; scale: number } | null>(null)
  const travel = h - 50
  const pos = faderPos(db)
  const capY = (1 - pos) * travel
  return (
    <div className="x32-fader" style={at(x - 30, y, 60, h)}>
      <div className="x32-fader-slot" style={{ top: 25, height: travel }} />
      {SCALE.map((d) => (
        <div key={d} className="x32-fader-tick" style={{ top: 25 + (1 - faderPos(d)) * travel - 6 }}>{d}</div>
      ))}
      <div className="x32-fader-tick" style={{ top: 25 + travel - 6 }}>-∞</div>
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
export function Scribble({ x, y, w, number, name, color, selected }: { x: number; y: number; w: number; number: string; name: string; color: ScribbleColor; selected?: boolean }) {
  return (
    <div className={`x32-lcd x32-lcd-${SCRIBBLE[color]}${selected ? ' is-selected' : ''}`} style={at(x, y, w, 40)}>
      <div className="x32-lcd-num">{number}</div>
      <div className="x32-lcd-name">{name}</div>
    </div>
  )
}
