// The splitter's own hardware: painted steel, flange connectors, screws, handles and slide switches.
// SVG only. No maker's name anywhere, on the connectors either.

import { CROSS, P } from '@audiovibe/device-kit/rio'
import { Ids } from '@audiovibe/device-kit/ui'
import { useContext } from 'react'
import { FLANGE } from '../layout'

const { w: FW, h: FH } = FLANGE
export const PRINT = '#e9e9e7'
const INK = '#1d1e20'

export function useUrl(): (name: string) => string {
  const p = useContext(Ids)
  return (name) => `url(#${p}-spl-${name})`
}
/** Places a piece of SplitterDefs. */
export function Use({ n, x, y }: { n: string; x: number; y: number }) {
  return <use href={`#${useContext(Ids)}-spl-${n}`} x={x} y={y} />
}

const stops = (list: [number, string, number?][]) => list.map(([o, c, k]) => <stop key={o} offset={o} stopColor={c} stopOpacity={k} />)

/** Speckles of the powder coat: one tile, repeated. */
const GRAIN = ((): [string, string] => {
  let s = 11
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647
  const dots = () => Array.from({ length: 760 }, () => `M${Math.round(r() * 1180) / 10} ${Math.round(r() * 1190) / 10}h1.3`).join('')
  return [dots(), dots()]
})()

const plate = (w: number, h: number, r: number) => `M${-w + r} ${-h}H${w - r}Q${w} ${-h} ${w} ${-h + r}V${h - r}Q${w} ${h} ${w - r} ${h}H${-w + r}Q${-w} ${h} ${-w} ${h - r}V${-h + r}Q${-w} ${-h} ${-w + r} ${-h}Z`
const LATCH = 'M-17 -50L-20.5 -64Q-21.6 -72.4 -13 -72.8H13Q21.6 -72.4 20.5 -64L17 -50Z'
// Contacts as one looks at them: 2 left and 1 right in a female, the mirror image in a male.
const SOCKETS: [number, number, string][] = [[-19.4, 0, '2'], [19.4, 0, '1'], [0, 21, '3']]
const PINS: [number, number, string][] = [[-19.4, 0, '1'], [19.4, 0, '2'], [0, 21, '3']]

