// Front panels, drawn at their natural size (layout.ts CANVAS). Connectors, printing and lamps are the Rio family's
// (@audiovibe/device-kit/rio), the switches the Rio3224-D's (@audiovibe/rio3224d/parts), placed as on each unit.

import { useId, useState } from 'react'
import { PEAK_DBFS, type DeviceViewProps } from '@audiovibe/device-kit'
import { DANTE, RI8D, RIO1608D, RO8D, YAMAHA } from '@audiovibe/device-kit/rio-logos'
import { L, Lamp, P, PowerMark, RedSlide, RioDefs, RioFrontPlate, RioJacks, RioLamps, Slot, Use, useUrl, type RioLook } from '@audiovibe/device-kit/rio'
import { Defs, Ids } from '@audiovibe/device-kit/ui'
import { LOOK } from '@audiovibe/rio3224d/look'
import { Bends, Controls, DialHole, DipHole, DipSwitches, Feet, Legend, PowerKey, SwitchPrint, UnitDial, Vents } from '@audiovibe/rio3224d/parts'
import { createRio3224DState, phantomOn } from '@audiovibe/rio3224d/state'
import { CANVAS, inputsOf, NAME, PLACES, RIOD_JACKS, ROW, type RioDType } from '../layout'
import type { RioDState } from '../model'

const range = (n: number) => Array.from({ length: n }, (_, i) => i)

/** [SIG] at −34 dBFS like the Rio3224-D of the same generation. TODO(verify): their own owner's manuals were not read. */
const SIG_DBFS = -34

const LOOK_3U: RioLook = { ...LOOK, earR: ['#2a2928', '#262524'] }

/** The 1U racks' photos show satin latches and gold pins. */
const LOOK_1U: RioLook = {
  ...LOOK, face: ['#2d2d2d', '#2b2b2b', '#272727'], ear: ['#2e2e2e', '#282828'], earR: ['#2e2e2e', '#282828'], print: ['#e9e9ec', '#e4e4e8'],
  latch: 'satin', pin: 'round', tab: '#d3d3d8', rim: '#111111',
  screw: ['#a0a0a0', '#6b6b6b', '#3f3f3f'], ring: ['#4a4a4a', '#333333'], insert: ['#464646', '#3a3a3a'], lamps: { ...LOOK.lamps, off: ['#3a3a3a', '#262626'] },
}

interface Props extends DeviceViewProps<RioDState> { type: RioDType }
interface ControlProps { dev: RioDState; change: (next: RioDState) => void }
type LampOn = (jack: string, lamp: 'SIG' | 'PEAK' | '48V') => boolean

export function FrontPanel({ type, label, jacks, selected = null, onJack, levels: rawLevels = {}, state, onStateChange }: Props) {
  const prefix = 'riod' + useId().replace(/[^a-zA-Z0-9]/g, '')
  const [inner, setInner] = useState<RioDState>(() => state ?? createRio3224DState(inputsOf(type)))
  const dev = state ?? inner
  const change = (next: RioDState) => {
    if (!state) setInner(next)
    onStateChange?.(next)
  }
  const phantom = phantomOn(dev)
  const levels = dev.power ? rawLevels : {}
  const on: LampOn = (id, which) => (which === '48V' ? !!phantom[id] : (levels[id] ?? -Infinity) >= (which === 'SIG' ? SIG_DBFS : PEAK_DBFS))
  const { width, height } = CANVAS[type]
  return (
    <Ids.Provider value={prefix}>
      <svg className="rio-root rio-front" width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`${label} · ${NAME[type]}`}>
        <Defs prefix={prefix} />
        <RioDefs look={type === 'rio1608d' ? LOOK_3U : LOOK_1U} />
        {type === 'rio1608d' ? <Rio1608 dev={dev} change={change} on={on} /> : <OneU type={type} dev={dev} change={change} on={on} />}
        <RioJacks places={RIOD_JACKS[type]} jacks={jacks} selected={selected} onJack={onJack} />
      </svg>
    </Ids.Provider>
  )
}

