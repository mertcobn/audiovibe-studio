// Rio3224-D front panel, drawn at its natural size (CANVAS). Connectors, printing and lamps are the Rio family's
// (@audiovibe/device-kit/rio); the switches at the upper right are this unit's own. Places: measured on Yamaha's photo.

import { useId, useState, type ReactNode } from 'react'
import { DANTE, RIO3224D, YAMAHA } from '@audiovibe/device-kit/rio-logos'
import { L, Lamp, P, PowerMark, RioDefs, RioFrontPlate, RioJacks, RioLamps, useUrl } from '@audiovibe/device-kit/rio'
import { Defs, Ids } from '@audiovibe/device-kit/ui'
import { CANVAS, FRONT_JACKS, PEAK_DBFS, PLACES, SIG_DBFS } from '../layout'
import type { RioViewProps } from '../device'
import { createRio3224DState, highRange, phantomOn, switchPower, unitWithRange, type Rio3224DState } from '../state'
import { LOOK } from './look'

const range = (n: number) => Array.from({ length: n }, (_, i) => i)

/** One click of the UNIT ID rotary switch: 1…F in the low range, 10…1F (0 included) in the high one (DIP 1). */
export const nextUnitId = (unit: number, high = false) => (high ? 16 + ((unit % 16) + 1) % 16 : unit % 16 >= 15 ? 1 : (unit % 16) + 1)

export function FrontPanel({ label, jacks, selected = null, onJack, levels: rawLevels = {}, state, onStateChange }: RioViewProps) {
  const prefix = 'rio' + useId().replace(/[^a-zA-Z0-9]/g, '')
  // device state: controlled (props.state) or kept here
  const [inner, setInner] = useState<Rio3224DState>(() => state ?? createRio3224DState())
  const dev = state ?? inner
  const change = (next: Rio3224DState) => {
    if (!state) setInner(next)
    onStateChange?.(next)
  }
  const phantom = phantomOn(dev)
  const levels = dev.power ? rawLevels : {}
  const lamp = (id: string, which: 'SIG' | 'PEAK' | '48V') => (which === '48V' ? !!phantom[id] : (levels[id] ?? -Infinity) >= (which === 'SIG' ? SIG_DBFS : PEAK_DBFS))

  return (
    <Ids.Provider value={prefix}>
      <svg
        className="rio-root rio-front"
        width={CANVAS.width}
        height={CANVAS.height}
        viewBox={`0 0 ${CANVAS.width} ${CANVAS.height}`}
        role="img"
        aria-label={`${label} · Rio3224-D`}
      >
        <Defs prefix={prefix} />
        <RioDefs look={LOOK} />
        <Feet />
        <RioFrontPlate at={PLACES} look={LOOK}>
          <Bends h={1100} />
          <path d={YAMAHA} transform="translate(176.6 20.9) scale(1.008)" fillRule="evenodd" fill="#f2f2f2" />
          <Vents rows={[68.4, 88.2]} />
          <SwitchPrint />
          <P x={1878.4} y={380} h={9.6} w={65} b={0.5}>I/O RACK</P>
          <path d={RIO3224D} transform="translate(1925.1 362.6)" fillRule="evenodd" fill="#dcdcdc" />
        </RioFrontPlate>
        <RioLamps at={PLACES} on={lamp} />
        <Controls dev={dev} change={change} />
        <RioJacks places={FRONT_JACKS} jacks={jacks} selected={selected} onJack={onJack} />
      </svg>
    </Ids.Provider>
  )
}

/** Rubber feet, under the unit. */
export function Feet({ xs = [[260, 396], [1987, 2122]], top = 1090, bottom = 1153 }: { xs?: [number, number][]; top?: number; bottom?: number }) {
  const url = useUrl()
  return (
    <g>
      <linearGradient id={url('foot').slice(5, -1)} x1="0" y1="0" x2="0" y2="1"><stop offset=".15" stopColor="#1c1b1a" /><stop offset=".3" stopColor="#535250" /><stop offset="1" stopColor="#3b3a38" /></linearGradient>
      {xs.map(([a, b]) => <path key={a} d={`M${a} ${top}H${b}L${b - 6} ${bottom - 4}Q${b - 6.4} ${bottom} ${b - 11} ${bottom}H${a + 11}Q${a + 6.4} ${bottom} ${a + 6} ${bottom - 4}Z`} fill={url('foot')} />)}
    </g>
  )
}

