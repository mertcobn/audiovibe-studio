// The front of a Rio3224: what the D, the D2 and the D3 have in common. Their connectors, their printing and the
// distances between them are the same; colours, places and the control panel differ (RioLook, RioPlaces).
// Everything is measured on Yamaha's product photos in canvas units of 0.2 mm (480 mm = 2400). SVG only, no images,
// no filters: a front has 52 connectors.

import { memo, useContext, useState, type ReactNode } from 'react'
import { Ids, LedForce, Plug } from './rack'

const CAP = 0.716 // height of Arial's capitals per font size
/** Ids of RioDefs, apart from those of the kit's own Defs. */
export function useUrl(): (name: string) => string {
  const p = useContext(Ids)
  return (name) => `url(#${p}-rio-${name})`
}
const range = (n: number) => Array.from({ length: n }, (_, i) => i)

/** Printing: x is the centre (or start / end by `a`), y the middle of the capitals, `h` their height, `w` the printed width. */
export function P({ x, y, h, w, a, b = 0.4, c, ws = 0.22, children }: {
  x: number; y: number; h: number; w?: number; a?: 'start' | 'end'; /** Extra weight (stroke). */ b?: number; /** Colour; the print's by default. */ c?: string; /** Extra space between words, in em. */ ws?: number; children: ReactNode
}) {
  const url = useUrl()
  const fill = c ?? url('print')
  return (
    <text x={x} y={y + h / 2} fontSize={Math.round((h / CAP) * 100) / 100} textAnchor={a ?? 'middle'} textLength={w}
      lengthAdjust={w ? 'spacingAndGlyphs' : undefined} wordSpacing={`${ws}em`} fill={fill} stroke={fill} strokeWidth={b}>{children}</text>
  )
}

/** Printed line. */
export function L({ d, w = 2.6, c }: { d: string; w?: number; c?: string }) {
  const url = useUrl()
  return <path d={d} fill="none" stroke={c ?? url('print')} strokeWidth={w} strokeLinejoin="round" />
}

export interface RioLook {
  /** Face colours, upper left to lower right. */
  face: [string, string, string]
  /** Rack ears, left (top, bottom) and right. */
  ear: [string, string]
  earR: [string, string]
  /** White printing, upper left to lower right. */
  print: [string, string]
  /** Dark printing on white. */
  ink: string
  /** Engraved or printed frame of the INPUT area, and the light beside it. */
  line: string
  /** White of the outputs' tabs and of the AES/EBU band; the printing's by default. */
  tab?: string
  lineLight?: string
  /** Dark field behind +48V. */
  strip: string
  /** Field of the outputs, upper left to lower right. */
  out: [string, string]
  /** Cut-outs around the output screws. */
  halo?: string
  /** Ribs behind AES/EBU OUT: ground and rib. */
  ribs: [string, string]
  /** Connector screws: light, middle, dark. */
  screw: [string, string, string]
  /** Rings of the connectors: light, dark. */
  ring: [string, string]
  /** Female insert. */
  insert: [string, string]
  latch: 'satin' | 'mirror'
  pin: 'round' | 'hollow'
  /** Rim of the lamps. */
  rim?: string
  lamps: Record<LampColor, [string, string]>
}
export type LampColor = 'green' | 'red' | 'orange' | 'off'

const stops = (list: [number, string, number?][]) => list.map(([o, c, k]) => <stop key={o} offset={o} stopColor={c} stopOpacity={k} />)

// speckles of the paint: one tile, repeated
const GRAIN = ((): [string, string] => {
  let s = 7
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647
  const dots = () => range(620).map(() => `M${Math.round(r() * 950) / 10} ${Math.round(r() * 955) / 10}h1`).join('')
  return [dots(), dots()]
})()

/** Phillips recess. */
export const CROSS = 'M-2.2 -8.6L2.5 -8.3L2.7 -3L8.4 -2.5L8.1 2.4L3 2.7L2.2 8.4L-2.5 8.1L-2.8 2.8L-8.4 2.4L-8.1 -2.5L-3 -2.8Z'
const TORX = 'M0 -7.4Q1.6 -4.7 2.5 -4.6Q4.1 -4.4 6.5 -3.8Q5.2 -1.3 5.2 0Q5.2 1.3 6.5 3.8Q4.1 4.4 2.5 4.6Q1.6 4.7 0 7.4Q-1.6 4.7 -2.5 4.6Q-4.1 4.4 -6.5 3.8Q-5.2 1.3 -5.2 0Q-5.2 -1.3 -6.5 -3.8Q-4.1 -4.4 -2.5 -4.6Q-1.6 -4.7 0 -7.4Z'
const LATCH = 'M-13 -56Q-14.5 -58 -19 -60.5Q-25 -65 -23.4 -72Q-21.6 -78.8 -12 -79.6Q0 -80.6 12 -79.6Q21.6 -78.8 23.4 -72Q25 -65 19 -60.5Q14.5 -58 13 -56Z'