export function SplitterDefs() {
  const p = useContext(Ids)
  const url = useUrl()
  const id = (n: string) => `${p}-spl-${n}`
  return (
    <defs>
      <linearGradient id={id('face')} x1="0" y1="0" x2=".25" y2="1">{stops([[0, '#35373b'], [0.45, '#2b2d30'], [1, '#232427']])}</linearGradient>
      <linearGradient id={id('case')} x1="0" y1="0" x2=".2" y2="1">{stops([[0, '#303235'], [0.5, '#292a2d'], [1, '#212224']])}</linearGradient>
      <linearGradient id={id('back')} x1="0" y1="0" x2="0" y2="1">{stops([[0, '#1c1d1f'], [1, '#151617']])}</linearGradient>
      <radialGradient id={id('drop')}>{stops([[0, '#000', 0.6], [0.62, '#000', 0.4], [0.86, '#000', 0.12], [1, '#000', 0]])}</radialGradient>
      <linearGradient id={id('flange')} x1=".1" y1="0" x2=".7" y2="1">{stops([[0, '#3a3b3d'], [0.3, '#242526'], [1, '#141415']])}</linearGradient>
      <linearGradient id={id('ring')} x1=".15" y1=".05" x2=".8" y2="1">{stops([[0, '#4b4c4e'], [0.45, '#1d1d1e'], [1, '#3a3b3c']])}</linearGradient>
      <linearGradient id={id('insert')} x1=".2" y1="0" x2=".6" y2="1">{stops([[0, '#3b3b3c'], [1, '#252526']])}</linearGradient>
      <radialGradient id={id('well')} cx=".5" cy=".38" r=".64">{stops([[0, '#1b1b1c'], [0.78, '#101011'], [1, '#050505']])}</radialGradient>
      <linearGradient id={id('latch')} x1="0" y1="0" x2="0" y2="1">{stops([[0, '#f0f0ef'], [0.4, '#c6c7c8'], [1, '#85878a']])}</linearGradient>
      <radialGradient id={id('pin')} cx=".4" cy=".34" r=".68">{stops([[0, '#fffbe9'], [0.28, '#ecd9a0'], [0.66, '#b2914c'], [1, '#5c4520']])}</radialGradient>
      <linearGradient id={id('zinc')} x1=".2" y1="0" x2=".75" y2="1">{stops([[0, '#dcdddf'], [0.5, '#96989b'], [1, '#55575a']])}</linearGradient>
      <linearGradient id={id('black')} x1=".2" y1="0" x2=".75" y2="1">{stops([[0, '#5a5b5e'], [0.45, '#2b2b2d'], [1, '#141415']])}</linearGradient>
      <linearGradient id={id('bar')} x1="0" y1="0" x2="1" y2="0">{stops([[0, '#17181a'], [0.22, '#54565a'], [0.36, '#8b8e93'], [0.5, '#47494d'], [0.82, '#1d1e20'], [1, '#101112']])}</linearGradient>
      <linearGradient id={id('shade')} x1="0" y1="0" x2="1" y2="0">{stops([[0, '#000', 0.42], [1, '#000', 0]])}</linearGradient>
      <linearGradient id={id('knob')} x1="0" y1="0" x2="0" y2="1">{stops([[0, '#f3f3f1'], [0.5, '#d2d2cf'], [1, '#9b9b98']])}</linearGradient>
      <pattern id={id('grain')} width={120} height={120} patternUnits="userSpaceOnUse">
        <path d={GRAIN[0]} stroke="#fff" strokeOpacity={0.055} strokeWidth={1.3} /><path d={GRAIN[1]} stroke="#000" strokeOpacity={0.16} strokeWidth={1.3} />
      </pattern>

      {/* countersunk screw of a flange: black, Phillips */}
      <g id={id('screw')}>
        <circle r={11.4} fill="#0b0b0c" /><circle r={10.2} fill={url('black')} />
        <path d={CROSS} transform="rotate(18) scale(.72)" fill="#060606" /><path d="M-7 -5.4A9 9 0 0 1 4.6 -7.8" fill="none" stroke="#fff" strokeOpacity={0.28} strokeWidth={1.2} strokeLinecap="round" />
      </g>
      {/* pan head screw of the case: zinc */}
      <g id={id('bolt')}>
        <ellipse cx={2} cy={4} rx={18.6} ry={18} fill={url('drop')} />
        <circle r={13.6} fill={url('zinc')} /><circle r={13.1} fill="none" stroke="#fff" strokeOpacity={0.35} strokeWidth={0.9} />
        <path d={CROSS} transform="rotate(-24) scale(.9)" fill="#2a2b2d" />
      </g>
      {/* hex socket bolt of a handle */}
      <g id={id('hex')}>
        <circle r={12.6} fill="#0c0c0d" /><circle r={11.4} fill={url('black')} />
        <path d="M-5.8 0L-2.9 -5H2.9L5.8 0L2.9 5H-2.9Z" fill="#050505" /><path d="M-7.6 -6.6A10 10 0 0 1 5 -8.7" fill="none" stroke="#fff" strokeOpacity={0.3} strokeWidth={1.2} strokeLinecap="round" />
      </g>

      {/* the flange both connectors share, 26 × 31 mm */}
      <g id={id('plate')}>
        <path d={plate(FW + 5, FH + 5, 14)} transform="translate(2.4 5)" fill="#000" fillOpacity={0.2} /><path d={plate(FW + 1.5, FH + 1.5, 11)} transform="translate(1.6 3)" fill="#000" fillOpacity={0.5} />
        <path d={plate(FW, FH, 9)} fill={url('flange')} /><path d={plate(FW, FH, 9)} fill={url('grain')} />
        <path d={plate(FW - 1, FH - 1, 8.4)} fill="none" stroke="#fff" strokeOpacity={0.15} strokeWidth={1.4} /><path d={`M${-FW + 8} ${FH - 0.8}H${FW - 8}`} stroke="#000" strokeOpacity={0.7} strokeWidth={1.6} />
        <Use n="screw" x={-50} y={-62} /><Use n="screw" x={50} y={62} />
      </g>
      {/* input: female, its latch at the top */}
      <g id={id('female')}>
        <Use n="plate" x={0} y={0} />
        <circle cx={1.4} cy={3} r={55} fill="#000" fillOpacity={0.45} /><circle r={53.4} fill={url('ring')} /><circle r={49} fill="#0a0a0b" />
        <circle r={40} fill="#171718" /><circle r={38.8} fill={url('insert')} /><circle r={38.3} fill="none" stroke="#fff" strokeOpacity={0.16} strokeWidth={1} />
        <path d="M-7 -39.6H7V-34.6H-7Z" fill="#0a0a0a" />
        {SOCKETS.map(([x, y, n]) => (
          <g key={n}>
            <circle cx={x} cy={y} r={8} fill="#fff" fillOpacity={0.09} /><circle cx={x} cy={y} r={6.8} fill="#040404" /><path d={`M${x - 4.4} ${y + 4.4}A6.2 6.2 0 0 0 ${x + 4.6} ${y + 4.2}`} fill="none" stroke="#c9a75c" strokeOpacity={0.55} strokeWidth={1.2} />
            <P x={n === '3' ? -13 : x * 1.42} y={n === '3' ? 28 : 14} h={6.6} b={0} c="#77787a">{n}</P>
          </g>
        ))}
        <path d={LATCH} fill="#000" fillOpacity={0.55} transform="translate(1 2.6)" /><path d={LATCH} fill={url('latch')} stroke="#4b4c4e" strokeWidth={0.9} />
        <path d="M-18.6 -66Q-18.4 -70.8 -12.6 -71H12.6" fill="none" stroke="#fff" strokeOpacity={0.8} strokeWidth={1.3} /><P x={0} y={-61.4} h={7.6} w={27} b={0.3} c="#434447">PUSH</P>
      </g>
      {/* output: male, three gold pins */}
      <g id={id('male')}>
        <Use n="plate" x={0} y={0} />
        <circle cx={1.4} cy={3} r={55} fill="#000" fillOpacity={0.45} /><circle r={53.4} fill={url('ring')} /><circle r={52.6} fill="none" stroke="#fff" strokeOpacity={0.14} strokeWidth={1.2} />
        <circle r={43.4} fill="#060606" /><circle r={42} fill={url('well')} /><path d="M-15 39.4A42 42 0 0 0 41 9" fill="none" stroke="#fff" strokeOpacity={0.24} strokeWidth={1.4} strokeLinecap="round" />
        <path d="M-6.4 -42H6.4V-35.4Q0 -33.6 -6.4 -35.4Z" fill="#2a2a2b" />
        {PINS.map(([x, y, n]) => (
          <g key={n}>
            <ellipse cx={x + 1.4} cy={y + 2.8} rx={7.6} ry={7.8} fill="#000" fillOpacity={0.7} /><circle cx={x} cy={y} r={6.5} fill={url('pin')} />
            <P x={n === '3' ? 0 : x * 1.42} y={n === '3' ? 34 : 13} h={5.4} b={0} c="#58595b">{n}</P>
          </g>
        ))}
      </g>
    </defs>
  )
}

