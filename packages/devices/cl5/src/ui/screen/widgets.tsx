// Touch screen building blocks: knobs, buttons, fields, EQ graph.

import { RTA_BANDS } from '../../model/meter'
import type { CSSProperties, MouseEvent, ReactNode } from 'react'
import type { HpfSlope } from '../../model/eq'
import { designEq, eqResponseDb, type EqParams } from '../../audio/eqDsp'
import { anyKeyHeld } from '../panel/holdState'

export type KnobColor = 'pink' | 'blue' | 'cyan' | 'purple' | 'white' | 'red' | 'green' | 'gray'


export function ScreenKnob(props: {
  color: KnobColor
  angle: number
  value?: ReactNode
  caption?: ReactNode
  size?: number
  /** Pink frame: the knob that was touched. */
  selected?: boolean
  /** White frame: knob on the row assigned to the multifunction knobs. */
  assigned?: boolean
  dim?: boolean
  /** POST send: black scale (RM p14). */
  darkScale?: boolean
  onPress?: () => void
}) {
  const size = props.size ?? 26
  return (
    // released here while a held key waits for a knob: a touch (holdState.ts)
    <div className="sk-wrap" onClick={props.onPress} onPointerUp={() => anyKeyHeld() && props.onPress?.()}>
      <div
        className={`sk sk-${props.dim ? 'gray' : props.color} ${props.selected ? 'sk-selected' : props.assigned ? 'sk-assigned' : ''} ${props.darkScale ? 'sk-post' : ''}`}
        style={{ width: size, height: size }}
      >
        <div className="sk-pointer" style={{ transform: `rotate(${props.angle}deg)` }} />
      </div>
      {props.value !== undefined && <div className="sk-value">{props.value}</div>}
      {props.caption !== undefined && <div className="sk-caption">{props.caption}</div>}
    </div>
  )
}

/** Gray circle shown where a knob does not exist for this channel type (RM p9, p37). */
export function GrayCircle({ size = 26 }: { size?: number }) {
  return <div className="gray-circle" style={{ width: size, height: size }} />
}

export function ScreenButton(props: {
  children?: ReactNode
  on?: boolean
  blink?: boolean
  variant?: 'on' | 'red' | 'plain' | 'tab'
  popup?: boolean
  style?: CSSProperties
  className?: string
  onPress?: () => void
}) {
  return (
    <button
      type="button"
      className={`sb sb-${props.variant ?? 'plain'} ${props.on ? 'sb-lit' : ''} ${props.blink ? 'blink' : ''} ${props.className ?? ''}`}
      style={props.style}
      onClick={props.onPress}
    >
      {props.children}
      {props.popup && <span className="sb-popup" />}
    </button>
  )
}

export function Field(props: { title?: ReactNode; style: CSSProperties; children?: ReactNode; className?: string; onPress?: () => void; onOpen?: () => void }) {
  // onOpen: pressing the field (not one of its buttons) opens its window (OM p23)
  const click = (e: MouseEvent) => {
    props.onPress?.()
    if (props.onOpen && !(e.target as HTMLElement).closest('button')) props.onOpen()
  }
  return (
    <div className={`field ${props.className ?? ''} ${props.onOpen ? 'field-open' : ''}`} style={props.style} onClick={click}>
      {props.title !== undefined && <div className="field-title">{props.title}</div>}
      {props.children}
    </div>
  )
}

/** Small round indicator (OVER, Σ CLIP …). */
export function Indicator({ on, children, color = 'red' }: { on?: boolean; children: ReactNode; color?: 'red' | 'green' | 'orange' }) {
  return (
    <span className="ind">
      <span className={`ind-dot ${on ? `ind-${color}` : ''}`} />
      {children}
    </span>
  )
}

// ---------- EQ graph ----------

/** The mixer's sample rate (engine.ts): the graph draws the filters as they run. */
const EQ_GRAPH_RATE = 44100

/** Band points of the HPF/EQ 1ch graph (RM p58 screenshot), in ChannelState.eq.bands order. */
const BAND_POINTS = ['HIGH', 'H-MID', 'L-MID', 'LOW']
/** Frequency grid: the 1ch window marks 20 Hz … 20 kHz (RM p58), the smaller graphs 100, 1k, 10k (OM p20). */
const FULL_SCALE: [number, string][] = [[20, '20'], [50, '50'], [100, '100'], [200, '200'], [500, '500'], [1000, '1k'], [2000, '2k'], [5000, '5k'], [10000, '10k'], [20000, '20k']]
const SHORT_SCALE: [number, string][] = [[100, '100'], [1000, '1k'], [10000, '10k']]

