// The CL5 rear panel (OM p16, Rear Panel drawing), as seen from behind: LAMP, MIDI IN/OUT, WORD CLOCK
// IN/OUT, GPI, DIGITAL OUT, OMNI IN 1-8 and OMNI OUT 1-8, Dante PRIMARY/SECONDARY, NETWORK, SLOT 1-3,
// the fan, DC POWER INPUT, AC IN and the POWER switch. Only the OMNI jacks and DIGITAL OUT take cables here: audiovibe
// studio keeps the cables, the view draws the plugs and reports clicks.

import { useState } from 'react'
import './rear.css'

export const REAR_W = 2546
export const REAR_H = 760

export interface RearJack {
  plugged: boolean
}

export interface RearPanelProps {
  /** OMNIIN1-8, OMNIOUT1-8, DIGOUT. */
  jacks?: Record<string, RearJack>
  selected?: string | null
  onJack?: (id: string) => void
}

const OMNI_X = Array.from({ length: 8 }, (_, i) => 200 + i * 108)
const OMNI_IN_Y = 330
const OMNI_OUT_Y = 500
const XLR_R = 38

/** Female XLR socket: three holes and the latch. */
function XlrFemale({ x, y, r }: { x: number; y: number; r: number }) {
  return (
    <g>
      <rect x={x - r * 1.22} y={y - r * 1.22} width={r * 2.44} height={r * 2.44} rx={r * 0.25} className="rp-flange" />
      <circle cx={x} cy={y} r={r} className="rp-xlr-body" />
      <circle cx={x} cy={y} r={r * 0.8} className="rp-xlr-face" />
      {[[-0.34, -0.05], [0.34, -0.05], [0, 0.42]].map(([dx, dy], i) => (
        <circle key={i} cx={x + dx * r} cy={y + dy * r} r={r * 0.13} className="rp-hole" />
      ))}
      <rect x={x - r * 0.3} y={y - r * 1.18} width={r * 0.6} height={r * 0.28} rx={3} className="rp-latch" />
    </g>
  )
}

/** Male XLR: a ring and three pins. */
function XlrMale({ x, y, r }: { x: number; y: number; r: number }) {
  return (
    <g>
      <rect x={x - r * 1.22} y={y - r * 1.22} width={r * 2.44} height={r * 2.44} rx={r * 0.25} className="rp-flange" />
      <circle cx={x} cy={y} r={r * 1.02} className="rp-ring" />
      <circle cx={x} cy={y} r={r * 0.84} className="rp-xlr-body" />
      <circle cx={x} cy={y} r={r * 0.66} className="rp-hole" />
      {[[-0.34, 0], [0.34, 0], [0, 0.4]].map(([dx, dy], i) => (
        <circle key={i} cx={x + dx * r} cy={y + dy * r} r={r * 0.1} className="rp-pin" />
      ))}
    </g>
  )
}

/** A cable plugged in, seen from behind the console: the plug's boot and the cable falling down. */
function Plug({ x, y, r }: { x: number; y: number; r: number }) {
  return (
    <g className="rp-plug" data-plug="">
      {/* kısa sarkar: OMNI OUT altındaki Dante PRIMARY/SECONDARY jakları ve yazıları görünür kalır */}
      <path d={`M${x} ${y + r * 0.6} C${x} ${y + r * 1.2} ${x + r * 0.35} ${y + r * 1.5} ${x + r * 0.45} ${y + r * 2.1}`} className="rp-cable" />
      <circle cx={x} cy={y} r={r * 0.95} className="rp-plug-shell" />
      <circle cx={x} cy={y} r={r * 0.62} className="rp-plug-boot" />
      <circle cx={x} cy={y} r={r * 0.3} className="rp-plug-end" />
    </g>
  )
}