/** Legend beside the DIP switches: its title, two lines with their levers, and the rules above and below. */
export function Legend({ x, w, wt, title, rows, levers }: { x: number; w: number; wt: number; title: string; rows: [string, number][]; levers: [number[], number[]] }) {
  const iw = levers[0].length === 1 ? 13 : 18
  return (
    <g>
      <P x={x} y={136} h={9.2} w={wt} a="start" b={0.5}>{title}</P>
      <L d={`M${x} 143.2H${x + w}M${x} 171.6H${x + w}`} w={1.8} />
      {rows.map(([t, tw], i) => {
        const y = 151 + 12 * i
        return (
          <g key={t}>
            <L d={`M${x + 1.4} ${y - 4.8}V${y + 4.8}M${x + iw} ${y - 4.8}V${y + 4.8}`} w={2.2} /><L d={levers[i].map((up, k) => `M${x + 4 + 5.2 * k} ${up ? y - 2.6 : y + 2.6}h${levers[i].length > 1 ? 4.8 : 5.4}`).join('')} w={4} />
            <P x={x + iw + 5} y={y} h={9} w={tw} a="start" b={0.5}>{t}</P>
          </g>
        )
      })}
    </g>
  )
}

/** Vents over the switches. */
export function Vents({ rows, open = true }: { rows: number[]; /** The middle ones show the dark inside. */ open?: boolean }) {
  const vent = (x: number, y: number, dark: boolean): ReactNode => (
    <g key={`${x} ${y}`}>
      <rect x={x} y={y - 5.4} width={90} height={10.8} rx={5.4} fill={dark ? '#080808' : '#1f1d1c'} /><rect x={x} y={y - 5.4} width={90} height={10.8} rx={5.4} fill="none" stroke="#fff" strokeOpacity={dark ? 0.12 : 0.22} strokeWidth={1.1} />
    </g>
  )
  return <g>{[1205, 1315, 1424.6, 1534, 1643.6].map((x, i) => rows.map((y) => vent(x, y, open && i > 0 && i < 4)))}</g>
}

/** The bent edges beside the ears catch the light. */
export function Bends({ h }: { h: number }) {
  const url = useUrl()
  return (
    <g>
      <linearGradient id={url('bend').slice(5, -1)} x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#4c4b4a" /><stop offset=".5" stopColor="#a3a3a1" /><stop offset="1" stopColor="#5a5958" /></linearGradient>
      <path d={`M115.6 0H121V${h}H115.6ZM2279 0H2284.4V${h}H2279Z`} fill={url('bend')} />
    </g>
  )
}

/** The UNIT ID switch's housing and digits; its window's upper left corner at 1339.6, 135.4. */
export function DialHole() {
  return (
    <g>
      <rect x={1339.6} y={135.4} width={59} height={56.6} fill="#0b0b0b" /><path d="M1341 190.4H1397.4V137" fill="none" stroke="#fff" strokeOpacity={0.16} strokeWidth={1.4} />
      <circle cx={1370} cy={163} r={26.6} fill="#201f1e" stroke="#3b3a39" strokeWidth={1} />
      {'0123456789ABCDEF'.split('').map((c, k) => (
        <g key={c} transform={`rotate(${k * 22.5} 1370 163)`}><P x={1370} y={141.6} h={6.6} b={0.2} c="#a7a6a4">{c}</P></g>
      ))}
    </g>
  )
}

/** The DIP switches' housing; its upper left corner at 1412.6, 139.6. */
export function DipHole({ down }: { /** The arrow beside ON points down. */ down?: boolean }) {
  return (
    <g>
      <rect x={1412.6} y={139.6} width={117.6} height={44} rx={1.4} fill="#0d0d0d" stroke="#2c2b2a" strokeWidth={1.2} /><path d="M1414 141.4H1529" stroke="#fff" strokeOpacity={0.14} strokeWidth={1.2} />
      <g transform="rotate(-90 1421 170)"><P x={1421} y={170} h={7} w={14} b={0.1}>ON</P></g><L d={down ? 'M1421 152.6V159.4M1418.8 157L1421 160L1423.2 157' : 'M1421 160.4V153.6M1418.8 156L1421 153L1423.2 156'} w={1.2} />
      {range(8).map((k) => <P key={k} x={1429.6 + 12.6 * k} y={174} h={8.4} b={0.3}>{k + 1}</P>)}
      <path d={range(8).map((k) => `M${1427.4 + 12.6 * k} 183.6v-3h1.4v3M${1431 + 12.6 * k} 183.6v-3h1.4v3`).join('')} fill="none" stroke="#6f6e6c" strokeWidth={0.8} />
    </g>
  )
}

