// The rear of a Rio3224: parts the D, the D2 and the D3 share. Measured on Yamaha's rear photos in canvas units of
// 0.2 mm (480 mm = 2400), like the fronts (rio.tsx).

import { type ReactNode } from 'react'
import { L, Lamp, P, Use, useUrl, type RioLook } from './rio'

const range = (n: number) => Array.from({ length: n }, (_, i) => i)
const gid = (url: string) => url.slice(5, -1)

export interface RioCase {
  /** Canvas height of the box itself (its feet come below). */
  h: number
  /** The box: left, right; inner edges of its folded sides; height of the folded top. */
  box: [number, number]
  sides: [number, number]
  top: number
  /** Ears behind the box: top, bottom; the holes' rows, columns and size. */
  ears: [number, number]
  holes: { y: number[]; x: [number, number]; w: number; h: number }
  /** Colours: panel (upper left, lower right), folded edges, ears. */
  panel: [string, string]
  fold: string
  ear: string
}

/** Ears, the folded case and the panel between its edges. */
export function RearCase({ c }: { c: RioCase }) {
  const url = useUrl()
  const [L1, R1] = c.box
  const [l, r] = c.sides
  const [t, b] = c.ears
  const { w, h } = c.holes
  const holes = c.holes.x.map((cx) => c.holes.y.map((y) => `M${cx - w / 2 + h / 2} ${y - h / 2}H${cx + w / 2 - h / 2}A${h / 2} ${h / 2} 0 0 1 ${cx + w / 2 - h / 2} ${y + h / 2}H${cx - w / 2 + h / 2}A${h / 2} ${h / 2} 0 0 1 ${cx - w / 2 + h / 2} ${y - h / 2}Z`).join(''))
  return (
    <g>
      <linearGradient id={gid(url('panel'))} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={c.panel[0]} /><stop offset="1" stopColor={c.panel[1]} /></linearGradient>
      <path d={`M12 ${t}H${L1 + 6}V${b}H12L0 ${b - 12}V${t + 12}Z${holes[0]}`} fillRule="evenodd" fill={c.ear} /><path d={`M${R1 - 6} ${t}H2388L2400 ${t + 12}V${b - 12}L2388 ${b}H${R1 - 6}Z${holes[1]}`} fillRule="evenodd" fill={c.ear} />
      <path d={holes.join('')} fill="none" stroke="#000" strokeOpacity={0.5} strokeWidth={1.4} />
      <rect x={L1} y={0} width={R1 - L1} height={c.h} rx={2} fill={c.fold} />
      <rect x={l} y={c.top} width={r - l} height={c.h - c.top - 8} fill={url('panel')} />
      <rect x={L1} y={0} width={R1 - L1} height={c.h} rx={2} fill={url('grain')} />
      {/* folds: the top runs over the panel, the sides end in a cut corner */}
      <path d={`M${l} ${c.top}H${r}`} stroke="#000" strokeOpacity={0.45} strokeWidth={2.4} /><path d={`M${l} ${c.top - 1.8}H${r}`} stroke="#fff" strokeOpacity={0.1} strokeWidth={1.4} />
      <path d={`M${L1 + 6} 5L${l} ${c.top}V${c.h - 22}L${l - 12} ${c.h - 8}M${R1 - 6} 5L${r} ${c.top}V${c.h - 22}L${r + 12} ${c.h - 8}`} fill="none" stroke="#000" strokeOpacity={0.6} strokeWidth={2.6} />
      <path d={`M${l - 2} ${c.top + 2}V${c.h - 22}M${r + 2} ${c.top + 2}V${c.h - 22}`} stroke="#fff" strokeOpacity={0.09} strokeWidth={1.6} />
      <path d={`M${L1 + 12} ${c.h - 8}H${R1 - 12}`} stroke="#000" strokeOpacity={0.55} strokeWidth={3} /><path d={`M${L1 + 1} 1.4H${R1 - 1}M${L1 + 1.4} 2V${c.h - 2}`} fill="none" stroke="#fff" strokeOpacity={0.12} strokeWidth={2} />
      <path d={`M${L1 + 3} 5H${L1 + 9}V12H${L1 + 3}ZM${R1 - 9} 5H${R1 - 3}V12H${R1 - 9}Z`} fill="#000" />
    </g>
  )
}