/** Round DIN socket (MIDI). */
function Din({ x, y, label }: { x: number; y: number; label: string }) {
  return (
    <g>
      <circle cx={x} cy={y} r={30} className="rp-flange" />
      <circle cx={x} cy={y} r={22} className="rp-hole" />
      {[-60, -30, 0, 30, 60].map((a) => (
        <circle key={a} cx={x + Math.sin((a * Math.PI) / 180) * 13} cy={y - Math.cos((a * Math.PI) / 180) * 13} r={2.4} className="rp-pin" />
      ))}
      <text x={x} y={y + 52} className="rp-label">{label}</text>
    </g>
  )
}

/** BNC socket (WORD CLOCK). */
function Bnc({ x, y, label }: { x: number; y: number; label: string }) {
  return (
    <g>
      <circle cx={x} cy={y} r={24} className="rp-ring" />
      <circle cx={x} cy={y} r={14} className="rp-xlr-body" />
      <circle cx={x} cy={y} r={4} className="rp-pin" />
      <text x={x} y={y + 50} className="rp-label">{label}</text>
    </g>
  )
}

/** etherCON (Dante) / RJ-45 (NETWORK). */
function Ether({ x, y, label, round }: { x: number; y: number; label: string; round?: boolean }) {
  return (
    <g>
      {round && <circle cx={x} cy={y} r={40} className="rp-flange" />}
      <rect x={x - 22} y={y - 18} width={44} height={34} rx={3} className="rp-hole" />
      <rect x={x - 8} y={y + 10} width={16} height={8} className="rp-xlr-body" />
      <text x={x} y={y + 66} className="rp-label">{label}</text>
    </g>
  )
}

/** An empty MY card slot with its blank panel. */
function Slot({ x, n }: { x: number; n: number }) {
  return (
    <g>
      <rect x={x} y={118} width={160} height={500} rx={6} className="rp-slot" />
      {[140, 596].map((y) => [x + 22, x + 138].map((sx) => <circle key={`${sx}${y}`} cx={sx} cy={y} r={7} className="rp-screw" />))}
      <rect x={x + 44} y={96} width={72} height={20} rx={2} className="rp-tag" />
      <text x={x + 80} y={111} className="rp-tag-text">SLOT {n}</text>
    </g>
  )
}

