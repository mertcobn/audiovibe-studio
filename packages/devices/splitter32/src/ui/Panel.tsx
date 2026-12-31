// The Analog splitter 32, front and rear, drawn at its natural size (CANVAS). A made-up unit: no brand.

import { P } from '@audiovibe/device-kit/rio'
import { Defs, Ids, Plug } from '@audiovibe/device-kit/ui'
import { memo, useId, useState } from 'react'
import { CANVAS, COLS, FLANGE, FRONT_JACKS, FRONT_ROWS, LABEL_UP, LIFT_DOWN, REAR_JACKS, REAR_ROWS, colX, jackName, type JackPlace } from '../layout'
import { createSplitter32State, type Splitter32State } from '../state'
import type { Splitter32ViewProps } from '../device'
import { ChannelLabel, GroundPost, Handle, LiftSwitch, PRINT, Section, SplitterDefs, Use, useUrl } from './parts'

const W = CANVAS.width
const H = CANVAS.height
/** Left and right edge of a row of connectors. */
const X1 = colX(0) - FLANGE.w
const X2 = colX(COLS - 1) + FLANGE.w
/** Rack holes of 4U: two pairs in each ear. */
const HOLES_Y = [74, 232, 648, 806]
const holes = [44, W - 44].flatMap((x) => HOLES_Y.map((y) => `M${x - 11} ${y - 17}H${x + 11}A17 17 0 0 1 ${x + 11} ${y + 17}H${x - 11}A17 17 0 0 1 ${x - 11} ${y - 17}Z`)).join('')
const outline = `M10 0H${W - 10}Q${W} 0 ${W} 10V${H - 10}Q${W} ${H} ${W - 10} ${H}H10Q0 ${H} 0 ${H - 10}V10Q0 0 10 0Z`

/** The front plate, one piece of steel, cut through at the rack holes. */
function Plate({ fill }: { fill: string }) {
  const url = useUrl()
  return (
    <g>
      <path d={outline + holes} fillRule="evenodd" fill={url(fill)} /><path d={outline + holes} fillRule="evenodd" fill={url('grain')} />
      <path d={`M8 1.4H${W - 8}M1.4 8V${H - 8}`} stroke="#fff" strokeOpacity={0.2} strokeWidth={2.4} /><path d={`M8 ${H - 1.4}H${W - 8}M${W - 1.4} 8V${H - 8}`} stroke="#000" strokeOpacity={0.5} strokeWidth={2.8} />
      <path d={holes} fill="none" stroke="#000" strokeOpacity={0.6} strokeWidth={2} /><path d={holes} transform="translate(0 1.6)" fill="none" stroke="#fff" strokeOpacity={0.12} strokeWidth={1.2} />
    </g>
  )
}

/** Connectors and their numbers. */
function Connectors({ list }: { list: JackPlace[] }) {
  return (
    <g>
      {list.map((j) => <ChannelLabel key={j.id} x={j.x} y={j.y - LABEL_UP} filled={j.female}>{j.print}</ChannelLabel>)}
      {list.map((j) => <Use key={j.id} n={j.female ? 'female' : 'male'} x={j.x} y={j.y} />)}
    </g>
  )
}

/** Everything of the front that never changes. */
const Front = memo(function Front() {
  const names = FRONT_ROWS[0].y - LABEL_UP - 34
  return (
    <g>
      <Plate fill="face" />
      <Handle x={104} y1={150} y2={730} /><Handle x={W - 104} y1={150} y2={730} />
      <Section y={names} x1={X1} x2={X2} w={104} filled>INPUT</Section>
      <P x={X1} y={24} h={19} a="start" b={1} ws={0} c={PRINT}>ANALOG SPLITTER 32</P>
      <P x={X2} y={24} h={12.4} a="end" b={0.3} ws={0} c={PRINT}>32 CH · 1 IN : 2 OUT · A DIRECT · B ISOLATED (REAR)</P>
      <Section y={FRONT_ROWS[2].y - LABEL_UP - 27} x1={X1} x2={X2} w={176} filled={false}>A · DIRECT OUT</Section>
      <Connectors list={FRONT_JACKS} />
    </g>
  )
})