/** Shadow, paint and hardware every panel of a Rio uses (front and rear). */
export function RioDefs({ look, children }: { look: RioLook; children?: ReactNode }) {
  const p = useContext(Ids)
  const url = useUrl()
  const id = (n: string) => `${p}-rio-${n}`
  const mirror = look.latch === 'mirror'
  const stamp = mirror ? '#ffffff' : '#6b6b6a'
  return (
    <defs>
      <linearGradient id={id('face')} gradientUnits="userSpaceOnUse" x1={150} y1={0} x2={1750} y2={1500}>{stops([[0, look.face[0]], [0.5, look.face[1]], [1, look.face[2]]])}</linearGradient>
      <linearGradient id={id('ear')} x1="0" y1="0" x2="0" y2="1">{stops([[0, look.ear[0]], [1, look.ear[1]]])}</linearGradient>
      <linearGradient id={id('earR')} x1="0" y1="0" x2="0" y2="1">{stops([[0, look.earR[0]], [1, look.earR[1]]])}</linearGradient>
      <linearGradient id={id('print')} gradientUnits="userSpaceOnUse" x1={150} y1={0} x2={1750} y2={1500}>{stops([[0, look.print[0]], [1, look.print[1]]])}</linearGradient>
      <linearGradient id={id('out')} gradientUnits="userSpaceOnUse" x1={1180} y1={300} x2={2000} y2={1200}>{stops([[0, look.out[0]], [1, look.out[1]]])}</linearGradient>
      <radialGradient id={id('drop')}>{stops([[0, '#000', 0.55], [0.6, '#000', 0.36], [0.84, '#000', 0.11], [1, '#000', 0]])}</radialGradient>
      <linearGradient id={id('screw')} x1=".2" y1="0" x2=".75" y2="1">{stops([[0, look.screw[0]], [0.4, look.screw[1]], [1, look.screw[2]]])}</linearGradient>
      <linearGradient id={id('ring')} x1=".15" y1=".05" x2=".8" y2="1">{stops([[0, look.ring[0]], [0.45, look.ring[1]], [1, look.ring[0]]])}</linearGradient>
      <linearGradient id={id('insert')} x1=".2" y1="0" x2=".6" y2="1">{stops([[0, look.insert[0]], [1, look.insert[1]]])}</linearGradient>
      <linearGradient id={id('latch')} x1="0" y1="0" x2="1" y2=".5">{stops(mirror ? [[0, '#3b2c29'], [0.5, '#2a2220'], [1, '#3a2b27']] : [[0, '#8f8f8f'], [0.3, '#cfcfce'], [0.7, '#c2c2c1'], [1, '#858585']])}</linearGradient>
      <radialGradient id={id('well')} cx=".5" cy=".4" r=".62">{stops([[0, '#1a1a1a'], [0.8, '#121212'], [1, '#070707']])}</radialGradient>
      <radialGradient id={id('pin')} cx=".4" cy=".36" r=".66">{stops([[0, '#fff8ea'], [0.2, '#d8c0a0'], [0.55, '#8f745a'], [1, '#4d3a2b']])}</radialGradient>
      {(['green', 'red', 'orange', 'off'] as const).map((c) => (
        <radialGradient key={c} id={id(`lamp-${c}`)} cx=".45" cy=".42" r=".6">{stops([[0, look.lamps[c][0]], [0.62, look.lamps[c][0]], [1, look.lamps[c][1]]])}</radialGradient>
      ))}
      <linearGradient id={id('rim')}><stop stopColor={look.rim ?? '#0f0f10'} /></linearGradient>
      <pattern id={id('grain')} width={96} height={96} patternUnits="userSpaceOnUse">
        <path d={GRAIN[0]} stroke="#fff" strokeOpacity={0.035} strokeWidth={1} /><path d={GRAIN[1]} stroke="#000" strokeOpacity={0.09} strokeWidth={1} />
      </pattern>
      <pattern id={id('ribs')} width={20} height={6.5} y={333.4} patternUnits="userSpaceOnUse">
        <rect width={20} height={6.5} fill={look.ribs[0]} /><rect width={20} height={2.9} fill={look.ribs[1]} />
      </pattern>

      {/* black Phillips screw of the connectors */}
      <g id={id('phillips')}>
        <ellipse cx={1.6} cy={3.6} rx={18} ry={17.4} fill={url('drop')} />
        <circle r={15.3} fill={url('screw')} /><circle r={14.7} fill="none" stroke={look.screw[0]} strokeOpacity={0.5} strokeWidth={0.9} />
        <path d={CROSS} transform="translate(.7 1) rotate(14)" fill={look.screw[0]} /><path d={CROSS} transform="rotate(14)" fill="#0c0c0c" />
        <path d="M-7.6 -1.6L-3 -0.4M-1.4 6.8L1.4 6.2M0.4 2.6L3 3.6M5.6 0.4L7 2.8M-0.6 -7L0.6 -4" stroke={look.screw[0]} strokeWidth={1.1} strokeLinecap="round" />
        <path d="M-11 -7A13 13 0 0 1 6 -11.4" fill="none" stroke="#fff" strokeOpacity={0.13} strokeWidth={1.6} />
      </g>
      {/* painted Torx screw of the face plate */}
      <g id={id('torx')} transform="scale(.86)">
        <ellipse cx={3} cy={5} rx={21} ry={20} fill={url('drop')} opacity={0.75} />
        <circle r={16.6} fill={look.face[1]} /><circle r={16.6} fill={url('grain')} /><circle r={16.2} fill="none" stroke="#000" strokeOpacity={0.32} strokeWidth={1} /><circle r={13.6} fill="#fff" fillOpacity={0.05} />
        <path d="M-11 -11.4A15.8 15.8 0 0 1 10 -12.2" fill="none" stroke="#fff" strokeOpacity={0.2} strokeWidth={1.4} />
        <path d={TORX} fill="#171b22" />
      </g>

      <g id={id('push')}>
        <g transform={mirror ? 'translate(0 -4.6) scale(1.02 1)' : undefined}>
        <path d={LATCH} fill="#000" fillOpacity={0.4} transform="translate(1 2)" />
        <path d={LATCH} fill={url('latch')} stroke={mirror ? '#fff' : '#6d6c67'} strokeWidth={mirror ? 2.2 : 1} />
        {!mirror && <path d="M-20.6 -71Q-19 -76.6 -11.4 -77.4Q0 -78.4 11.4 -77.4" fill="none" stroke="#fff" strokeOpacity={0.6} strokeWidth={1.4} />}
        <path d={mirror ? 'M-13 -58H13V-50H-13Z' : 'M-12.4 -56.6H12.4V-53.4H-12.4Z'} fill={mirror ? '#f6f4ee' : '#d8d8d7'} />
        <circle cy={-73} r={4.9} fill={mirror ? '#fff' : 'none'} stroke={stamp} strokeWidth={1.4} /><path d="M-2 -70.6V-74.8H0V-70.6M0 -73.8H2V-71.4" fill="none" stroke={mirror ? '#3a2b28' : stamp} strokeWidth={1.2} />
        {!mirror && <P x={0.6} y={-61.6} h={8.6} w={33} b={1.5} c="#f1f1f0">PUSH</P>}<P x={0} y={mirror ? -63.6 : -62.2} h={mirror ? 9 : 8.6} w={mirror ? 34 : 33} b={mirror ? 0.5 : 0.7} c={stamp}>PUSH</P>
        </g>
      </g>
      {/* input: Neutrik female, its latch at the top */}
      <g id={id('female')}>
        <ellipse cx={2} cy={5} rx={62} ry={60.6} fill={url('drop')} />
        <circle r={56} fill="#0d0d0d" /><circle r={55} fill={url('ring')} /><circle r={50.6} fill="#1a1a1a" /><circle r={49.4} fill="#0c0c0c" />
        <circle cx={0.6} cy={1} r={39.6} fill="#1b1b1b" /><circle r={38.8} fill={url('insert')} /><circle r={38.4} fill="none" stroke="#fff" strokeOpacity={0.13} strokeWidth={1} />
        <path d="M-7.4 -39.6H7.4V-35.6H-7.4Z" fill="#0c0c0c" /><circle cx={-28.8} cy={-27.2} r={2.7} fill={look.insert[0]} stroke="#111" strokeWidth={0.9} />
        {[[-19.4, 0], [19.4, 0], [0, 21.8]].map(([x, y]) => <g key={x}><circle cx={x} cy={y} r={7.4} fill="#fff" fillOpacity={0.09} /><circle cx={x} cy={y} r={6.4} fill="#070707" /></g>)}
        <circle r={6.5} fill="none" stroke="#000" strokeOpacity={0.35} strokeWidth={1.1} /><path d="M-2.4 3.4V-2.4H0.4V3.4M0.4 -1.2H3V2.4" fill="none" stroke="#000" strokeOpacity={0.35} strokeWidth={1.1} />
        <g fontWeight={700}>
          {[[0.7, 0.9, '#fff', 0.1], [0, 0, '#000', 0.36]].map(([dx, dy, c, o]) => (
            <g key={String(c)} transform={`translate(${dx} ${dy})`} opacity={Number(o)}>
              <P x={0} y={-15.6} h={6} w={51} b={0} c={String(c)}>NEUTRIK</P><P x={-27} y={14} h={7} b={0} c={String(c)}>2</P><P x={28} y={14} h={7} b={0} c={String(c)}>1</P><P x={-13} y={29} h={7} b={0} c={String(c)}>3</P>
            </g>
          ))}
        </g>
        {/* spring wire and latch */}
        <path d="M-25 -48.4L-11 -54.6M25 -48.4L11 -54.6" stroke={mirror ? '#f2f0ea' : '#4c4c4b'} strokeWidth={5.4} /><path d="M-24.4 -48.6L-12 -54.2M24.4 -48.6L12 -54.2" stroke={mirror ? '#fff' : '#d2d2d1'} strokeWidth={2} />
        <Use n="push" x={0} y={0} />
      </g>
      {/* output: Neutrik male */}
      <g id={id('male')}>
        <ellipse cx={2} cy={4} rx={60.6} ry={59.4} fill={url('drop')} />
        <circle r={55.8} fill="#0d0d0d" /><circle r={54.4} fill={url('ring')} /><circle r={53.9} fill="none" stroke="#fff" strokeOpacity={0.1} strokeWidth={1.1} />
        <path d="M-41.6 -36Q-38 -34 -34.6 -40.6" fill="none" stroke="#0d0d0d" strokeWidth={2.4} />
        <circle r={42} fill="#0a0a0a" /><circle r={41.2} fill={url('well')} />
        <path d="M27.6 -32Q31.6 -33 32.6 -30Q34.6 -28.6 33.4 -24.6L28 -25Z" fill="#0b0b0b" />
        <circle r={41.7} fill="none" stroke="#fff" strokeOpacity={look.pin === 'hollow' ? 0.26 : 0.12} strokeWidth={1.2} />{look.pin === 'round' && <path d="M-13 39.6A41.7 41.7 0 0 0 41 7.4" fill="none" stroke="#fff" strokeOpacity={0.24} strokeWidth={1.2} strokeLinecap="round" />}
        <circle cy={-25.4} r={6} fill="none" stroke="#000" strokeOpacity={0.6} strokeWidth={1.1} /><P x={0} y={-14} h={5.6} w={50} b={0} c="#0a0a0a">NEUTRIK</P>
        {[[-19.4, 0], [19.4, 0], [0, 19.6]].map(([x, y]) => (
          <g key={x}>
            <ellipse cx={x + 1} cy={y + 1.8} rx={6.8} ry={7} fill="#000" fillOpacity={0.6} />
            {look.pin === 'round'
              ? <g><circle cx={x} cy={y} r={6} fill={url('pin')} /><path d={`M${x - 2.4} ${y + 2}H${x + 2}`} stroke="#fff4e0" strokeOpacity={0.7} strokeWidth={1.8} strokeLinecap="round" /></g>
              : <g><circle cx={x} cy={y} r={4.7} fill="#efece0" /><circle cx={x} cy={y} r={4.4} fill="none" stroke="#8c887a" strokeWidth={0.8} /><circle cx={x} cy={y - 0.3} r={1.7} fill="#15140f" /></g>}
          </g>
        ))}
      </g>
      {children}
    </defs>
  )
}