/** Channel number over a connector: dark on a printed field, or light in a frame. */
export function ChannelLabel({ x, y, children, filled }: { x: number; y: number; children: string; filled: boolean }) {
  return (
    <g>
      <rect x={x - FW + 1} y={y - 11} width={2 * FW - 2} height={22} rx={2.5} fill={filled ? PRINT : 'none'} stroke={PRINT} strokeWidth={filled ? 0 : 2} />
      <P x={x} y={y} h={14} b={0.7} c={filled ? INK : PRINT}>{children}</P>
    </g>
  )
}

/** Section name on a printed tab, in the middle of a printed line. */
export function Section({ y, x1, x2, w, filled, children }: { y: number; x1: number; x2: number; w: number; filled: boolean; children: string }) {
  const m = (x1 + x2) / 2
  return (
    <g>
      <path d={`M${x1} ${y + 13}V${y}H${m - w / 2 - 10}M${m + w / 2 + 10} ${y}H${x2}V${y + 13}`} fill="none" stroke={PRINT} strokeWidth={2.4} />
      {filled && <rect x={m - w / 2} y={y - 14} width={w} height={28} rx={3} fill={PRINT} />}
      <P x={m} y={y} h={15.4} b={0.9} ws={0} c={filled ? INK : PRINT}>{children}</P>
    </g>
  )
}