/**
 * EQ curve (RM p10: "graphically indicates the approximate response"): the response of the filters
 * the mixer runs (audio/eqDsp.ts), HPF, ATT and the 4 bands, so the curve is what is heard.
 */
export function EqGraph(props: { eq: EqParams['eq']; hpf?: { on: boolean; freq: number; slope: HpfSlope }; width: number; height: number; labels?: boolean; full?: boolean; rta?: number[] }) {
  const bands = props.eq.bands
  const { width: w, height: h } = props
  // the 1ch graph keeps its dB and Hz labels outside the plot (RM p58); the small graphs draw them inside
  const [left, bottom] = props.full ? [22, 11] : [0, 0]
  const pw = w - left
  const ph = h - bottom
  const fx = (f: number) => left + (Math.log10(f / 20) / 3) * pw
  const fy = (db: number) => ph / 2 - (db / 20) * (ph / 2)
  const params: EqParams = { hpf: props.hpf ?? null, eq: props.eq }
  const design = designEq(EQ_GRAPH_RATE, params)
  const pts: string[] = []
  for (let i = 0; i <= 120; i++) {
    const f = 20 * Math.pow(1000, i / 120)
    const db = eqResponseDb(params, f, EQ_GRAPH_RATE, design)
    pts.push(`${fx(f).toFixed(1)},${fy(Math.max(-20, Math.min(20, db))).toFixed(1)}`)
  }
  return (
    <svg className="eq-graph" width={w} height={h}>
      {props.full && <rect x={left} y={0} width={pw} height={ph} className="eq-frame" />}
      {[10, 0, -10].map((db) => (
        <line key={db} x1={left} x2={w} y1={fy(db)} y2={fy(db)} className={db === 0 ? 'eq-grid0' : 'eq-grid'} />
      ))}
      {(props.full ? FULL_SCALE : SHORT_SCALE).map(([f]) => (
        <line key={f} x1={fx(f)} x2={fx(f)} y1={0} y2={ph} className="eq-grid" />
      ))}
      {props.labels && (
        <>
          {[20, 10, 0, -10, -20].map((db) => (
            <text key={db} x={props.full ? left - 3 : 2} y={Math.min(ph - 2, Math.max(8, fy(db) + 3))} className="eq-label" textAnchor={props.full ? 'end' : undefined}>
              {db > 0 ? `+${db}` : db}
            </text>
          ))}
          {(props.full ? FULL_SCALE : SHORT_SCALE).map(([f, l]) => (
            <text key={l} x={props.full ? fx(f) : fx(f) + 2} y={h - 2} className="eq-label" textAnchor={props.full ? (f === 20 ? 'start' : f === 20000 ? 'end' : 'middle') : undefined}>
              {l}
            </text>
          ))}
        </>
      )}
      {props.rta && <RtaBars levels={props.rta} x={fx} bottom={ph} height={ph * 0.6} />}
      <polyline points={pts.join(' ')} className="eq-curve" />
      {props.full &&
        bands.map((b, i) => {
          const x = fx(Math.min(20000, Math.max(20, b.freq)))
          const y = fy(b.type === 'lpf' || b.type === 'hpf' ? 0 : Math.max(-20, Math.min(20, b.gain)))
          return (
            <g key={i} className="eq-point">
              <circle cx={x} cy={y} r={3.5} />
              <text x={x} y={y - 6} textAnchor="middle">
                {BAND_POINTS[i]}
              </text>
            </g>
          )
        })}
    </svg>
  )
}

/** RTA bars along the bottom of a graph (RM p59 8): 61 bands, 0 dB at full height, -72 dB at none. */
export function RtaBars({ levels, x, bottom, height }: { levels: number[]; x: (f: number) => number; bottom: number; height: number }) {
  return (
    <g className="rta-overlay">
      {RTA_BANDS.map((f, i) => {
        const v = levels[i] ?? -Infinity
        const hgt = v > -72 ? (Math.min(0, v) + 72) / 72 * height : 0
        if (hgt <= 0) return null
        const w = Math.max(1, (x(f * Math.pow(2, 1 / 12)) - x(f / Math.pow(2, 1 / 12))) * 0.8)
        return <rect key={f} x={x(f) - w / 2} y={bottom - hgt} width={w} height={hgt} className={v >= 0 ? 'rta-bar over' : 'rta-bar'} />
      })}
    </g>
  )
}