/** Printing of the switches in the upper right, the same on the Rio3224-D and the Rio1608-D. */
export function SwitchPrint() {
  return (
    <g>

      <Legend x={1207} w={108} wt={108} title="SECONDARY PORT" rows={[['DAISY CHAIN', 75.4], ['REDUNDANT', 71]]} levers={[[1], [0]]} />
      <Legend x={1543} w={77.6} wt={47.4} title="REMOTE" rows={[['NATIVE', 40.6], ['AD8HR', 40]]} levers={[[1, 1], [0, 1]]} />
      <Legend x={1629} w={94} wt={94} title="START UP MODE" rows={[['REFRESH', 53.4], ['RESUME', 48.6]]} levers={[[1, 1], [0, 1]]} />
      <L d="M1305 175V205.4H1467.4V184M1480 139.6V132H1493.4V139.6M1486.6 132V119.6H1546.6V129.4M1505.4 184V190.4H1518.6V184M1512 190.4V205.8H1640.4V175.4" w={1.8} />
      <rect x={1332.4} y={111} width={73} height={14.4} rx={3} fill="none" stroke="#f0f0f0" strokeWidth={1.9} /><P x={1368.8} y={118.4} h={9} w={44} b={0.5}>UNIT ID</P><L d="M1369 125.4V131" w={1.8} />
      <rect x={1331.8} y={131} width={74} height={64.4} rx={2.4} fill="#e6e6e8" /><path d="M1333 194.6H1405" stroke="#8a8a8c" strokeWidth={1.4} />
      <DialHole /><DipHole />

      <P x={1812.4} y={137} h={10} w={56} b={0.6}>SYSTEM</P><P x={1874.4} y={137} h={10} w={38} b={0.6}>SYNC</P>
      <L d="M1802.4 164V149.4H1827.2V164M1862.4 164V149.4H1887.2V164" w={2} />
      <path d={DANTE} transform="translate(1795.6 200.2) scale(.942 1.02)" fillRule="evenodd" fill="#f2f2f2" />
      <P x={1962.8} y={137} h={10} w={99} b={0.6}>+48V&#160;MASTER</P><P x={1937.4} y={193} h={10} w={28} b={0.6}>OFF</P><P x={1974} y={193} h={10} w={22} b={0.6}>ON</P>
      <L d="M2061 178.2H2079" w={2.2} /><PowerMark x={2138.4} y={133.4} r={8.2} />
    </g>
  )
}

interface ControlProps { dev: Rio3224DState; change: (next: Rio3224DState) => void }

/** UNIT ID and the DIP switches, in their housings (DialHole, DipHole). */
export function UnitDial({ dev, change }: ControlProps) {
  return (
    <g>
      {/* UNIT ID: hex rotary switch, pointing at the unit's id (its last hex digit); a click turns it */}
      <g className="rio-control" data-control="unitId" data-value={dev.unitId} onClick={() => change({ ...dev, unitId: nextUnitId(dev.unitId, highRange(dev)) })}>
        <rect x={1339.6} y={135.4} width={59} height={56.6} className="rio-area" />
        <g transform={`rotate(${((dev.unitId % 16) / 16) * 360} 1370 163)`}>
          <circle cx={1370} cy={163} r={16.4} fill="#2b2a29" stroke="#4b4a48" strokeWidth={1} /><circle cx={1370} cy={163} r={4.6} fill="#171615" stroke="#565452" strokeWidth={1} />
          <path d="M1366.8 177.6V167.6M1373.2 177.6V167.6M1366.8 159V151H1363.6L1370 144.6L1376.4 151H1373.2V159" fill="none" stroke="#8f8d8a" strokeWidth={1.4} />
        </g>
      </g>

    </g>
  )
}

export function DipSwitches({ dev, change }: ControlProps) {
  return (
    <g>
      {/* DIP switches 1-8 (state.ts): up at the factory, a click flips one */}
      {range(8).map((k) => {
        const x = 1430 + 12.6 * k
        const y = dev.dip[k] ? 158.4 : 150.6
        return (
          <g key={k} className="rio-control" data-control={`dip${k + 1}`} data-on={dev.dip[k] ? 'true' : 'false'} onClick={() => {
            const dip = dev.dip.map((d, i) => (i === k ? !d : d))
            change({ ...dev, dip, unitId: k === 0 ? unitWithRange(dev.unitId, dip[0]) : dev.unitId })
          }}>
            <rect x={x - 6.2} y={142} width={12.4} height={40} className="rio-area" />
            <rect x={x - 4} y={150} width={8} height={17} fill="#1d1c1b" />
            <rect x={x - 4} y={y} width={8} height={5.4} fill="#f4f3f0" /><path d={dev.dip[k] ? `M${x - 4} ${y}h8l-1 -5h-6Z` : `M${x - 4} ${y + 5.4}h8l-1 7h-6Z`} fill="#6c6a67" />
          </g>
        )
      })}

    </g>
  )
}