/** Case screws. */
export const Screws = ({ at }: { at: [number, number][] }) => <g>{at.map(([x, y]) => <Use key={`${x} ${y}`} n="phillips" x={x} y={y} />)}</g>

/** Small open slot of the folded sheet. */
export const Tab = ({ x, y, w }: { x: number; y: number; w: number }) => <g><rect x={x} y={y - 6.6} width={w} height={13.2} fill="#161616" /><rect x={x + 7} y={y - 5.4} width={w - 19} height={10.8} fill="#232323" /></g>

/** Functional ground screw in its white ring. */
export function Ground({ x, y, r }: { x: number; y: number; r: number }) {
  return (
    <g>
      <circle cx={x} cy={y} r={r} fill="#101010" stroke="#f0f0f0" strokeWidth={3} />
      <g transform={`translate(${x} ${y}) scale(${(r - 6.6) / 15.3})`}><Use n="phillips" x={0} y={0} /></g>
    </g>
  )
}

export type EtherStyle = 'nickel' | 'line' | 'bright'
/** Neutrik etherCON; x, y the centre of its ring, r the ring's radius. */
function EtherCon({ x, y, r, s }: { x: number; y: number; r: number; s: EtherStyle }) {
  const url = useUrl()
  const gap = Math.PI * 0.2 // the nickel ring is open around the latch
  const arc = (q: number) => `M${x + Math.sin(gap) * q} ${y - Math.cos(gap) * q}A${q} ${q} 0 1 1 ${x - Math.sin(gap) * q} ${y - Math.cos(gap) * q}`
  const b = s === 'bright' ? 1.02 : 1
  return (
    <g>
      <circle cx={x + 1.6} cy={y + 3} r={r + 5} fill={url('drop')} /><circle cx={x} cy={y} r={r} fill="#0a0a0a" />
      {s === 'nickel' && <g><circle cx={x} cy={y} r={r - 1} fill="none" stroke="#4a4744" strokeWidth={2.4} /><path d={arc(r - 7.6)} fill="none" stroke="#f0ebe6" strokeWidth={12.6} /><path d={arc(r - 7.6)} fill="none" stroke="#6d6763" strokeWidth={8.4} /><path d={arc(r - 7.6)} fill="none" stroke="#8d8681" strokeWidth={8} strokeDasharray="1.2 1.8" /></g>}
      {s === 'line' && <g><circle cx={x} cy={y} r={r - 1.4} fill="none" stroke="#f0f0ee" strokeWidth={2} /><circle cx={x} cy={y} r={r - 4.4} fill="none" stroke="#7d7c7a" strokeWidth={2.4} /><circle cx={x} cy={y} r={r - 6.4} fill="none" stroke="#e4e3e1" strokeWidth={1.6} /></g>}
      {s === 'bright' && <g><circle cx={x} cy={y} r={r - 3.6} fill="none" stroke="#bdbdbd" strokeWidth={7.2} /><circle cx={x} cy={y} r={r - 1.4} fill="none" stroke="#f3f3f3" strokeWidth={2} /><circle cx={x} cy={y} r={r - 6.6} fill="none" stroke="#e8e8e8" strokeWidth={1.4} /><path d={`M${x - 38} ${y - 43}L${x - 32.6} ${y - 37}M${x + 38} ${y - 43}L${x + 32.6} ${y - 37}`} stroke="#222" strokeWidth={2} /></g>}
      <g transform={`translate(${x} ${y}) scale(${b})`}>
        <circle r={42.6} fill="#2f2f2f" stroke="#454545" strokeWidth={1.2} /><path d="M-8 -43H8V-38H-8Z" fill="#0c0c0c" /><circle cx={-26} cy={-33} r={2.4} fill="#444" /><circle cx={26} cy={-33} r={2.4} fill="#444" />
        <path d="M-32 -19H32V17H18V27.6H10.4V36H-10.4V27.6H-18V17H-32Z" fill="#060606" stroke="#3f3f3f" strokeWidth={0.9} />
        {s === 'line' ? <path d={range(10).map((i) => `M${-29.4 + 6.5 * i} -19V-6`).join('')} stroke="#4c4640" strokeWidth={1.8} />
          : s === 'bright' ? <path d="M-18.6 -17.6H20" stroke="#d8cdb0" strokeWidth={2} strokeDasharray="2.2 3.1" />
            : <path d={range(8).map((i) => `M${-22 + 6.2 * i} -18V6`).join('')} stroke="#171615" strokeWidth={2.4} />}
        {[-1, 1].map((k) => <path key={k} transform={`scale(${k} 1)`} d={s === 'bright' ? 'M30 -9H40V8.4H30V2H36V-2.6H30Z' : 'M33.4 -9H41V-0.8H33.4ZM33.4 1H41V9.4H33.4Z'} fill={s === 'nickel' ? '#f3e6e4' : '#e9e9e7'} />)}
      </g>
    </g>
  )
}