export function RearPanel({ jacks = {}, selected = null, onJack }: RearPanelProps) {
  const [hover, setHover] = useState<{ id: string; x: number; y: number } | null>(null)
  const cables = [
    ...OMNI_X.map((x, i) => ({ id: `OMNIIN${i + 1}`, name: `OMNI IN ${i + 1}`, x, y: OMNI_IN_Y, male: false })),
    ...OMNI_X.map((x, i) => ({ id: `OMNIOUT${i + 1}`, name: `OMNI OUT ${i + 1}`, x, y: OMNI_OUT_Y, male: true })),
    { id: 'DIGOUT', name: 'DIGITAL OUT', x: 960, y: 170, r: 26, male: true },
  ].map((j) => ({ r: XLR_R, ...j }))
  return (
    <div className="cl5-rear">
      <svg viewBox={`0 0 ${REAR_W} ${REAR_H}`} width={REAR_W} height={REAR_H} role="img" aria-label="CL5 rear panel">
        <rect x={20} y={40} width={REAR_W - 40} height={REAR_H - 80} rx={18} className="rp-chassis" />
        <rect x={60} y={80} width={REAR_W - 120} height={REAR_H - 160} rx={10} className="rp-panel" />

        {/* LAMP, MIDI, WORD CLOCK, GPI, DIGITAL OUT */}
        <XlrFemale x={160} y={170} r={26} />
        <text x={160} y={228} className="rp-label">LAMP</text>
        <Din x={330} y={170} label="MIDI IN" />
        <Din x={420} y={170} label="MIDI OUT" />
        <Bnc x={560} y={170} label="IN" />
        <Bnc x={640} y={170} label="OUT" />
        <text x={600} y={128} className="rp-label">WORD CLOCK</text>
        <path d="M720 150 h150 l-12 44 h-126 Z" className="rp-flange" />
        <path d="M736 158 h118 l-9 28 h-100 Z" className="rp-hole" />
        <text x={795} y={228} className="rp-label">GPI</text>
        <text x={960} y={228} className="rp-label">DIGITAL OUT</text>

        {/* OMNI IN 1-8, OMNI OUT 1-8 */}
        <text x={154} y={OMNI_IN_Y - 78} className="rp-title">OMNI IN</text>
        <text x={154} y={OMNI_OUT_Y - 78} className="rp-title">OMNI OUT</text>
        {OMNI_X.map((x, i) => (
          <g key={x}>
            <text x={x} y={OMNI_IN_Y - 52} className="rp-num">{i + 1}</text>
            <text x={x} y={OMNI_OUT_Y - 52} className="rp-num">{i + 1}</text>
          </g>
        ))}
        {cables.map((j) => (j.male ? <XlrMale key={j.id} x={j.x} y={j.y} r={j.r} /> : <XlrFemale key={j.id} x={j.x} y={j.y} r={j.r} />))}

        {/* Dante, NETWORK */}
        <rect x={130} y={600} width={420} height={0} className="rp-line" />
        <Ether x={230} y={630} label="PRIMARY" round />
        <Ether x={360} y={630} label="SECONDARY" round />
        <text x={500} y={622} className="rp-dante">Dante</text>
        <Ether x={760} y={630} label="NETWORK" />

        {/* SLOT 1-3 */}
        {[1, 2, 3].map((n) => (
          <Slot key={n} n={n} x={1130 + (n - 1) * 190} />
        ))}

        {/* fan, DC POWER INPUT, AC IN, POWER */}
        <circle cx={1960} cy={250} r={150} className="rp-fan" />
        {Array.from({ length: 9 }, (_, i) => (
          <circle key={i} cx={1960} cy={250} r={20 + i * 15} className="rp-fan-ring" />
        ))}
        <circle cx={1960} cy={520} r={62} className="rp-flange" />
        <circle cx={1960} cy={520} r={44} className="rp-hole" />
        <text x={1960} y={612} className="rp-label">DC POWER INPUT</text>
        <rect x={2160} y={300} width={64} height={96} rx={6} className="rp-switch" />
        <rect x={2170} y={310} width={44} height={40} rx={3} className="rp-switch-on" />
        <text x={2192} y={420} className="rp-label">POWER</text>
        <rect x={2140} y={478} width={104} height={80} rx={10} className="rp-flange" />
        <path d="M2156 494 h72 v32 l-14 18 h-44 l-14 -18 Z" className="rp-hole" />
        <text x={2192} y={590} className="rp-label">AC IN</text>
        <XlrFemale x={2400} y={170} r={26} />
        <text x={2400} y={228} className="rp-label">LAMP</text>
        <text x={2400} y={640} className="rp-model">CL5</text>

        {cables.filter((j) => jacks[j.id]?.plugged).map((j) => (
          <Plug key={j.id} x={j.x} y={j.y} r={j.r} />
        ))}
        {cables.map((j) => (
          <g key={j.id}>
            {selected === j.id && <circle cx={j.x} cy={j.y} r={j.r + 12} className="rp-selected" />}
            <circle cx={j.x} cy={j.y} r={j.r + 6} className="rp-hit" data-jack={j.id} aria-label={j.name}
              data-selected={selected === j.id ? 'true' : 'false'}
              onMouseEnter={() => setHover({ id: j.name, x: j.x, y: j.y })}
              onMouseLeave={() => setHover(null)}
              onClick={() => onJack?.(j.id)} />
          </g>
        ))}
        {hover && (
          <g className="rp-hover" pointerEvents="none">
            <rect x={hover.x - 90} y={hover.y + XLR_R + 14} width={180} height={40} rx={6} />
            <text x={hover.x} y={hover.y + XLR_R + 42}>{hover.id}</text>
          </g>
        )}
      </svg>
    </div>
  )
}