/** Places a piece of RioDefs. */
export function Use({ n, x, y, t }: { n: string; x: number; y: number; t?: string }) {
  return <use href={`#${useContext(Ids)}-rio-${n}`} x={x} y={y} transform={t} />
}

/** A lens in the panel; `lens` its own colour while it is off (milky lenses). */
export function Lamp({ id, x, y, c, on: lit, r = 6.6, lens }: { id: string; x: number; y: number; c: Exclude<LampColor, 'off'>; on: boolean; r?: number; lens?: string }) {
  const on = useContext(LedForce) ?? lit
  const url = useUrl()
  return (
    <g className="rio-led" data-led={id} data-on={on ? 'true' : 'false'}>
      <circle cx={x} cy={y} r={r + 1.3} fill={lens ? '#0d0d0d' : url('rim')} />
      <circle cx={x} cy={y} r={r} fill={!on && lens ? lens : url(on ? `lamp-${c}` : 'lamp-off')} />
      <path d={`M${x - r * 0.6} ${y - r * 0.5}A${r * 0.78} ${r * 0.78} 0 0 1 ${x + r * 0.5} ${y - r * 0.6}`} fill="none" stroke="#fff" strokeOpacity={on ? 0.45 : 0.14} strokeWidth={r * 0.18} strokeLinecap="round" />
    </g>
  )
}

