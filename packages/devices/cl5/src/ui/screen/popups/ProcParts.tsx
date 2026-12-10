// Parts shared by the HPF/EQ and DYNAMICS windows: tool buttons (OM p22), channel select
// buttons with range selection (OM p24), level meters and the dynamics graph (RM p59-64).

import { ChannelIcon } from '../ChannelIcon'
import type { ReactNode } from 'react'
import { channelLabel } from '../../../model/ids'
import { dynResponse, type DynamicsState } from '../../../model/dynamics'
import { useStore } from '../../store'
import { useChannelDb, useEqOutDb, useGrDb } from '../../meters'
import { dragProcChannel, pressProcChannel } from './procChannels'

/** LIBRARY, DEFAULT, COPY, PASTE and COMPARE in the title bar (OM p22). Disabled buttons are grayed. */
export function ToolButtons(props: {
  onLibrary: () => void
  onDefault: () => void
  onCopy?: () => void
  onPaste?: () => void
  onCompare?: () => void
}) {
  const btn = (label: string, icon: string, fn: (() => void) | undefined) => (
    <button type="button" className="win-tool gray proc-tool" disabled={!fn} onClick={fn}>
      <span className="proc-tool-icon">{icon}</span>
      {label}
    </button>
  )
  return (
    <>
      {btn('LIBRARY', '▭', props.onLibrary)}
      {btn('DEFAULT', '▯', props.onDefault)}
      {btn('COPY', '▤', props.onCopy)}
      {btn('PASTE', '▥', props.onPaste)}
      {btn('COMPARE', '⚖', props.onCompare)}
    </>
  )
}

/**
 * Channel select button (RM p60, p63-64): channel number and name; lit in the channel color
 * when selected or inside the picked range. Dragging across buttons picks a range (OM p24).
 */
export function ProcChannelButton(props: { id: string; list: string[]; picked: boolean; extra?: ReactNode; className?: string }) {
  const ch = useStore((s) => s.console.channels[props.id])
  const label = props.id.startsWith('STIN') ? `ST IN${props.id.slice(4, -1)}` : props.id === 'STL' ? 'ST' : channelLabel(props.id)
  return (
    <button
      type="button"
      className={`proc-head ${props.picked ? `bg-${ch.color}` : `cn-${ch.color}`} with-icon ${props.className ?? ''}`}
      onPointerDown={() => pressProcChannel(props.id)}
      onPointerEnter={(e) => e.buttons === 1 && dragProcChannel(props.list, props.id)}
    >
      <ChannelIcon icon={ch.icon} />
      <span className="proc-head-num">{label}</span>
      <span className="proc-head-name">{ch.name}</span>
      {props.extra}
    </button>
  )
}

const METER_MARKS = ['OVER', '6', '12', '18', '30', '60']

/** Peak meter bar, 0 dB at the top and -60 dB at the bottom. */
export function MeterBar({ db, className }: { db: number; className?: string }) {
  const h = db === -Infinity ? 0 : Math.max(0, Math.min(1, (db + 60) / 60))
  return (
    <div className={`proc-meter ${className ?? ''}`}>
      <div className={`proc-meter-fill ${db >= 0 ? 'over' : ''}`} style={{ height: `${h * 100}%` }} />
    </div>
  )
}

/**
 * IN/OUT level meters of a channel. EQ (RM p59 I): before and after the EQ. Dynamics (RM p62 0,
 * `gr` = the processor): IN after the EQ, OUT after the dynamics, and the GR meter.
 */
export function LevelMeters({ id, gr }: { id: string; gr?: 0 | 1 }) {
  const dyn = gr !== undefined
  const pre = useChannelDb(id, 'PRE EQ')
  const post = useChannelDb(id, 'POST EQ')
  const eqOut = useEqOutDb(id)
  const reduction = useGrDb(id, gr ?? 0)
  const inDb = dyn ? eqOut : pre
  const outDb = dyn ? post : eqOut
  return (
    <div className="proc-meters">
      {dyn && (
        <div className="proc-meter-col">
          <span>GR</span>
          {/* the bar grows downwards with the reduction, 0 to 60 dB */}
          <MeterBar db={reduction < 0 ? -60 - reduction : -Infinity} className="gr" />
        </div>
      )}
      <div className="proc-meter-col">
        <span>IN</span>
        <MeterBar db={inDb} />
      </div>
      <div className="proc-meter-scale">
        {METER_MARKS.map((m) => (
          <span key={m}>{m === 'OVER' ? '-OVER-' : `- ${m} -`}</span>
        ))}
      </div>
      <div className="proc-meter-col">
        <span>OUT</span>
        <MeterBar db={outDb} />
      </div>
    </div>
  )
}

/** Dynamics input/output graph, -60 … +18 dB on both axes (RM p62 screenshot). */
export function DynGraph({ dyn, size, labels }: { dyn: DynamicsState; size: number; labels?: boolean }) {
  const lo = -72
  const hi = 18
  const pos = (db: number) => ((db - lo) / (hi - lo)) * size
  const pts: string[] = []
  for (let x = lo; x <= hi; x += 0.5) {
    const y = dynResponse(dyn, x)
    pts.push(`${pos(x).toFixed(1)},${(size - pos(Math.max(lo, Math.min(hi, y)))).toFixed(1)}`)
  }
  const grid = [-60, -40, -20, 0]
  return (
    <svg className={`dyn-graph ${dyn.on ? 'on' : ''}`} width={size} height={size}>
      {grid.map((g) => (
        <g key={g}>
          <line x1={pos(g)} x2={pos(g)} y1={0} y2={size} className={g === 0 ? 'dg-grid0' : 'dg-grid'} />
          <line y1={size - pos(g)} y2={size - pos(g)} x1={0} x2={size} className={g === 0 ? 'dg-grid0' : 'dg-grid'} />
        </g>
      ))}
      {labels &&
        [...grid, 18].map((g) => (
          <text key={g} x={pos(g) + 2} y={size - 2} className="dg-label">
            {g > 0 ? `+${g}` : g}
          </text>
        ))}
      <polyline points={pts.join(' ')} className="dg-curve" />
    </svg>
  )
}