export interface NetPlace {
  /** Printed frame. */
  box: [number, number, number, number]
  style: EtherStyle
  /** Centres of PRIMARY and SECONDARY, the ring's radius, top and bottom of the latch over them. */
  x: [number, number]; y: number; r: number; latch: [number, number]
  /** PRIMARY, SECONDARY over the sockets: middle, height, widths. */
  names: [number, number, number, number]
  /** Screws, from the socket's centre. */
  screws: [number, number, number, number]
  /** The lamps' legend: left edge, middle of its first line, and its size against the D2's. */
  leds: [number, number, number]
  /** PRIMARY, SECONDARY of the legend sit this much further left. */
  back?: number
  lens?: [string, string]
  children: ReactNode
}

/** The network lamps under their printing; `at`: left edge, middle of the first line, size. */
export function NetLegend({ at: [lx, ly, k], back = 0, lens, r = 7 }: { at: [number, number, number]; back?: number; lens?: [string, string]; r?: number }) {
  const X = (v: number) => lx + v * k
  const Y = (v: number) => ly + v * k
  const lamp = (id: string, v: number, c: 'green' | 'orange', on: boolean) => <Lamp id={id} x={X(v)} y={Y(66.5)} r={r * k} c={c} on={on} lens={lens?.[c === 'green' ? 0 : 1]} />
  return (
    <g>
      <P x={X(32) - back} y={Y(0)} h={10.4 * k} w={64 * k} b={1.1}>PRIMARY</P><P x={X(117.6) - back} y={Y(0)} h={10.4 * k} w={87 * k} b={1.1}>SECONDARY</P>
      {[0, 53.6].map((d, i) => (
        <g key={d}>
          <L d={`M${X(29 + d)} ${Y(25)}V${Y(11.6)}H${X(55.4 + d)}V${Y(38)}`} w={2.6} />
          <P x={X(30.6 + d)} y={Y(32.8)} h={10.6 * k} w={36.6 * k} b={1.1}>LINK/</P><P x={X(28 + d)} y={Y(48)} h={10.6 * k} w={25.4 * k} b={1.1}>ACT</P><P x={X(55.4 + d)} y={Y(48)} h={10.6 * k} w={16.4 * k} b={1.1}>1G</P>
          {lamp(i ? 'SECONDARY-LINK' : 'PRIMARY-LINK', 27.6 + d, 'green', !i)}{lamp(i ? 'SECONDARY-1G' : 'PRIMARY-1G', 54.4 + d, 'orange', !i)}
        </g>
      ))}
    </g>
  )
}