export interface RioPlaces {
  /** How many INPUT, OUTPUT and AES/EBU connectors; 32, 16 and 4 when left out (Rio3224). */
  count?: { in: number; out: number; aes: number }
  /** Centre of the first connector, and the steps to the next column and row. */
  in: { x: number; y: number; dx: number; dy: number }
  out: { x: number; y: number; dx: number; dy: number }
  aes: { x: number; y: number; dx: number }
  /** The printing sits this much higher over its connector. */
  up: number
  /** INPUT frame [x1, y1, x2, y2], top of its tab, middle of the word. */
  inputBox: [number, number, number, number]
  inputTab: [number, number, number, number]
  /** Frames of AES/EBU OUT and OUTPUT: left, top, right, bottom. */
  aesBox: [number, number, number, number]
  outBox: [number, number, number, number]
  /** The outputs' field: left, top, right of the upper part, top of the lower part, right, bottom; without a step the upper part is as wide and high as the whole. */
  field: [number, number, number, number, number, number]
  /** White tabs AES/EBU OUT and OUTPUT +4dBu: left, top, bottom (162 wide). */
  tabs: [[number, number, number], [number, number, number]]
  /** Half the length of the slots over the connectors. */
  slot: number
  /** Slots along the inputs' top or bottom, and along the outputs' bottom. */
  inSlotsY: number
  outSlotsY?: number
  torx: [number, number][]
  /** Mounting holes of the ears: rows, columns, size. */
  holes: { y: number[]; x: [number, number]; w: number; h: number }
  /** Face plate: left, right, top, bottom; ears' height. */
  plate: [number, number, number, number]
  ears: [number, number, number, number]
}

const slot = (x: number, y: number, w: number) => `M${x - w + 5} ${y - 5}H${x + w - 5}A5 5 0 0 1 ${x + w - 5} ${y + 5}H${x - w + 5}A5 5 0 0 1 ${x - w + 5} ${y - 5}Z`
/** A vent slot: x, y its middle, w half its length. */
export const Slot = ({ x, y, w }: { x: number; y: number; w: number }) => (
  <g><path d={slot(x, y, w)} fill="#0a0a0b" /><path d={`M${x - w + 5} ${y + 5.6}H${x + w - 5}`} stroke="#fff" strokeOpacity={0.1} strokeWidth={1} /></g>
)

/** The ears, cut through at their holes, and the face plate. */
function Chassis({ at, look }: { at: RioPlaces; look: RioLook }) {
  const url = useUrl()
  const [L1, R1, T, B] = at.plate
  const [t, b, el, er] = at.ears
  const { y: ys, x: xs, w, h } = at.holes
  const holes = (cx: number) => ys.map((y) => `M${cx - w / 2 + h / 2} ${y - h / 2}H${cx + w / 2 - h / 2}A${h / 2} ${h / 2} 0 0 1 ${cx + w / 2 - h / 2} ${y + h / 2}H${cx - w / 2 + h / 2}A${h / 2} ${h / 2} 0 0 1 ${cx - w / 2 + h / 2} ${y - h / 2}Z`).join('')
  const left = `M12 ${t}H${el}V${b}H12L0 ${b - 12}V${t + 12}Z`
  const right = `M${er} ${t}H2388L2400 ${t + 12}V${b - 12}L2388 ${b}H${er}Z`
  return (
    <g>
      <path d={`M${el - 4} ${t}H${L1 + 4}V${b}H${el - 4}ZM${R1 - 4} ${t}H${er + 4}V${b}H${R1 - 4}Z`} fill="#0b0b0c" />
      <path d={left + holes(xs[0])} fillRule="evenodd" fill={url('ear')} /><path d={right + holes(xs[1])} fillRule="evenodd" fill={url('earR')} />
      <path d={left + holes(xs[0])} fillRule="evenodd" fill={url('grain')} /><path d={right + holes(xs[1])} fillRule="evenodd" fill={url('grain')} />
      <path d={holes(xs[0]) + holes(xs[1])} fill="none" stroke="#000" strokeOpacity={0.5} strokeWidth={1.4} />
      <rect x={L1} y={T} width={R1 - L1} height={B - T} rx={2} fill={url('face')} /><rect x={L1} y={T} width={R1 - L1} height={B - T} rx={2} fill={url('grain')} />
      <path d={`M${L1} ${T + 1.2}H${R1}M${L1 + 1.2} ${T}V${B}`} fill="none" stroke="#fff" strokeOpacity={0.16} strokeWidth={2} /><path d={`M${L1} ${B - 1.4}H${R1}M${R1 - 1.2} ${T}V${B}`} fill="none" stroke="#000" strokeOpacity={0.35} strokeWidth={2.4} />
      {at.torx.length > 0 && <path d={`M${L1 + 3.4} ${T + 3}V${B - 3}`} stroke={look.face[2]} strokeOpacity={0.6} strokeWidth={2} />}
    </g>
  )
}