/** Steel rack handle, seen from the front; x its middle, y1 … y2 its ends. */
export function Handle({ x, y1, y2 }: { x: number; y1: number; y2: number }) {
  const url = useUrl()
  return (
    <g>
      <rect x={x + 8} y={y1 - 2} width={24} height={y2 - y1 + 16} rx={12} fill={url('shade')} />
      {[y1, y2].map((y) => (
        <g key={y}><ellipse cx={x + 2} cy={y + 4} rx={22} ry={21} fill={url('drop')} /><circle cx={x} cy={y} r={16.4} fill={url('black')} /><circle cx={x} cy={y} r={15.8} fill="none" stroke="#fff" strokeOpacity={0.18} strokeWidth={1.1} /></g>
      ))}
      <rect x={x - 11} y={y1 - 9} width={22} height={y2 - y1 + 18} rx={11} fill={url('bar')} /><rect x={x - 10.4} y={y1 - 8.4} width={20.8} height={y2 - y1 + 16.8} rx={10.4} fill="none" stroke="#000" strokeOpacity={0.5} strokeWidth={1.2} />
    </g>
  )
}

/** Slide switch in a steel frame. Up: ground connected. Down: lifted, and the red shows over the knob. */
export function LiftSwitch({ x, y, on }: { x: number; y: number; on: boolean }) {
  const url = useUrl()
  const k = on ? 1.6 : -18.6
  return (
    <g transform={`translate(${x} ${y})`}>
      <path d={plate(17, 26, 3)} transform="translate(1.6 3)" fill="#000" fillOpacity={0.5} /><path d={plate(17, 26, 3)} fill={url('zinc')} /><path d={plate(16.4, 25.4, 2.6)} fill="none" stroke="#fff" strokeOpacity={0.4} strokeWidth={0.9} />
      <rect x={-10.6} y={-20.6} width={21.2} height={41.2} rx={1.6} fill="#070707" />
      {on && <rect x={-9} y={-19} width={18} height={19} fill="#cf2f2b" />}
      <rect x={-9} y={k} width={18} height={17} rx={1.4} fill={url('knob')} stroke="#1a1a1a" strokeWidth={0.8} />
      <path d={[4.4, 8.4, 12.4].map((d) => `M-6.6 ${k + d}H6.6`).join('')} stroke="#6f6f6c" strokeWidth={1.5} />
    </g>
  )
}

/** Ground post of the case, with its mark. */
export function GroundPost({ x, y }: { x: number; y: number }) {
  const url = useUrl()
  return (
    <g>
      <ellipse cx={x + 3} cy={y + 6} rx={33} ry={32} fill={url('drop')} />
      <path d={`M${x - 23} ${y}L${x - 11.5} ${y - 20}H${x + 11.5}L${x + 23} ${y}L${x + 11.5} ${y + 20}H${x - 11.5}Z`} fill={url('zinc')} stroke="#3c3d3f" strokeWidth={1} />
      <circle cx={x} cy={y} r={11} fill="#6a6c6f" /><circle cx={x} cy={y} r={9.6} fill={url('zinc')} /><path d={[3.4, 6.4].map((r) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`).join('')} fill="none" stroke="#4e5053" strokeWidth={0.9} />
      <path d={`M${x + 52} ${y - 17}V${y}M${x + 38} ${y}H${x + 66}M${x + 43} ${y + 7}H${x + 61}M${x + 48} ${y + 14}H${x + 56}`} stroke={PRINT} strokeWidth={2.6} fill="none" />
    </g>
  )
}