function Rio1608({ dev, change, on }: ControlProps & { on: LampOn }) {
  return (
    <g>
      <Feet xs={[[264, 402], [1985, 2122]]} top={650} bottom={712} />
      <RioFrontPlate at={PLACES} look={LOOK_3U}>
        <Bends h={657} />
        <path d={YAMAHA} transform="translate(178 46) scale(1.008)" fillRule="evenodd" fill="#f2f2f2" />
        <Vents rows={[67.7, 87, 106]} open={false} />
        <P x={1896} y={77} h={9.6} w={65} b={0.5}>I/O RACK</P>
        <path d={RIO1608D} transform="translate(1942.9 58.1)" fillRule="evenodd" fill="#dcdcdc" />
        <g transform="translate(-2 24)"><SwitchPrint /></g>
      </RioFrontPlate>
      <RioLamps at={PLACES} on={on} />
      <g transform="translate(-2 24)"><Controls dev={dev} change={change} /></g>
    </g>
  )
}

/** Ears and face plate of the 1U racks. */
function Plate() {
  const url = useUrl()
  const hole = (x: number, y: number) => `M${x - 11} ${y - 16.6}h22a16.6 16.6 0 0 1 0 33.2h-22a16.6 16.6 0 0 1 0 -33.2Z`
  return (
    <g>
      <rect x={118} y={0} width={12} height={220} fill="#0b0b0c" /><rect x={2270} y={0} width={12} height={220} fill="#0b0b0c" />
      {[['M9 0H122V218H9Q0 218 0 209V9Q0 0 9 0Z', 42.5, 'ear'], ['M2278 0H2391Q2400 0 2400 9V209Q2400 218 2391 218H2278Z', 2357.5, 'earR']].map(([d, x, fill]) => (
        <g key={x}>
          {[fill, 'grain'].map((f) => <path key={f} d={`${d}${hole(Number(x), 30)}${hole(Number(x), 188.6)}`} fillRule="evenodd" fill={url(String(f))} />)}
          <path d={hole(Number(x), 30) + hole(Number(x), 188.6)} fill="none" stroke="#000" strokeOpacity={0.5} strokeWidth={1.4} />
        </g>
      ))}
      <rect x={127} y={0} width={2146} height={220} rx={1.6} fill={url('face')} /><rect x={127} y={0} width={2146} height={220} rx={1.6} fill={url('grain')} />
      {/* the plate is bent back above and below */}
      <path d="M127 5H2273" stroke="#565656" strokeWidth={4} /><path d="M127 1H2273" stroke="#1c1c1c" strokeWidth={2} />
      <path d="M127 214H2273" stroke="#1a1a1a" strokeWidth={2} /><path d="M127 217.4H2273" stroke="#3b3b3b" strokeWidth={3} />
      <path d="M128.2 2V218" stroke="#fff" strokeOpacity={0.14} strokeWidth={2} />
    </g>
  )
}

const VENT = (x: number, y: number) => <Slot key={`${x} ${y}`} x={x} y={y} w={33} />