/** Printing over one input. */
function InputPrint({ n, x, y, look, slotW }: { n: number; x: number; y: number; look: RioLook; slotW: number }) {
  const url = useUrl()
  return (
    <g>
      <L d={`M${x + 53.4} ${y - 64}V${y - 148}Q${x + 53.4} ${y - 159.6} ${x + 41.6} ${y - 159.6}H${x - 51.6}Q${x - 53.4} ${y - 159.6} ${x - 53.4} ${y - 157.8}V${y - 137.6}Q${x - 53.4} ${y - 135.8} ${x - 51.6} ${y - 135.8}H${x + 41.6}Q${x + 52} ${y - 135.8} ${x + 53.2} ${y - 125}`} />
      <P x={x} y={y - 147.6} h={14.4} b={1}>{n}</P>
      <path d={`M${x - 54.6} ${y - 129}H${x - 13.4}V${y - 104}Q${x - 13.4} ${y - 93} ${x - 4} ${y - 91.6}H${x + 46.6}V${y - 90}H${x - 46}Q${x - 54.6} ${y - 90} ${x - 54.6} ${y - 99}Z`} fill={look.strip} />
      <path d={`M${x - 52.8} ${y - 127}H${x - 15.4}V${y - 104.2}H${x - 46}Q${x - 52.8} ${y - 104.2} ${x - 52.8} ${y - 111}Z`} fill={url('print')} />
      <P x={x - 34} y={y - 119.6} h={8.8} w={31} b={0.3} c={look.ink}>+48V</P><P x={x} y={y - 119.6} h={9} w={20.6} b={0.6}>SIG</P><P x={x + 32.6} y={y - 119.6} h={9} w={33} b={0.6}>PEAK</P>
      <Slot x={x} y={y - 71.6} w={slotW} />
    </g>
  )
}

/** White tab with its number and the line down the right side of an output. */
function OutTab({ x, y, look, slotW, children }: { x: number; y: number; look: RioLook; slotW: number; children: ReactNode }) {
  const url = useUrl()
  return (
    <g>
      <path d={`M${x - 53.6} ${y - 160.4}H${x + 42}Q${x + 54} ${y - 160.4} ${x + 54} ${y - 149}V${y - 63.4}H${x + 51.2}V${y - 123}Q${x + 50.4} ${y - 133.6} ${x + 40} ${y - 133.6}H${x - 53.6}Q${x - 55.8} ${y - 133.6} ${x - 55.8} ${y - 135.8}V${y - 158.2}Q${x - 55.8} ${y - 160.4} ${x - 53.6} ${y - 160.4}Z`} fill={look.tab ?? url('print')} />
      <P x={x - 0.6} y={y - 146.8} h={14.4} w={String(children).includes('/') ? 29.6 : undefined} b={0.3} c={look.ink}>{children}</P>
      <Slot x={x} y={y - 71} w={slotW} />
    </g>
  )
}