/** Everything of the rear that never changes: the case, narrower than the front plate behind it. */
const Rear = memo(function Rear() {
  const url = useUrl()
  const [l, r] = [X1 - 24, X2 + 24]
  return (
    <g>
      <Plate fill="back" />
      <rect x={l - 8} y={14} width={r - l + 16} height={H - 24} rx={6} fill="#000" fillOpacity={0.45} />
      <rect x={l} y={10} width={r - l} height={H - 20} rx={4} fill={url('case')} /><rect x={l} y={10} width={r - l} height={H - 20} rx={4} fill={url('grain')} />
      <path d={`M${l + 2} 11.4H${r - 2}M${l + 1.4} 14V${H - 14}`} stroke="#fff" strokeOpacity={0.2} strokeWidth={2.4} /><path d={`M${l + 2} ${H - 11.4}H${r - 2}M${r - 1.4} 14V${H - 14}`} stroke="#000" strokeOpacity={0.5} strokeWidth={2.8} />
      {[34, H - 34].flatMap((y) => [0, 1, 2, 3, 4].map((i) => <Use key={`${i} ${y}`} n="bolt" x={l + 28 + (i * (r - l - 56)) / 4} y={y} />))}
      <P x={X2} y={92} h={24} a="end" b={1.1} ws={0} c={PRINT}>B · ISOLATED OUT</P>
      {REAR_ROWS.map((row) => (
        <g key={row.y}>
          <path d={`M${X1} ${row.y - LABEL_UP - 12}V${row.y - LABEL_UP - 24}H${X2}V${row.y - LABEL_UP - 12}`} fill="none" stroke={PRINT} strokeWidth={2.4} />
          {FRONT_JACKS.slice(0, COLS).map((j) => (
            <g key={j.id}><P x={j.x} y={row.y + LIFT_DOWN - 37} h={9.6} b={0.4} c={PRINT}>GND</P><P x={j.x} y={row.y + LIFT_DOWN + 38} h={9.6} b={0.4} c={PRINT}>LIFT</P></g>
          ))}
        </g>
      ))}
      <GroundPost x={X1 + 110} y={H - 76} />
      <Connectors list={REAR_JACKS} />
    </g>
  )
})

function Jacks({ list, jacks, selected, onJack, setHover }: {
  list: JackPlace[]
  jacks: Splitter32ViewProps['jacks']
  selected: string | null
  onJack?: (id: string) => void
  setHover: (f: (h: JackPlace | null) => JackPlace | null) => void
}) {
  return (
    <>
      {/* plugs, right to left: each cable runs behind its left neighbour's plug */}
      {list.filter((j) => jacks[j.id]?.plugged).reverse().map((j) => <Plug key={j.id} x={j.x} y={j.y} r={j.r} />)}
      {list.map((j) => {
        const sel = selected === j.id
        return (
          <g key={j.id}>
            {sel && <circle cx={j.x} cy={j.y} r={j.r + 4} className="rio-selected" />}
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
        <SplitterDefs />
        {children}
      </svg>
    </Ids.Provider>
  )
}

export function FrontPanel({ label, jacks, selected = null, onJack }: Splitter32ViewProps) {
  const [hover, setHover] = useState<JackPlace | null>(null)
  return (
    <Shell label={label} side="front">
      <Front />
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
      <Rear />
      {/* GND LIFT switch under each B output */}
      {REAR_JACKS.map((j, i) => (
        <g key={j.id} className="spl-control" data-control={`lift${i + 1}`} data-on={dev.lift[i] ? 'true' : 'false'} onClick={() => flip(i)}>
          <rect x={j.x - 40} y={j.y + LIFT_DOWN - 44} width={80} height={90} className="spl-area" />
          <LiftSwitch x={j.x} y={j.y + LIFT_DOWN} on={dev.lift[i]} />
        </g>
      ))}
      <Jacks list={REAR_JACKS} jacks={jacks} selected={selected} onJack={onJack} setHover={setHover} />
      {hover && <HoverName j={hover} />}
    </Shell>
  )
}
