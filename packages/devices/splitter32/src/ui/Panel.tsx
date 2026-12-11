// The Analog splitter 32, front and rear, drawn at its natural size (CANVAS). Generic: no brand.

import { Defs, Ids, Plug, Screw, XlrFemale, XlrMale } from '@audiovibe/device-kit/ui'
import { useId, useState } from 'react'
import { CANVAS, COLS, EAR_W, FRONT_JACKS, FRONT_ROWS, REAR_JACKS, REAR_ROWS, colX, jackName, type JackPlace } from '../layout'
import { createSplitter32State, type Splitter32State } from '../state'
import type { Splitter32ViewProps } from '../device'

const W = CANVAS.width
const H = CANVAS.height

function Ear({ side }: { side: 'left' | 'right' }) {
  const x0 = side === 'left' ? 0 : W - EAR_W
  const hx = side === 'left' ? EAR_W / 2 : W - EAR_W / 2
  return (
    <g className="rio-ear">
      <rect x={x0} y={0} width={EAR_W} height={H} className="rio-ear-plate" />
      <path d={`M${side === 'left' ? EAR_W - 1 : x0 + 1} 0V${H}`} className="rio-seam" />
      {[70, 240, 640, 810].map((y) => (
        <rect key={y} x={hx - 24} y={y - 12} width={48} height={24} rx={12} className="rio-ear-hole" />
      ))}
    </g>
  )
}

function Jacks({ list, jacks, selected, onJack, setHover }: {
  list: JackPlace[]
  jacks: Splitter32ViewProps['jacks']
  selected: string | null
  onJack?: (id: string) => void
  setHover: (f: (h: JackPlace | null) => JackPlace | null) => void
}) {
  return (
    <>
      {list.map((j) => (
        <g key={j.id}>
          <text x={j.x} y={j.y - j.r - (j.female ? 32 : 14)} className="spl-num">{j.print}</text>
          {j.female ? <XlrFemale x={j.x} y={j.y} r={j.r} /> : <XlrMale x={j.x} y={j.y} r={j.r} />}
          <Screw x={j.x - j.r - 8} y={j.y - j.r + 4} r={5} />
          <Screw x={j.x + j.r + 8} y={j.y + j.r - 4} r={5} />
        </g>
      ))}
      {/* plugs, right to left: each cable runs behind its left neighbour's plug */}
      {list.filter((j) => jacks[j.id]?.plugged).reverse().map((j) => <Plug key={j.id} x={j.x} y={j.y} r={j.r} />)}
      {list.map((j) => {
        const sel = selected === j.id
        return (
          <g key={j.id}>
            {sel && <circle cx={j.x} cy={j.y} r={j.r + 9} className="rio-selected" />}
            <circle
              cx={j.x}
              cy={j.y}
              r={j.r}
              className="rio-hit"
              data-jack={j.id}
              data-selected={sel ? 'true' : 'false'}
              aria-label={jackName(j.id)}
              onMouseEnter={() => setHover(() => j)}
              onMouseLeave={() => setHover((h) => (h === j ? null : h))}
              onClick={() => onJack?.(j.id)}
            />
          </g>
        )
      })}
    </>
  )
}

function HoverName({ j }: { j: JackPlace }) {
  const text = jackName(j.id)
  const w = 26 + text.length * 14
  const y = j.y - j.r - 74
  return (
    <g className="rio-hover" pointerEvents="none">
      <rect x={j.x - w / 2} y={y} width={w} height={40} rx={6} />
      <text x={j.x} y={y + 28}>{text}</text>
    </g>
  )
}

function Shell({ label, side, children }: { label: string; side: 'front' | 'rear'; children: React.ReactNode }) {
  const prefix = 'spl' + useId().replace(/[^a-zA-Z0-9]/g, '')
  return (
    <Ids.Provider value={prefix}>
      <svg className={`spl-root spl-${side}`} width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${label} · Analog splitter 32`}>
        <Defs prefix={prefix} />
        <rect x={EAR_W} y={0} width={W - 2 * EAR_W} height={H} className="rio-face" />
        <Ear side="left" />
        <Ear side="right" />
        {children}
      </svg>
    </Ids.Provider>
  )
}

/** Row caption at the left of a row of connectors, and a thin line under the section. */
function RowCaption({ x, y, text }: { x: number; y: number; text: string }) {
  return <text x={x} y={y} className="spl-row">{text}</text>
}

export function FrontPanel({ label, jacks, selected = null, onJack }: Splitter32ViewProps) {
  const [hover, setHover] = useState<JackPlace | null>(null)
  const left = colX(0) - 95
  return (
    <Shell label={label} side="front">
      <text x={EAR_W + 40} y={70} className="spl-title">ANALOG SPLITTER 32</text>
      <text x={EAR_W + 40} y={100} className="spl-sub">32 CH · 1 IN : 2 OUT · A DIRECT · B ISOLATED (REAR)</text>
      {/* INPUT section on a dark band, A DIRECT OUT section under it */}
      <rect x={left - 20} y={FRONT_ROWS[0].y - 95} width={colX(COLS - 1) - left + 90} height={FRONT_ROWS[1].y - FRONT_ROWS[0].y + 170} rx={10} className="spl-band" />
      <RowCaption x={left - 6} y={FRONT_ROWS[0].y - 74} text="INPUT" />
      <RowCaption x={left - 6} y={FRONT_ROWS[2].y - 72} text="A · DIRECT OUT" />
      <path d={`M${left - 20} ${FRONT_ROWS[2].y - 95}H${colX(COLS - 1) + 70}`} className="spl-line" />
      <Jacks list={FRONT_JACKS} jacks={jacks} selected={selected} onJack={onJack} setHover={setHover} />
      {hover && <HoverName j={hover} />}
    </Shell>
  )
}

export function RearPanel({ label, jacks = {}, selected = null, onJack, state, onStateChange }: Partial<Splitter32ViewProps> & { label: string }) {
  const [hover, setHover] = useState<JackPlace | null>(null)
  const [inner, setInner] = useState<Splitter32State>(() => state ?? createSplitter32State())
  const dev = state ?? inner
  const flip = (i: number) => {
    const next = { ...dev, lift: dev.lift.map((l, k) => (k === i ? !l : l)) }
    if (!state) setInner(next)
    onStateChange?.(next)
  }
  return (
    <Shell label={label} side="rear">
      <text x={W - EAR_W - 40} y={70} className="spl-title" textAnchor="end">B · ISOLATED OUT</text>
      {REAR_ROWS.map((row) => (
        <path key={row.y} d={`M${W - colX(COLS - 1) - 70} ${row.y + 150}H${W - colX(0) + 70}`} className="spl-line" />
      ))}
      {/* GND LIFT switch under each B output */}
      {REAR_JACKS.map((j, i) => (
        <g key={j.id} className="spl-control" data-control={`lift${i + 1}`} data-on={dev.lift[i] ? 'true' : 'false'} onClick={() => flip(i)}>
          <rect x={j.x - 13} y={j.y + j.r + 22} width={26} height={44} rx={4} className="spl-lift-body" />
          <rect x={j.x - 8} y={dev.lift[i] ? j.y + j.r + 46 : j.y + j.r + 26} width={16} height={16} rx={2} className="spl-lift-lever" />
          <text x={j.x} y={j.y + j.r + 84} className="spl-lift-text">LIFT</text>
        </g>
      ))}
      <Jacks list={REAR_JACKS} jacks={jacks} selected={selected} onJack={onJack} setHover={setHover} />
      {hover && <HoverName j={hover} />}
    </Shell>
  )
}