/** Everything of the front that never changes. */
export const RioFrontPlate = memo(function RioFrontPlate({ at, look, children }: { at: RioPlaces; look: RioLook; children?: ReactNode }) {
  const url = useUrl()
  const [ix1, iy1, ix2, iy2] = at.inputBox
  const [tx1, ty, tx2, wy] = at.inputTab
  const [f1, f2, f3, f4, f5, f6] = at.field
  const [a1, a2, a3, a4] = at.aesBox
  const [o1, o2, o3, o4] = at.outBox
  const n = at.count ?? FULL
  const ins = range(n.in).map((i) => ({ n: i + 1, x: at.in.x + at.in.dx * (i % 8), y: at.in.y + at.in.dy * Math.floor(i / 8) }))
  const outs = range(n.out).map((i) => ({ n: i + 1, x: at.out.x + at.out.dx * (i % 8), y: at.out.y + at.out.dy * Math.floor(i / 8) }))
  const aes = range(n.aes).map((i) => ({ n: `${2 * i + 1}/${2 * i + 2}`, x: at.aes.x + at.aes.dx * i, y: at.aes.y }))
  const males = [...aes, ...outs]
  const frame = `M${tx1} ${iy1}V${ty + 3}Q${tx1} ${ty} ${tx1 + 3} ${ty}H${tx2 - 3}Q${tx2} ${ty} ${tx2} ${ty + 3}V${iy1}M${ix1 + 9} ${iy1}H${ix2 - 9}Q${ix2} ${iy1} ${ix2} ${iy1 + 9}V${iy2 - 9}Q${ix2} ${iy2} ${ix2 - 9} ${iy2}H${ix1 + 9}Q${ix1} ${iy2} ${ix1} ${iy2 - 9}V${iy1 + 9}Q${ix1} ${iy1} ${ix1 + 9} ${iy1}Z`
  return (
    <g>
      <Chassis at={at} look={look} />
      {/* INPUT */}
      {look.lineLight && <path d={frame} transform="translate(1 1.8)" fill="none" stroke={look.lineLight} strokeWidth={1.4} />}
      <path d={frame} fill="none" stroke={look.line} strokeWidth={2.2} />
      <P x={(tx1 + tx2) / 2} y={wy} h={13} w={51.6} b={0.7}>INPUT</P>
      {ins.map((c) => <InputPrint key={c.n} {...c} y={c.y - at.up} look={look} slotW={at.slot} />)}
      {ins.slice(0, 8).map((c) => <Slot key={c.n} x={c.x} y={at.inSlotsY} w={at.slot} />)}

      {/* the outputs' field, a step at its upper right */}
      {f4 === f2
        ? <rect x={f1} y={f2} width={f5 - f1} height={f6 - f2} rx={9} fill={url('out')} />
        : <path d={`M${f1 + 9} ${f2}H${f3 - 9}Q${f3} ${f2} ${f3} ${f2 + 9}V${f4 - 26}Q${f3} ${f4} ${f3 + 26} ${f4}H${f5 - 9}Q${f5} ${f4} ${f5} ${f4 + 9}V${f6 - 9}Q${f5} ${f6} ${f5 - 9} ${f6}H${f1 + 9}Q${f1} ${f6} ${f1} ${f6 - 9}V${f2 + 9}Q${f1} ${f2} ${f1 + 9} ${f2}Z`} fill={url('out')} />}
      {n.aes > 0 && (
        <g>
          <rect x={a1 + 5} y={a2 + 5} width={a3 - a1 - 10} height={a4 - a2 - 8} fill={url('ribs')} />
          {/* white band around the AES/EBU connectors */}
          <path d={`M${a1} ${at.aes.y - 24.4}H${a3}V${at.aes.y + 27}H${a1}Z`} fill={look.tab ?? url('print')} />
        </g>
      )}
      {aes.map((c) => (
        <g key={c.n}>
          <circle cx={c.x} cy={c.y} r={60.8} fill={look.tab ?? url('print')} />
          <path d={[-1, 1].map((s) => `M${c.x + s * 63} ${c.y - 24}Q${c.x + s * 56.6} ${c.y - 24.6} ${c.x + s * 52} ${c.y - 32.4}L${c.x + s * 46} ${c.y - 23}ZM${c.x + s * 63} ${c.y + 26.6}Q${c.x + s * 56.6} ${c.y + 27.2} ${c.x + s * 52} ${c.y + 33}L${c.x + s * 46} ${c.y + 26}Z`).join('')} fill={look.tab ?? url('print')} />
        </g>
      ))}
      {n.aes > 0 && <L d={`M${a1 + 9} ${a4}Q${a1} ${a4} ${a1} ${a4 - 9}V${a2 + 9}Q${a1} ${a2} ${a1 + 9} ${a2}H${a3 - 9}Q${a3} ${a2} ${a3} ${a2 + 9}V${a4 - 9}Q${a3} ${a4} ${a3 - 9} ${a4}Z`} w={2.8} />}
      <L d={`M${o1 + 9} ${o2}H${o3 - 9}Q${o3} ${o2} ${o3} ${o2 + 9}V${o4 - 9}Q${o3} ${o4} ${o3 - 9} ${o4}H${o1 + 9}Q${o1} ${o4} ${o1} ${o4 - 9}V${o2 + 9}Q${o1} ${o2} ${o1 + 9} ${o2}Z`} w={2.8} />
      {at.tabs.map(([x, y1, y2], i) => (i || n.aes > 0) && (
        <g key={x}>
          <path d={`M${x} ${y2}V${y1 + 4}Q${x} ${y1} ${x + 4} ${y1}H${x + 158}Q${x + 162} ${y1} ${x + 162} ${y1 + 4}V${y2}Z`} fill={look.tab ?? url('print')} />
          <P x={x + 81} y={(y1 + y2) / 2 + 0.4} h={13} w={i ? 132 : 126} b={0.1} c={look.ink}>{i ? 'OUTPUT +4dBu' : 'AES/EBU OUT'}</P>
        </g>
      ))}
      {aes.map((c) => (
        <g key={c.n}><OutTab x={c.x} y={c.y - at.up} look={look} slotW={at.slot}>{c.n}</OutTab>{[-25, 25].map((d) => <P key={d} x={c.x + d} y={c.y - at.up - 119.4} h={9} w={20.6} b={0.6}>SIG</P>)}</g>
      ))}
      {outs.map((c) => <g key={c.n}><OutTab x={c.x} y={c.y - at.up} look={look} slotW={at.slot}>{c.n}</OutTab><P x={c.x} y={c.y - at.up - 119.4} h={9} w={20.6} b={0.6}>SIG</P></g>)}
      {at.outSlotsY && outs.slice(0, 8).map((c) => <Slot key={c.n} x={c.x} y={at.outSlotsY!} w={at.slot} />)}

      {/* connectors, then their screws */}
      {look.halo && males.map((c) => <path key={c.n} d={`M${c.x - 68.8} ${c.y - 48.6}a18.8 18.8 0 1 0 37.6 0a18.8 18.8 0 1 0 -37.6 0M${c.x + 30.8} ${c.y + 50.4}a18.8 18.8 0 1 0 37.6 0a18.8 18.8 0 1 0 -37.6 0`} fill={look.halo} />)}
      {ins.map((c) => <Use key={c.n} n="female" x={c.x} y={c.y} />)}
      {males.map((c) => <Use key={c.n} n="male" x={c.x} y={c.y} />)}
      {[...ins, ...males].map((c, i) => <g key={i}><Use n="phillips" x={c.x - 49.6} y={c.y - 49} /><Use n="phillips" x={c.x + 49.6} y={c.y + 50.4} /></g>)}
      {at.torx.map(([x, y]) => <Use key={`${x} ${y}`} n="torx" x={x} y={y} />)}
      {children}
    </g>
  )
})