/** The Dante sockets with their lamps. PRIMARY linked at 1 Gbps, SECONDARY unused (TODO(verify): no Dante model in the panel yet). */
export function NetPanel({ n }: { n: NetPlace }) {
  const [x1, y1, x2, y2] = n.box
  const [ny, nh, w1, w2] = n.names
  const [top, bottom] = n.latch
  return (
    <g>
      <rect x={x1} y={y1} width={x2 - x1} height={y2 - y1} rx={9} fill="none" stroke="#f0f0f0" strokeWidth={3} />
      {n.x.map((x, i) => (
        <g key={x}>
          <P x={x + (i ? -0.4 : -0.6)} y={ny} h={nh} w={i ? w2 : w1} b={1.2}>{i ? 'SECONDARY' : 'PRIMARY'}</P>
          <EtherCon x={x} y={n.y} r={n.r} s={n.style} />
          <g transform={`translate(${x} ${n.y + bottom}) scale(1.09 ${(bottom - top) / 24}) translate(0 ${n.style === 'nickel' ? 61 : 56})`}><Use n="push" x={0} y={0} /></g>
          <Use n="phillips" x={x + n.screws[0]} y={n.y + n.screws[1]} /><Use n="phillips" x={x + n.screws[2]} y={n.y + n.screws[3]} />
        </g>
      ))}
      {n.children}
      <NetLegend at={n.leds} back={n.back} lens={n.lens} r={n.style === 'bright' ? 5.6 : 7} />
    </g>
  )
}

/** AC inlet (IEC C14); x, y its centre. */
export function Inlet({ x, y, k = 1, tone, pin }: { x: number; y: number; k?: number; /** Plastic: face, edge. */ tone: [string, string]; pin: string }) {
  const url = useUrl()
  const [face, edge] = tone
  return (
    <g transform={`translate(${x} ${y}) scale(${k})`}>
      <ellipse rx={150} ry={74} cx={2} cy={6} fill={url('drop')} opacity={0.7} />
      <path d="M-79 -50L-118 -29.6Q-132 -20 -132 0Q-132 20 -118 29.6L-79 50H79L118 29.6Q132 20 132 0Q132 -20 118 -29.6L79 -50Z" fill={face} stroke={edge} strokeWidth={1.8} />
      <rect x={-79.6} y={-57.4} width={159.2} height={115} rx={17} fill={face} stroke={edge} strokeWidth={1.8} /><path d="M-64 -56.4H64" stroke="#fff" strokeOpacity={0.24} strokeWidth={1.6} />
      <path d="M-57 -45H57Q68.4 -45 68.4 -33.6V15.6L37 45H-37L-68.4 15.6V-33.6Q-68.4 -45 -57 -45Z" fill="#070707" stroke={edge} strokeWidth={2} />
      {[[-37, -10], [37, -10], [0, 11]].map(([px, py]) => <g key={px}><rect x={px - 6} y={py - 11} width={12} height={22} rx={1} fill="#2c211b" /><rect x={px - 4.4} y={py - 9} width={8.8} height={18} fill={pin} /><path d={`M${px} ${py - 7.6}V${py + 7.6}`} stroke="#000" strokeOpacity={0.4} strokeWidth={1.4} /></g>)}
      {[-108, 108].map((sx) => <g key={sx} transform={`translate(${sx} 0) scale(.96)`}><circle r={16.6} fill="#000" fillOpacity={0.45} /><circle r={14.6} fill={face} stroke={edge} strokeWidth={1.2} /><path d="M-2 -7.6H2V-2H7.6V2H2V7.6H-2V2H-7.6V-2H-2Z" transform="rotate(38)" fill="#060606" /></g>)}
    </g>
  )
}