/** The switches and lamps in the upper right, where SwitchPrint has their printing. */
export function Controls({ dev, change }: ControlProps) {
  return (
    <g>
      <UnitDial dev={dev} change={change} /><DipSwitches dev={dev} change={change} />
      {/* SYSTEM / SYNC. Device on and synced to the Dante network (TODO(verify): the panel does not
          model the Dante network yet, spec §16, so the unit is drawn powered and synced). */}
      <Lamp id="SYSTEM-GREEN" x={1802.8} y={178.2} r={7.4} c="green" lens="#5f7f75" on={dev.power} /><Lamp id="SYSTEM-RED" x={1827.6} y={178.2} r={7.4} c="red" lens="#7d2b2d" on={false} />
      <Lamp id="SYNC-GREEN" x={1863} y={178.2} r={7.4} c="green" lens="#5f7f75" on={dev.power} /><Lamp id="SYNC-ORANGE" x={1887.6} y={178.2} r={7.4} c="orange" lens="#96705b" on={false} />

      {/* +48V MASTER slide switch: off, no input gets the console's +48V */}
      <g className="rio-control" data-control="master48v" data-on={dev.master48v ? 'true' : 'false'} onClick={() => change({ ...dev, master48v: !dev.master48v })}>
        <rect x={1934} y={148} width={48} height={34} className="rio-area" />
        <rect x={1941.6} y={154.4} width={32} height={21} rx={1.4} fill="#090909" />
        <g transform={`translate(${dev.master48v ? 1957.6 : 1943.6} 156)`}>
          <rect width={14.4} height={18} fill="#3b3a39" /><path d="M1.6 0V18M4.8 0V18M8 0V18M11.2 0V18" stroke="#b9b8b5" strokeWidth={1.3} /><path d="M0 17.4H14.4" stroke="#000" strokeOpacity={0.5} strokeWidth={1.2} />
        </g>
      </g>

      <Lamp id="POWER" x={2047} y={178.4} r={7.8} c="green" lens="#5f7f75" on={dev.power} />
      <PowerKey dev={dev} change={change} />
    </g>
  )
}

/** The power key in its frame; the frame's upper left corner at 2089.6, 158. */
export function PowerKey({ dev, change }: ControlProps) {
  const url = useUrl()
  const key = dev.power ? 0 : -3
  return (
    <g className="rio-control" data-control="power" data-on={dev.power ? 'true' : 'false'} onClick={() => change(switchPower(dev))}>
      <linearGradient id={url('pw').slice(5, -1)} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#161615" /><stop offset=".2" stopColor="#2d2c2b" /><stop offset=".85" stopColor="#333231" /><stop offset="1" stopColor="#1c1b1a" /></linearGradient>
      <linearGradient id={url('pk').slice(5, -1)} x1="0" y1="0" x2=".5" y2="1"><stop offset="0" stopColor="#3a3a39" /><stop offset="1" stopColor="#2b2b2a" /></linearGradient>
      <path d="M2089.6 158H2187.4V166L2185.6 172V292L2188 298V307H2089.4V298L2091.4 292V172L2089.6 166Z" fill="#111110" stroke="#4a4948" strokeWidth={1.2} />
      <path d="M2091 160H2186L2181 172H2096Z" fill="#3c3b3a" /><rect x={2095} y={171} width={87} height={122} fill={url('pw')} /><path d="M2091 305.4H2186L2181 293H2096Z" fill="#454442" />
      <rect x={2101} y={190.6} width={74} height={78} rx={4} fill="#0c0c0b" />
      <g transform={`translate(0 ${key})`}><rect x={2103.6} y={195} width={69} height={68.6} rx={3.4} fill={url('pk')} stroke="#6b6a68" strokeWidth={1.5} /><path d="M2106 261H2170" stroke="#8b8a88" strokeWidth={1.3} /></g>
    </g>
  )
}