/** Lamps of the inputs and outputs (an AES/EBU connector has two). `on` says whether one is lit: IN5-SIG, IN5-PEAK, IN5-48V, OUT3-SIG. */
export function RioLamps({ at, on }: { at: RioPlaces; on: (jack: string, lamp: 'SIG' | 'PEAK' | '48V') => boolean }) {
  const n = at.count ?? FULL
  return (
    <g>
      {range(n.in).map((i) => {
        const [id, x, y] = [`IN${i + 1}`, at.in.x + at.in.dx * (i % 8), at.in.y + at.in.dy * Math.floor(i / 8) - at.up - 104.2]
        return <g key={i}><Lamp id={`${id}-48V`} x={x - 25} y={y} c="red" on={on(id, '48V')} /><Lamp id={`${id}-SIG`} x={x} y={y} c="green" on={on(id, 'SIG')} /><Lamp id={`${id}-PEAK`} x={x + 24.8} y={y} c="red" on={on(id, 'PEAK')} /></g>
      })}
      {range(n.out + 2 * n.aes).map((i) => {
        const id = `OUT${i + 1}`
        const [x, y] = i < n.out ? [at.out.x + at.out.dx * (i % 8), at.out.y + at.out.dy * Math.floor(i / 8)] : [at.aes.x + at.aes.dx * ((i - n.out) >> 1) + (i % 2 ? 25 : -25), at.aes.y]
        return <Lamp key={i} id={`${id}-SIG`} x={x} y={y - at.up - 104} c="green" on={on(id, 'SIG')} />
      })}
    </g>
  )
}

export type RioJackKind = 'in' | 'out' | 'aes'
export interface RioJackPlace {
  /** Catalog jack ids carried by this connector (an AES/EBU XLR carries two channels). */
  ids: string[]
  kind: RioJackKind
  /** Number printed above the connector: '5', '12', '1/2'. */
  print: string
  x: number
  y: number
  /** Radius of the connector's round body. */
  r: number
}

const FULL = { in: 32, out: 16, aes: 4 }

export function rioJacks(at: RioPlaces): RioJackPlace[] {
  const r = 55.8
  const n = at.count ?? FULL
  return [
    ...range(n.in).map((i): RioJackPlace => ({ ids: [`IN${i + 1}`], kind: 'in', print: String(i + 1), x: at.in.x + at.in.dx * (i % 8), y: at.in.y + at.in.dy * Math.floor(i / 8), r })),
    ...range(n.out).map((i): RioJackPlace => ({ ids: [`OUT${i + 1}`], kind: 'out', print: String(i + 1), x: at.out.x + at.out.dx * (i % 8), y: at.out.y + at.out.dy * Math.floor(i / 8), r })),
    ...range(n.aes).map((i): RioJackPlace => ({ ids: [`OUT${17 + 2 * i}`, `OUT${18 + 2 * i}`], kind: 'aes', print: `${2 * i + 1}/${2 * i + 2}`, x: at.aes.x + at.aes.dx * i, y: at.aes.y, r })),
  ]
}

/** The jack's name as the panel prints it: 'INPUT 5', 'OUTPUT 12', 'AES/EBU 17-18'. */
export function rioJackName(jacks: RioJackPlace[], id: string): string {
  const j = jacks.find((k) => k.ids.includes(id))
  if (!j) return id
  if (j.kind === 'in') return `INPUT ${j.print}`
  if (j.kind === 'out') return `OUTPUT ${j.print}`
  return `AES/EBU ${j.ids.map((i) => i.slice(3)).join('-')}`
}

/** Plugs, selection, names on hover and clicks: over everything else. */
export function RioJacks({ places, jacks, selected, onJack }: {
  places: RioJackPlace[]; jacks: Record<string, { plugged: boolean }>; selected: string | null; onJack?: (id: string) => void
}) {
  const [hover, setHover] = useState<RioJackPlace | null>(null)
  const name = hover && rioJackName(places, hover.ids[0])
  const w = name ? 26 + name.length * 14 : 0
  return (
    <g>
      {/* drawn right to left: each plug's cable runs behind its left neighbour's plug */}
      {places.filter((j) => jacks[j.ids[0]]?.plugged).reverse().map((j) => <Plug key={j.ids[0]} x={j.x} y={j.y} r={j.r} />)}
      {places.map((j) => {
        const sel = j.ids.includes(selected ?? '')
        return (
          <g key={j.ids[0]}>
            {sel && <circle cx={j.x} cy={j.y} r={j.r + 6} className="rio-selected" />}
            <circle cx={j.x} cy={j.y} r={j.r} className="rio-hit"
              data-jack={j.ids[0]} data-jacks={j.ids.join(' ')} data-selected={sel ? 'true' : 'false'} aria-label={rioJackName(places, j.ids[0])}
              onMouseEnter={() => setHover(j)} onMouseLeave={() => setHover((h) => (h === j ? null : h))}
              onClick={() => onJack?.(j.ids[0])} />
          </g>
        )
      })}
      {hover && (
        <g className="rio-hover" pointerEvents="none">
          <rect x={hover.x - w / 2} y={hover.y - hover.r - 74} width={w} height={40} rx={6} /><text x={hover.x} y={hover.y - hover.r - 46}>{name}</text>
        </g>
      )}
    </g>
  )
}

/** Power mark: a broken circle with a bar. */
export function PowerMark({ x, y, r = 7.6 }: { x: number; y: number; r?: number }) {
  const a = Math.PI / 5
  const url = useUrl()
  return <path d={`M${x - Math.sin(a) * r} ${y - Math.cos(a) * r}A${r} ${r} 0 1 0 ${x + Math.sin(a) * r} ${y - Math.cos(a) * r}M${x} ${y - r * 1.45}V${y}`} fill="none" stroke={url('print')} strokeWidth={2.4} />
}

/** Arrow onto a key: the knob beside it is also a switch. */
export function PushMark({ x, y }: { x: number; y: number }) {
  const url = useUrl()
  return <path d={`M${x - 1.1} ${y - 9.4}H${x + 1.1}V${y - 4.6}H${x + 3.4}L${x} ${y}L${x - 3.4} ${y - 4.6}H${x - 1.1}ZM${x - 5} ${y + 1.4}H${x + 5}L${x + 6.4} ${y + 7.6}H${x - 6.4}Z`} fill={url('print')} />
}