/** Hole of a fan: frame, blades and struts in the dark behind the guard. */
function FanHole({ hub, frame }: { hub: string; frame: number }) {
  const url = useUrl()
  return (
    <g>
      <path d="M-196 -140L-140 -208H140L208 -140V140L140 208H-140L-208 140V-140Z" fill="#171717" stroke="#3a3a3a" strokeWidth={1.4} opacity={frame} />
      <circle r={202} fill="#020202" />
      {range(7).map((i) => <path key={i} transform={`rotate(${i * 51.43 + 12})`} d="M30 -88Q96 -120 92 -196A216 216 0 0 0 8 -199Q-14 -140 -20 -92Z" fill="#151515" stroke="#272727" strokeWidth={1.2} />)}
      {[14, 104, 194, 284].map((a) => <path key={a} transform={`rotate(${a})`} d="M-15 -90L-9 -206H12L13 -90Z" fill="#242424" />)}
      <circle r={97} fill="#111" /><circle r={94} fill={hub} /><circle r={202} fill="none" stroke={url('fanrim')} strokeWidth={10} />
    </g>
  )
}

/** Fan of the D2 and the D3 behind its wire guard; x, y the centre, k its size against the D2's. */
export function Fan({ x, y, k = 1 }: { x: number; y: number; k?: number }) {
  const wires = 'M-174 -172L-32 -32Q0 4 32 -32L174 -172M-174 172L-32 32Q0 -4 32 32L174 172'
  const rings = [220, 188, 150.4, 115.4, 82.4, 44.6]
  const wire = (c: string, w: number, d = 0) => (
    <g fill="none" stroke={c} strokeWidth={w} transform={d ? `translate(${d} ${d})` : undefined}>{rings.map((r) => <circle key={r} r={r} />)}<path d={wires} strokeLinecap="round" /></g>
  )
  return (
    <g transform={`translate(${x} ${y}) scale(${k})`}>
      <FanHole hub="#232323" frame={0.3} />
      <g opacity={0.5}>{wire('#000', 9, 3)}</g>{wire('#6f6f6e', 6.4)}{wire('#b9b9b8', 4.2, -0.4)}{wire('#fafafa', 1.8, -0.9)}
      {[[-192, -192], [193, -192], [-192, 193], [193, 193]].map(([sx, sy]) => <g key={`${sx} ${sy}`} transform={`translate(${sx} ${sy}) scale(1.42)`}><Use n="phillips" x={0} y={0} /></g>)}
    </g>
  )
}

/** Fan of the D: a San Ace 80 behind a chromed guard with double struts. */
export function ChromeFan({ x, y }: { x: number; y: number }) {
  const url = useUrl()
  const rings = [211, 179.6, 147, 114.6, 81.4]
  const strut = (len: number) => `M-12 ${-len}V24M12 ${-len}V24`
  const chrome = (w: number, c: string) => (
    <g fill="none" stroke={c} strokeWidth={w}>{rings.map((r) => <circle key={r} r={r} />)}<circle r={49} />{[45, 135, 225, 315].map((a) => <path key={a} transform={`rotate(${a})`} d={strut(262)} />)}</g>
  )
  return (
    <g transform={`translate(${x} ${y})`}>
      <radialGradient id={gid(url('chrome'))} cx=".4" cy=".32" r=".75"><stop offset="0" stopColor="#fff" /><stop offset=".45" stopColor="#cfcac6" /><stop offset=".8" stopColor="#77716d" /><stop offset="1" stopColor="#d8d4d0" /></radialGradient>
      <FanHole hub="#1b1b1b" frame={1} />
      {/* supply leads */}
      <path d="M64 50L212 104" stroke="#1c1714" strokeWidth={24} /><path d="M68 44L212 96" stroke="#c4473f" strokeWidth={8} /><path d="M62 52L212 107" stroke="#7c2a26" strokeWidth={6} /><path d="M56 60L150 92L212 112" fill="none" stroke="#c9b35c" strokeWidth={5} />
      <circle r={81} fill="#d9d9dc" /><path d="M-73.6 -34H73.6A81 81 0 0 1 81 -0.4V1H-81V-0.4A81 81 0 0 1 -73.6 -34Z" fill="#141414" />
      <path d={range(6).map((i) => `M-78 ${-30 + i * 5.4}H-62M62 ${-30 + i * 5.4}H78`).join('')} stroke="#c9c9cc" strokeWidth={1.4} />
      <path d="M-5 -75V-65" stroke="#222" strokeWidth={2.6} />
      <g fontWeight={700}><P x={-24} y={-46} h={11} c="#1d1d1d">c</P><P x={8} y={-49} h={15} w={24} c="#1d1d1d">RU</P><P x={40} y={-45} h={7} c="#1d1d1d">us</P><P x={0} y={-16} h={17} w={118} c="#e4e4e7">San Ace 80</P></g>
      <P x={-50} y={17} h={4.4} c="#333">MODEL</P><P x={14} y={14} h={9} w={92} c="#222">9S0824F4D04</P><P x={2} y={29} h={5} w={76} c="#444">DC 24V 0.07A</P><P x={0} y={52} h={5} w={46} b={0.6} c="#333">SANYO DENKI</P><P x={6} y={61} h={4} w={38} c="#444">Made in The</P><P x={6} y={68} h={4} w={38} c="#444">Philippines</P>
      <g opacity={0.5} transform="translate(3 3)">{chrome(8, '#000')}</g>{chrome(6.4, '#f3f0ee')}{chrome(2.2, '#2a2625')}
      {[[-197, -195], [193, -195], [-197, 195], [196, 195]].map(([sx, sy]) => (
        <g key={`${sx} ${sy}`} transform={`translate(${sx} ${sy})`}>
          <circle cx={2} cy={4} r={27} fill="#000" fillOpacity={0.5} /><circle r={25.4} fill="#4a4643" stroke="#c9c5c1" strokeWidth={1.6} /><circle r={21.4} fill={url('chrome')} />
          <path d="M-2.6 -10H2.6V-2.6H10V2.6H2.6V10H-2.6V2.6H-10V-2.6H-2.6Z" transform="rotate(20)" fill="#3a3532" stroke="#8d8782" strokeWidth={1} />
        </g>
      ))}
    </g>
  )
}