function OneU({ type, dev, change, on }: ControlProps & { type: 'ri8d' | 'ro8d'; on: LampOn }) {
  const url = useUrl()
  const input = type === 'ri8d'
  const { x: x0, dx, y } = ROW[type]
  const xs = range(8).map((i) => x0 + dx * i)
  const lamps = range(8).map((i) => 1310 + 31.5 * i)
  const id = (i: number) => `${input ? 'IN' : 'OUT'}${i + 1}`
  const right = input ? 1565 : 1584
  return (
    <g>
      <Plate />
      {[41.3, 61.5].flatMap((v) => [177, 2001.5, 2204].map((x) => VENT(x, v)))}
      {/* the connectors, their screws and numbers */}
      {input
        ? <g><rect x={138.5} y={84.5} width={77} height={29} rx={2} fill="none" stroke={url('print')} strokeWidth={2.4} /><P x={177} y={99} h={13.4} w={52} b={0.7}>INPUT</P></g>
        : <g><rect x={138} y={77} width={77.6} height={43.4} rx={3} fill="#d3d3d8" /><P x={176.6} y={90} h={12.4} w={70} b={0.4} c="#222">OUTPUT</P><P x={176.6} y={108.6} h={12.4} w={54} b={0.4} c="#222">+4dBu</P></g>}
      {xs.map((x, i) => {
        const [l, r, t, b] = [x - 54.6, x + 54.8, input ? 175.6 : 174, input ? 202 : 201]
        const tab = `M${l} ${t}H${r - 11}Q${r - 1} ${t - 0.4} ${r - 1} ${t - 9}H${r}V${b - 9}Q${r} ${b} ${r - 9} ${b}H${l}Z`
        return (
          <g key={x}>
            {input ? <Slot x={x} y={29} w={40} /> : <g><Slot x={x - 15.6} y={28} w={20.4} /><Slot x={x + 40} y={28} w={20.4} /></g>}
            <path d={tab} fill={input ? 'none' : '#d3d3d8'} stroke={input ? url('print') : 'none'} strokeWidth={2.4} strokeLinejoin="round" />
            <P x={x} y={(t + b) / 2 + 0.4} h={14.4} b={input ? 0.6 : 0.3} c={input ? undefined : '#222'}>{i + 1}</P>
          </g>
        )
      })}
      {xs.map((x) => <Use key={x} n={input ? 'female' : 'male'} x={x} y={y} />)}
      {xs.map((x) => <g key={x}><Use n="phillips" x={x - 49.6} y={y - 49.4} /><Use n="phillips" x={x + 49.6} y={y + 49.6} /></g>)}

      <path d={YAMAHA} transform="translate(1236.5 26.8) scale(.806)" fillRule="evenodd" fill="#dedee2" />
      <path d={input ? RI8D : RO8D} transform={`translate(1437.8 ${input ? 28.8 : 30})`} fillRule="evenodd" fill="#cfcfd3" />
      <P x={right} y={input ? 59.6 : 60.4} h={9.6} w={input ? 72 : 84.6} a="end" b={0.6}>{input ? 'INPUT RACK' : 'OUTPUT RACK'}</P>

      {/* lamps of the eight channels */}
      {input ? (
        <g>
          <rect x={1237.5} y={82} width={328} height={19.6} rx={2} fill="#d3d3d8" /><P x={1292} y={92} h={11} w={37} a="end" b={0.4} c="#222">+48V</P>
          <P x={1293} y={134.6} h={11.4} w={41.6} a="end" b={0.6}>PEAK</P><P x={1293} y={175.8} h={11.4} w={54} a="end" b={0.6}>SIGNAL</P>
          <L d={lamps.map((x) => `M${x} 148.4V160.6`).join('') + 'M1240 201.6H1565'} w={2} />
        </g>
      ) : <g><P x={1293} y={135} h={11.4} w={54} a="end" b={0.6}>SIGNAL</P><L d="M1240 94H1584M1240 156H1584" w={2} /></g>}
      {lamps.map((x, i) => (
        <g key={x}>
          <P x={x} y={input ? 114.8 : 114.4} h={13.4} b={0.5}>{i + 1}</P>
          {input && <g><Lamp id={`${id(i)}-48V`} x={x} y={91.8} r={6.2} c="red" on={on(id(i), '48V')} /><Lamp id={`${id(i)}-PEAK`} x={x} y={134} r={5.6} c="red" on={on(id(i), 'PEAK')} /></g>}
          <Lamp id={`${id(i)}-SIG`} x={x} y={input ? 174.4 : 134.4} r={6.4} c="green" on={on(id(i), 'SIG')} />
        </g>
      ))}

      {/* UNIT ID and the DIP switches */}
      <rect x={1618.6} y={16.6} width={73} height={77} rx={2} fill="#2b2b2b" stroke="#d8d8dc" strokeWidth={2.4} /><path d="M1618.6 30.4H1691.6V93.6H1618.6Z" fill="#dcdce0" />
      <P x={1655} y={23.6} h={8.8} w={44} b={0.5}>UNIT ID</P>
      <g transform="translate(285 -100.6)"><DialHole /><UnitDial dev={dev} change={change} /></g>
      <g transform="translate(281 -100.6)"><DipHole down /><DipSwitches dev={dev} change={change} /></g>
      <g transform="translate(530 -23)">
        <Legend x={1207} w={108} wt={108} title="SECONDARY PORT" rows={[['DAISY CHAIN', 75.4], ['REDUNDANT', 71]]} levers={[[1], [0]]} />
        {input && <Legend x={1324} w={67} wt={47.4} title="REMOTE" rows={[['NATIVE', 40.6], ['AD8HR', 40]]} levers={[[1, 1], [0, 1]]} />}
        <Legend x={input ? 1400 : 1324} w={94} wt={94} title="START UP MODE" rows={[['REFRESH', 53.4], ['RESUME', 48.6]]} levers={[[1, 1], [0, 1]]} />
      </g>
      <L d={input
        ? 'M1748.4 82.6V105.4M1760.6 82.6V88.4H1773.2V82.6M1767 88.4V99.4H1865.6V105.4M1786 82.6V88.4H1798.6V82.6M1792.4 88.4V94H1942V105.4'
        : 'M1748.4 82.6V105.4M1786 82.6V88.4H1798.6V82.6M1792.4 88.4V98H1865.6V105.4'} w={1.8} />

      {/* SYSTEM / SYNC: on and in sync, as on the Rio3224-D (TODO(verify)) */}
      <P x={1633} y={126.4} h={10.4} w={57} b={0.6}>SYSTEM</P><P x={1696} y={126.4} h={10.4} w={38.6} b={0.6}>SYNC</P>
      <L d="M1617.4 154V139H1649.4V154M1680.4 154V139H1712V154" w={2} />
      <Lamp id="SYSTEM-GREEN" x={1617.4} y={164} r={6.4} c="green" on={dev.power} /><Lamp id={input ? 'SYSTEM-RED' : 'SYSTEM-ORANGE'} x={1649.4} y={164} r={6.4} c={input ? 'red' : 'orange'} on={false} />
      <Lamp id="SYNC-GREEN" x={1680.4} y={164} r={6.4} c="green" on={dev.power} /><Lamp id="SYNC-ORANGE" x={1712} y={164} r={6.4} c="orange" on={false} />
      <path d={DANTE} transform="translate(1613 178.8) scale(.95 1.02)" fillRule="evenodd" fill="#e2e2e6" />

      {input && (
        <g className="rio-control" data-control="master48v" data-on={dev.master48v ? 'true' : 'false'} onClick={() => change({ ...dev, master48v: !dev.master48v })}>
          <P x={1896.4} y={26} h={11} w={100} b={0.6}>+48V&#160;MASTER</P><P x={1899.6} y={41.8} h={11} w={27} b={0.6}>OFF</P><P x={1936} y={41.8} h={11} w={20} b={0.6}>ON</P>
          <rect x={1890} y={46} width={56} height={36} className="rio-area" />
          <RedSlide x={1899.4} y={51} on={dev.master48v} />
        </g>
      )}
      <Lamp id="POWER" x={1954.6} y={174.4} r={6.4} c="green" on={dev.power} /><L d="M1967 175.4H2047" w={2} />
      <g transform="translate(-34.6 -120)"><PowerKey dev={dev} change={change} /></g>
      <PowerMark x={2184} y={111} r={8.2} />
    </g>
  )
}