/** Knurled knob without a mark: the encoder. */
export function KnobCap({ x, y, r }: { x: number; y: number; r: number }) {
  const p = useContext(Ids)
  return (
    <g>
      <defs>
        <linearGradient id={`${p}-rio-cap`} x1=".3" y1="0" x2=".6" y2="1"><stop offset="0" stopColor="#3a3a3a" /><stop offset="1" stopColor="#2b2b2b" /></linearGradient>
      </defs>
      <ellipse cx={x + 3} cy={y + 10} rx={r + 9} ry={r + 7} fill={`url(#${p}-rio-drop)`} />
      <circle cx={x} cy={y} r={r} fill="#121212" /><circle cx={x} cy={y} r={r - 1} fill="none" stroke="#303030" strokeWidth={2.6} strokeDasharray="1.7 1.9" />
      <circle cx={x} cy={y - 0.6} r={r - 2.6} fill={`url(#${p}-rio-cap)`} />
      <path d={`M${x - r * 0.62} ${y - r * 0.7}A${r - 3.4} ${r - 3.4} 0 0 1 ${x + r * 0.62} ${y - r * 0.7}`} fill="none" stroke="#fff" strokeOpacity={0.14} strokeWidth={1.4} />
    </g>
  )
}

/** Rocker power switch of the D2 and the D3; x, y its frame's upper left corner (101.4 × 168). */
export function Rocker({ x, y, on, gloss, onClick }: { x: number; y: number; on: boolean; gloss?: boolean; onClick: () => void }) {
  const p = useContext(Ids)
  const u = (n: string) => `url(#${p}-rio-${n})`
  // the pressed half sits lower: its dark side shows at the bottom (on) or the top (off)
  return (
    <g className="rio-control" data-control="power" data-on={on ? 'true' : 'false'} onClick={onClick} transform={`translate(${x} ${y})`}>
      <defs>
        <linearGradient id={`${p}-rio-rk1`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={gloss ? '#4a4a4a' : '#353534'} /><stop offset=".08" stopColor="#292928" /><stop offset=".82" stopColor="#2b2b2a" /><stop offset=".88" stopColor="#373736" /><stop offset="1" stopColor="#1b1b1b" /></linearGradient>
        <linearGradient id={`${p}-rio-rk2`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#262626" /><stop offset=".5" stopColor="#363636" /><stop offset="1" stopColor={gloss ? '#6a6a6a' : '#2e2e2e'} /></linearGradient>
        <linearGradient id={`${p}-rio-rk3`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#2a2a2a" /><stop offset="1" stopColor={gloss ? '#7c7c7c' : '#303030'} /></linearGradient>
      </defs>
      <ellipse cx={55} cy={92} rx={68} ry={104} fill={u('drop')} opacity={0.7} />
      <path d="M38 -2H63V2H38ZM-2 113H3V136H-2ZM98 113H103V136H98Z" fill="#111" />
      <rect width={101.4} height={168} rx={3.4} fill={u('rk1')} stroke="#0c0c0c" strokeWidth={1.2} />
      <path d="M12.6 12Q12.6 10.6 14 10.6H88.6Q90 10.6 90 12V52Q83.4 66 83 80L80.6 143H22L19.6 80Q19 66 12.6 52Z" fill="#0c0c0c" />
      <path d="M15 14H87.4V52H15Z" fill="#232323" />
      {gloss && <path d="M4 52H12.6Q19 66 19.6 80L22 121H8.4ZM90 52H97.4V121H81.4L83 80Q83.4 66 90 52Z" fill={u('rk3')} />}
      <path d="M12.6 52Q19 66 19.6 80L22 143H80.6" fill="none" stroke="#fff" strokeOpacity={0.12} strokeWidth={1.2} />
      {on
        ? <g><path d="M23.6 28.4H78.6L77.8 123H24.6Z" fill={u('rk2')} stroke="#0f0f0f" strokeWidth={1} /><path d="M24.6 123H77.8V130H24.6Z" fill="#1d1d1d" /></g>
        : <g><path d="M23.6 24H78.6V33H23.6Z" fill="#1d1d1d" /><path d="M23.6 33H78.6L77.8 138H24.6Z" fill={u('rk2')} stroke="#0f0f0f" strokeWidth={1} /></g>}
      <path d={on ? 'M25 29.6H77.4' : 'M25 34.2H77.4'} stroke="#fff" strokeOpacity={0.12} strokeWidth={1.2} />
    </g>
  )
}

/** Slide switch of the +48V: the red shows on the side the slide left. x, y its upper left corner (37.4 × 27). */
export function RedSlide({ x, y, on }: { x: number; y: number; on: boolean }) {
  const h = on ? 13 : 2.4
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect width={37.4} height={27} rx={2} fill="#0b0b0b" stroke="#000" strokeOpacity={0.6} strokeWidth={1} />
      <rect x={on ? 2.2 : 25} y={2.2} width={10.4} height={22.6} fill="#de1f1f" />
      <rect x={h} y={2.2} width={22.2} height={22.6} fill="#171717" /><rect x={on ? h + 1.4 : h + 9.6} y={3} width={11} height={21} rx={1} fill="#262625" /><path d={`M${on ? h + 2.4 : h + 10.6} 3.6h9`} stroke="#fff" strokeOpacity={0.16} strokeWidth={1.2} />
    </g>
  )
}

let wheelAcc = 0
/** Wheel to steps: a mouse notch is one step; a touchpad's many small events add up (one step per 50 px). */
export function wheelSteps(e: { deltaMode: number; deltaY: number }, step: (n: number) => void): void {
  const px = -(e.deltaMode === 1 ? e.deltaY * 33 : e.deltaMode === 2 ? e.deltaY * 800 : e.deltaY)
  wheelAcc += Math.abs(px) >= 50 ? Math.sign(px) * 50 : px
  const n = Math.trunc(wheelAcc / 50)
  if (n !== 0) {
    wheelAcc -= n * 50
    step(n)
  }
}