export type RearLine = [x: number, y: number, w: number, text: string, h?: number, b?: number]
/** Printed lines: left edge, middle of the capitals, width. The sign for alternating current is as wide as two letters. */
export const Lines = ({ rows, ws = 0.1 }: { rows: RearLine[]; /** Space between words (rio.tsx P). */ ws?: number }) => (
  <g>{rows.map(([x, y, w, t, h = 12.4, b = 1.1]) => {
    const [before, after] = t.split('～')
    return <P key={`${x} ${y}`} x={x} y={y} w={w} h={h} b={b} a="start" ws={ws}>{before}{after && <><tspan fontSize={h * 2.3} dy={h * 0.24}>~</tspan><tspan dy={-h * 0.24}>{after}</tspan></>}</P>
  })}</g>
)

/** Printed frames: left, top, right, bottom. */
export const Frames = ({ at }: { at: [number, number, number, number][] }) => <path d={at.map(([a, b, c, d]) => `M${a + 2} ${b}H${c - 2}L${c} ${b + 2}V${d - 2}L${c - 2} ${d}H${a + 2}L${a} ${d - 2}V${b + 2}Z`).join('')} fill="none" stroke="#f0f0f0" strokeWidth={3} />

/** The corner marks printed for the labels, and their dashes. */
export const Corners = ({ at, dash }: { at: [number, number][]; dash: [number, number][] }) => <path d={at.map(([x, y]) => `M${x} ${y + 10}V${y}H${x + 22}`).join('') + dash.map(([x, y]) => `M${x} ${y}H${x + 27}`).join('')} fill="none" stroke="#f0f0f0" strokeWidth={3.6} />

/** A traced mark (rioMarks.ts); `t` moves it to another unit's place. */
export const Marks = ({ of, t }: { of: string[]; t?: string }) => <g transform={t} fill="#f0f0f0" fillRule="evenodd">{of.map((d) => <path key={d.slice(0, 40)} d={d} transform="scale(.1)" />)}</g>

/** The front's look with the rear's own colours. */
export const rearLook = (look: RioLook, rear: Partial<RioLook>): RioLook => ({ ...look, print: ['#f2f2f2', '#ececec'], ...rear })
