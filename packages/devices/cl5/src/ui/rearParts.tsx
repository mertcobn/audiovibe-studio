// The pieces of the CL5's rear panel, each drawn flat around its own origin (Yamaha's rear photo, one unit = one pixel).
import type { ReactNode } from 'react'

const CAP = 0.716 // height of Arial's capitals per font size

/** Printing: x is the centre (or start / end by `a`), y the middle of the capitals, `h` their height, `w` the printed width. */
export function P({ x, y, h, w, a, c = 'rp-print', children }: {
  x: number; y: number; h: number; w?: number; a?: 'start' | 'end'; c?: string; children: ReactNode
}) {
  return (
    <text x={x} y={y + h / 2} fontSize={Math.round((h / CAP) * 100) / 100} textAnchor={a} textLength={w}
      lengthAdjust={w ? 'spacingAndGlyphs' : undefined} className={c}>{children}</text>
  )
}

/** The mains wave, larger than the font draws it. */
export const Wave = () => <><tspan fontSize="1.75em" dy=".13em">~</tspan><tspan dy="-.228em">{' '}</tspan></>

/** A printed box whose top line is broken from g0 to g1 for its title. */
export const Box = ({ x0, y0, x1, y1, g0, g1, r = 6 }: { x0: number; y0: number; x1: number; y1: number; g0?: number; g1?: number; r?: number }) => (
  <path className="rp-line" d={
    `M${g0 ?? x0 + r} ${y0}H${x0 + r}Q${x0} ${y0} ${x0} ${y0 + r}V${y1 - r}Q${x0} ${y1} ${x0 + r} ${y1}H${x1 - r}Q${x1} ${y1} ${x1} ${y1 - r}V${y0 + r}Q${x1} ${y0} ${x1 - r} ${y0}H${g1 ?? x0 + r}`
  } />
)

/** Black Phillips screw. */
export const Screw = ({ x, y, r = 8 }: { x: number; y: number; r?: number }) => (
  <use href="#cl5r-screw" transform={`translate(${x} ${y}) scale(${r / 8})`} />
)

/** LAMP: 4-pin XLR on a bright plate, the latch below. */
export const Lamp = ({ x }: { x: number }) => <use href="#cl5r-lamp" x={x} y={1002.5} />

/** LAMP, then its rating: under it, or beside it where the type plate leaves no room. */
export const LampPrint = ({ x, y, rx = x, ry = y + 13.6 }: { x: number; y: number; rx?: number; ry?: number }) => (
  <g>
    <P x={x} y={y} h={8.6} w={32} a="start">LAMP</P>
    <P x={rx} y={ry} h={6} w={12.6} a="start">12V</P>
    <path d={`M${rx + 14.4} ${ry - 1.4}H${rx + 24.4}`} className="rp-hair" />
    <path d={`M${rx + 14.4} ${ry + 1.4}H${rx + 24.4}`} strokeDasharray="2.6 1.1" className="rp-hair" />
    <P x={rx} y={ry + 7.8} h={6} w={32} a="start">MAX 5W</P>
  </g>
)

const FAN_R = [105, 89.5, 73.5, 57.5, 41.4, 25.4]
const WIRES = ['M-87 -96L-3 -9', 'M-97 -87L-12 0', 'M87 -96L0 -9', 'M97 -87L13 -3', 'M-87 96L3 6', 'M-97 87L-10 1', 'M87 96L4 9', 'M97 87L10 0']
const PINS: [number, number][] = [
  ...[-17, -5, 7, 19].map((x): [number, number] => [x, -21]), ...[-23, -11, 1, 13, 25].map((x): [number, number] => [x, -10.2]),
  ...[-29, -17, -5, 7, 19, 31].map((x): [number, number] => [x, 0.4]), ...[-23, -11, 1, 13, 25].map((x): [number, number] => [x, 11]),
  [-18.4, 24.4], [-4.8, 21.4], [7.2, 21.4], [19.4, 21.4],
]
/** The sprung tab of the XLR and etherCON latches, lettered PUSH. */
const Push = ({ y }: { y: number }) => (
  <g transform={`translate(0 ${y})`}>
    <path d="M-7 8.4H7L8 10.6H-8Z" fill="#d5d3cf" />
    <path d="M-8 9L-13 11.6M8 9L13 11.6" stroke="#a5a39f" strokeWidth={1.3} />
    <rect x={-13.4} y={-7.8} width={26.8} height={16} rx={6.6} fill="#2a2a2a" stroke="#e0deda" strokeWidth={1.5} />
    <circle cy={-3.6} r={2.9} fill="#8b8985" /><path d="M-1.8 -3.6H1.8M0 -5.4V-1.8" stroke="#2a2a2a" strokeWidth={0.9} />
    <text y={6} fontSize={8} textLength={20} lengthAdjust="spacingAndGlyphs" textAnchor="middle" fill="#dddbd7">PUSH</text>
  </g>
)

const ramp = (id: string, stops: [number, string][], at?: { x1: number; x2: number }) => (
  <linearGradient id={`cl5r-${id}`} x1={at?.x1 ?? 0} y1={0} x2={at?.x2 ?? 0} y2={at ? 0 : 1} gradientUnits={at ? 'userSpaceOnUse' : undefined}>
    {stops.map(([o, c]) => <stop key={o} offset={o} stopColor={c} />)}
  </linearGradient>
)
const shade = (id: string, stops: [number, number][], c = '#000') => (
  <linearGradient id={`cl5r-${id}`} x1="0" y1="0" x2="0" y2="1">{stops.map(([o, k]) => <stop key={o} offset={o} stopColor={c} stopOpacity={k} />)}</linearGradient>
)

export const RearDefs = () => (
  <defs>
    {/* the lower panel and the box above it, side to side; light from both ends */}
    {ramp('face', [[0, '#535152'], [0.07, '#4c4a4b'], [0.18, '#464445'], [0.32, '#403f3f'], [0.43, '#3c3b3b'], [0.58, '#3e3d3c'], [0.69, '#444444'], [0.8, '#4b4b4b'], [0.9, '#545353'], [1, '#5d5c5c']], { x1: 119, x2: 2862 })}
    {ramp('box', [[0, '#4b4b4b'], [0.06, '#424242'], [0.18, '#3b3b3b'], [0.35, '#363636'], [0.6, '#353535'], [0.8, '#3c3c3c'], [0.93, '#464646'], [1, '#525252']], { x1: 140, x2: 2833 })}
    {shade('box-fall', [[0, 0], [0.2, 0.02], [0.65, 0.28], [0.87, 0.36], [0.95, 0.28], [0.985, 0], [1, 0]])}
    {ramp('roll', [[0, '#e4e3e2'], [0.06, '#c9c8c4'], [0.13, '#aeada9'], [0.2, '#8b8a88'], [0.27, '#6d6c6a'], [0.34, '#555454'], [0.48, '#303030'], [0.62, '#2c2c2c'], [0.77, '#343434'], [0.88, '#343434'], [0.96, '#262626'], [1, '#121212']])}
    {ramp('roll-mid', [[0, '#f3f2f1'], [0.06, '#e0dfdd'], [0.13, '#cecdcb'], [0.2, '#b6b5b2'], [0.27, '#999798'], [0.34, '#807f80'], [0.48, '#5a5a5a'], [0.62, '#4f4f4f'], [0.77, '#535353'], [0.88, '#515151'], [0.96, '#474747'], [1, '#1a1a1a']])}
    {ramp('ridge', [[0, '#3a3939'], [0.25, '#434241'], [0.42, '#848381'], [0.6, '#9d9c9a'], [0.8, '#6a6868'], [1, '#484647']])}
    {shade('low', [[0, 0], [0.45, 0.03], [0.7, 0.12], [1, 0.19]], '#fff')}
    {ramp('chrome', [[0, '#fafafa'], [0.36, '#f0f0f0'], [0.4, '#a8a8a8'], [0.52, '#bdbbbc'], [0.62, '#9c9c9c'], [0.78, '#e6e4e2'], [1, '#f4f2f0']])}
    {ramp('cheek-l', [[0, '#a3a2a2'], [0.2, '#6f6e6f'], [0.45, '#5b5b5b'], [1, '#5a5a5a']], { x1: 101, x2: 147 })}
    {ramp('cheek-r', [[0, '#686768'], [0.5, '#6c6a6b'], [0.8, '#7b797a'], [1, '#b4b3b4']], { x1: 2825, x2: 2871 })}
    {ramp('side-l', [[0, '#8c8b8b'], [0.3, '#5d5b5c'], [0.9, '#555354'], [1, '#3a3a3a']], { x1: 100, x2: 119 })}
    {ramp('side-r', [[0, '#3f3f3f'], [0.1, '#5f5d5e'], [0.7, '#686667'], [1, '#a3a2a2']], { x1: 2862, x2: 2881 })}
    {ramp('tray', [[0, '#8f9190'], [0.08, '#9d9f9e'], [0.3, '#a5a7a6'], [0.66, '#a5a7a6'], [0.7, '#868887'], [0.76, '#a8a9a9'], [0.9, '#d2d2d2'], [1, '#8a8a8a']])}
    {ramp('foot', [[0, '#1b1b1b'], [0.25, '#383838'], [0.8, '#333333'], [1, '#1f1f1f']])}
    {ramp('plate', [[0, '#a7a39e'], [0.5, '#b3afaa'], [1, '#a39f9a']])}
    {ramp('block', [[0, '#1c1c1c'], [0.6, '#1f1f1f'], [1, '#2a2a2a']])}
    {ramp('ring', [[0, '#1f1f1f'], [0.5, '#2c2c2c'], [1, '#414141']])}
    {ramp('ether', [[0, '#716f6b'], [0.35, '#a7a5a0'], [0.7, '#d8d6d1'], [1, '#a9a7a2']])}
    {ramp('well', [[0, '#121212'], [0.25, '#050505'], [0.8, '#0c0c0c'], [1, '#1c1c1c']])}
    <radialGradient id="cl5r-head" cx=".35" cy=".3" r=".8"><stop offset="0" stopColor="#6a6868" /><stop offset=".55" stopColor="#4c4a4a" /><stop offset="1" stopColor="#333232" /></radialGradient>
    <radialGradient id="cl5r-steel" cx=".4" cy=".35" r=".7"><stop offset="0" stopColor="#f6f4f1" /><stop offset=".6" stopColor="#bab7b2" /><stop offset="1" stopColor="#716f6b" /></radialGradient>
    <radialGradient id="cl5r-drop"><stop offset=".45" stopColor="#000" stopOpacity=".42" /><stop offset=".8" stopColor="#000" stopOpacity=".14" /><stop offset="1" stopColor="#000" stopOpacity="0" /></radialGradient>
    <radialGradient id="cl5r-face24"><stop offset="0" stopColor="#3c3b3b" /><stop offset=".8" stopColor="#343333" /><stop offset="1" stopColor="#2b2a2a" /></radialGradient>

    <g id="cl5r-screw">
      <circle cx={1} cy={2.2} r={11.4} fill="url(#cl5r-drop)" />
      <circle r={8} fill="url(#cl5r-head)" />
      <circle r={7.6} fill="none" stroke="#8b8987" strokeOpacity={0.7} strokeWidth={0.9} />
      <path d="M-4.4 -1.2L4.4 1.2M-1.2 4.4L1.2 -4.4" stroke="#101010" strokeWidth={2.1} />
      <path d="M1.8 .9L4 1.5M-3.4 -2.4L-1.8 -2M-.2 3.4L.2 4.8" stroke="#8d8b89" strokeWidth={0.8} />
    </g>
    <g id="cl5r-flat">
      <circle r={9.4} fill="#1a1a1a" /><path d="M-6.4 6.8A9.4 9.4 0 0 0 9.3 1" fill="none" stroke="#7d7b7a" strokeWidth={1} />
      <circle r={6.9} fill="#2e2e2e" stroke="#0c0c0c" strokeWidth={1} /><circle r={3} fill="#0a0a0a" /><path d="M-1 -2.4A3 3 0 0 1 2.4 -1" stroke="#5c5a59" strokeWidth={0.7} fill="none" />
    </g>
    <g id="cl5r-silver">
      <circle r={5.8} fill="url(#cl5r-steel)" stroke="#6a6864" strokeWidth={0.6} />
      <path d="M-3 -1L3 1M-1 3L1 -3" stroke="#3b3a38" strokeWidth={1.8} />
    </g>
    <g id="cl5r-rubber">
      <rect x={-46} y={-20} width={96} height={48} rx={10} fill="#000" opacity={0.2} /><rect x={-44} y={-23} width={90} height={47} rx={8} fill="#000" opacity={0.25} />
      <rect x={-42} y={-20.4} width={84} height={41} rx={5} fill="#3a3a3a" />
      <rect x={-41} y={-19.4} width={82} height={39} rx={4.4} fill="none" stroke="#8c8a89" strokeOpacity={0.75} strokeWidth={1.6} />
      <rect x={-38.4} y={-16.8} width={76.8} height={31.6} rx={2} fill="url(#cl5r-block)" />
      <circle r={13.2} fill="#0b0b0b" stroke="#161616" strokeWidth={1} /><path d="M-9 9.4A13 13 0 0 0 9 9.4" fill="none" stroke="#3b3a3a" strokeWidth={1} />
    </g>
    <g id="cl5r-lamp">
      <rect x={-33} y={-38} width={72} height={84} rx={5} fill="#000" opacity={0.28} />
      <rect x={-33.9} y={-40} width={67.8} height={80} rx={3} fill="url(#cl5r-plate)" stroke="#eceae6" strokeWidth={1.8} />
      <path d="M-26 0A26 26 0 1 1 10 24Q7.4 26 7.4 32H-7.4Q-7.4 26 -10 24A26 26 0 0 1 -26 0Z" fill="#0d0d0c" />
      <circle r={20.6} fill="#6c6a67" stroke="#d2d0cc" strokeWidth={1.5} />
      <path d="M13 14L18.6 16.4L14.8 18.6" fill="#6c6a67" stroke="#d2d0cc" strokeWidth={1.2} />
      <rect x={-5} y={-3} width={10} height={6} fill="none" stroke="#4f4d4b" strokeWidth={0.8} /><path d="M-3 1.6V-1.4L0 1.6V-1.4M2 -1.6V1.6L3.6 -1.6" stroke="#4f4d4b" strokeWidth={0.7} fill="none" />
      <path d="M-11 10.4H11" stroke="#524f4d" strokeWidth={0.7} />
      {[[-6, -9.8], [5.3, -7.2], [-11.5, 0.3], [10.5, 2.7]].map(([a, b]) => <circle key={a} cx={a} cy={b} r={3.7} fill="#080808" />)}
      {[[0.2, -13.4], [12.2, -5], [-11, 7], [5.6, 7.2]].map(([a, b]) => <circle key={a} cx={a} cy={b} r={1.2} fill="none" stroke="#4f4d4b" strokeWidth={0.6} />)}
      <path d="M-7.6 33H7.4" stroke="#f1efeb" strokeWidth={2.2} strokeLinecap="round" />
      <rect x={-15.6} y={37.6} width={26.6} height={13.6} rx={4} fill="#3b3a39" stroke="#8d8b88" strokeWidth={1.4} />
      <text transform="translate(-2.4 41) rotate(180)" fontSize={9.4} textAnchor="middle" textLength={21} lengthAdjust="spacingAndGlyphs" fill="#cfcdc9" stroke="#cfcdc9" strokeWidth={0.6}>PUSH</text>
      <text transform="translate(22.6 -33.4) rotate(180)" fontSize={8} textAnchor="middle" textLength={13} lengthAdjust="spacingAndGlyphs" fill="#77746f" stroke="#eceae6" strokeWidth={0.5}>HRS</text>
      <use href="#cl5r-silver" x={-25} y={-31} /><use href="#cl5r-silver" x={23.5} y={30.6} />
    </g>
    <g id="cl5r-xlrf">
      <circle cx={1} cy={2.4} r={34} fill="url(#cl5r-drop)" />
      <circle r={30} fill="url(#cl5r-ring)" stroke="#1a1a1a" strokeWidth={0.8} />
      <circle r={26.8} fill="#0a0a0a" />
      <circle r={21} fill="url(#cl5r-face24)" stroke="#555453" strokeWidth={1} />
      <path d="M-7 -20.4H7L6 -24.6H-6Z" fill="#050505" /><circle cx={-15.4} cy={-14.8} r={1.6} fill="#555453" />
      <path d="M-11 -9H11" stroke="#2a2929" strokeWidth={1.6} strokeDasharray="2 1" /><circle cy={-0.4} r={2.8} fill="none" stroke="#2b2a2a" strokeWidth={0.7} />
      {[[-11.2, 0.8], [11.2, 0.8], [0, 11.5]].map(([a, b]) => <g key={a}><circle cx={a} cy={b} r={3.5} fill="#050505" /><path d={`M${a - 3} ${b + 2.2}A3.7 3.7 0 0 0 ${a + 3} ${b + 2.2}`} fill="none" stroke="#4d4c4b" strokeWidth={0.8} /></g>)}
      <Push y={-37.6} />
    </g>
    <g id="cl5r-xlrm">
      <circle cx={1} cy={2.4} r={34} fill="url(#cl5r-drop)" />
      <circle r={30.2} fill="url(#cl5r-ring)" stroke="#151515" strokeWidth={0.8} />
      <path d="M-27 9A28.6 28.6 0 0 0 27 9" fill="none" stroke="#5a5857" strokeWidth={0.8} />
      <circle r={22} fill="#060505" /><path d="M15.4 -16.4L19.6 -13L17.6 -11.6" fill="#242322" />
      <path d="M-15 16A22 22 0 0 0 15 16" fill="none" stroke="#3a3938" strokeWidth={0.8} />
      {[[-10.7, 0], [10.8, 0.4], [0, 10.9]].map(([a, b]) => <g key={a}><circle cx={a} cy={b} r={2.9} fill="#efe6d8" /><circle cx={a + 0.2} cy={b + 0.2} r={1.1} fill="#4a3d2d" /></g>)}
    </g>
    <g id="cl5r-din">
      <circle cx={1} cy={2} r={23} fill="url(#cl5r-drop)" />
      <circle r={20} fill="#0a0a0a" /><circle r={17} fill="#242424" /><path d="M-14 12A18.6 18.6 0 0 0 14 12" fill="none" stroke="#3b3a3a" strokeWidth={0.9} />
      <rect x={-3.4} y={-17.4} width={6.8} height={6.4} fill="#020202" />
      <path d="M-13 2.4L-5 .4M13 2.4L5 .4" stroke="#050505" strokeWidth={2.4} />
      {[[-9.8, 1.6], [9.6, 1.6], [-7, 7.8], [6.6, 7.8], [0, 10.2]].map(([a, b]) => <circle key={a} cx={a} cy={b} r={2.2} fill="#030303" />)}
    </g>
    <g id="cl5r-bnc">
      <circle cx={1} cy={2.4} r={21} fill="url(#cl5r-drop)" />
      <circle r={17.6} fill="url(#cl5r-steel)" /><circle r={15.4} fill="#4b4845" stroke="#dddad5" strokeWidth={1} />
      <circle r={12.6} fill="#8d8a84" stroke="#f2efe9" strokeWidth={1.5} /><circle r={9.6} fill="#57534f" /><circle r={6.6} fill="#b8b4ad" stroke="#e9e6e0" strokeWidth={0.8} />
      <circle r={2.6} fill="#6a6660" /><path d="M-1.8 0H1.8" stroke="#2a2826" strokeWidth={1} />
      {[-13.6, 13.6].map((b) => <ellipse key={b} cy={b} rx={3} ry={1.9} fill="#fff" />)}
    </g>
    <g id="cl5r-nut"><circle cx={0.6} cy={1.4} r={9.6} fill="url(#cl5r-drop)" /><path d="M-7.6 0L-3.8 -6.6H3.8L7.6 0L3.8 6.6H-3.8Z" fill="#3e3c3a" stroke="#c9c6c1" strokeWidth={1.2} /><circle r={4.4} fill="#e9e7e3" /><circle r={2.5} fill="#1a1918" /></g>
    <g id="cl5r-ethercon">
      <circle cx={1} cy={2.6} r={36} fill="url(#cl5r-drop)" />
      <circle r={32.2} fill="url(#cl5r-ether)" /><circle r={29} fill="none" stroke="#6b6965" strokeWidth={1} /><circle r={26.2} fill="#0c0c0c" />
      <path d="M-21 -19.6L-26 -24.4L-18 -29.6L-13 -24ZM21 -19.6L26 -24.4L18 -29.6L13 -24Z" fill="#1d1c1c" /><path d="M-13 -24L-22.6 -17.4M13 -24L22.6 -17.4" stroke="#cfcdc8" strokeWidth={1} />
      <rect x={-20} y={-7.4} width={40} height={14.4} fill="#1e1d1d" />
      {[-19.2, 15.4].map((a) => <g key={a}><rect x={a} y={-5.8} width={3.8} height={11.8} fill="#e2e0db" /><path d={`M${a + 0.8} -1.4H${a + 3.4}M${a + 0.8} 1.6H${a + 3.4}`} stroke="#4f4d4a" strokeWidth={0.9} /></g>)}
      <path d="M-14.6 -8.6H14.6V6H9.4V11.6H5.4V16H-5.4V11.6H-9.4V6H-14.6Z" fill="#020202" /><path d="M-13 -8H13" stroke="#35312d" strokeWidth={1.6} strokeDasharray="2 1.2" />
      <Push y={-36} />
    </g>
    <g id="cl5r-rj45">
      <rect x={-22} y={-18.4} width={45} height={38} rx={1} fill="#000" opacity={0.4} /><rect x={-22} y={-18.6} width={44} height={36.6} rx={1} fill="#8f8c86" stroke="#d9d6d0" strokeWidth={1.2} />
      <path d="M-20.4 -14.6H20.4" stroke="#4d4b48" strokeWidth={1.4} />
      <path d="M-17 -12.4H17V8H11.4V13.6H-11.4V8H-17Z" fill="#070707" />{[-16.8, 14].map((a) => <rect key={a} x={a} y={-3.4} width={2.8} height={7} fill="#dedbd5" />)}
      <path d="M-12 -11.4H12" stroke="#4a443b" strokeWidth={1.6} strokeDasharray="1.8 1.2" /><path d="M-7 13.6V17H7V13.6" fill="#070707" />
    </g>
    <g id="cl5r-gpi">
      <path d="M-33 -15.4H33Q38.4 -15 37.4 -9L33.4 9.4Q32 14 27 14H-27Q-32 14 -33.4 9.4L-37.4 -9Q-38.4 -15 -33 -15.4Z" fill="#282727" stroke="#575554" strokeWidth={1} />
      <path d="M-28.6 -10.4H28.6Q32.6 -10 32 -6.4L29 6.6Q28 10.4 24 10.4H-24Q-28 10.4 -29 6.6L-32 -6.4Q-32.6 -10 -28.6 -10.4Z" fill="#1c1b1b" stroke="#e6e3de" strokeWidth={2} />
      {Array.from({ length: 8 }, (_, i) => <circle key={i} cx={-25.6 + i * 7.3} cy={-4} r={1.8} fill="#000" />)}{Array.from({ length: 7 }, (_, i) => <circle key={i} cx={-21.9 + i * 7.3} cy={3.4} r={1.8} fill="#000" />)}
    </g>
    <g id="cl5r-fan">
      <path d="M-70 -104H70L104 -68V70L70 104H-58L-104 64V-66Z" fill="#0b0b0b" stroke="#1e1e1e" strokeWidth={1.4} />
      {[12, 64, 115, 167, 218, 270, 321].map((a) => <path key={a} transform={`rotate(${a})`} d="M38 -10L98 -28A102 102 0 0 1 99 24L40 16Z" fill="#171717" stroke="#242424" strokeWidth={0.8} />)}
      <path d="M-28 26L-20 32L-46 104H-60L-38 62Z" fill="#54251c" /><path d="M-30 28L-42 72L-54 104" stroke="#a08c74" strokeWidth={4} fill="none" /><path d="M-22 32L-34 74L-48 104" stroke="#7d3527" strokeWidth={3} fill="none" />
      <circle r={41} fill="#b4b2b1" />
      <clipPath id="cl5r-hub"><circle r={40.4} /></clipPath>
      <g clipPath="url(#cl5r-hub)">
        <rect x={-41} y={-16.6} width={82} height={19.4} fill="#4a4949" /><path d="M-41 -14.6H41M-41 -11.6H41M-41 -8.6H41M-41 -5.6H41M-41 -2.6H41M-41 .4H41" stroke="#8d8b8a" strokeWidth={0.8} />
        <text y={-2.4} fontSize={14} fontWeight={700} textAnchor="middle" textLength={61} lengthAdjust="spacingAndGlyphs" fill="#e6e4e3" stroke="#2b2a2a" strokeWidth={0.5} paintOrder="stroke">San Ace 80</text>
        <text x={-32} y={8} fontSize={4} fill="#333">MODEL</text><text x={2} y={11} fontSize={8} textAnchor="middle" textLength={38} fill="#3a3939">9S082 L 3</text>
        <text y={17.4} fontSize={4.6} textAnchor="middle" textLength={32} fill="#444">DC 24V  0.04A</text>
        <text y={32.4} fontSize={4.2} textAnchor="middle" fill="#333">Made in The</text><text y={37} fontSize={4.2} textAnchor="middle" fill="#333">Philippines</text>
        <path d="M0 -38V-34.6M-12 -21L-9 -30L-6 -21ZM8 -30H14V-22H8Z" stroke="#333" strokeWidth={1.4} fill="none" />
      </g>
      {FAN_R.map((r) => <g key={r} fill="none"><circle r={r} stroke="#4e4c4a" strokeWidth={3.6} /><circle r={r} stroke="#e7e4df" strokeWidth={2.1} /></g>)}
      {WIRES.map((d) => <g key={d} strokeLinecap="round"><path d={d} stroke="#4e4c4a" strokeWidth={4} /><path d={d} stroke="#efece7" strokeWidth={2.2} /></g>)}
      {[[-96.4, -96], [95.8, -96], [-97, 96], [95, 96]].map(([a, b]) => (
        <g key={`${a}${b}`} transform={`translate(${a} ${b})`}>
          <circle r={15} fill="#2a2928" fillOpacity={0.6} stroke="#d4d1cc" strokeWidth={1.3} /><circle r={11} fill="url(#cl5r-steel)" stroke="#5f5d59" strokeWidth={0.7} />
          <path d="M-4.6 -1.4L4.6 1.4M-1.4 4.6L1.4 -4.6" stroke="#2f2e2c" strokeWidth={2.6} />
        </g>
      ))}
    </g>
    <g id="cl5r-dc">
      <rect x={-62.6} y={-68.6} width={127} height={130.6} fill="#101010" stroke="#050505" strokeWidth={1} /><path d="M-62 -66.4H64" stroke="#2c2b2b" strokeWidth={1} /><rect x={-57} y={-58} width={115} height={114} rx={9} fill="#171717" />
      {[[-46, -48], [47, -49], [-46.4, 44.4], [46, 44.4]].map(([a, b]) => <g key={`${a}${b}`} transform={`translate(${a} ${b})`}><circle r={6.8} fill="#232323" stroke="#343333" strokeWidth={0.8} /><path d="M-4 -1.4L4 1.4M-1.4 4L1.4 -4" stroke="#030303" strokeWidth={2.2} /></g>)}
      <circle r={51.6} fill="#1d1d1d" /><circle r={50.4} fill="none" stroke="#4a4948" strokeWidth={1.8} /><circle r={46} fill="#0a0a0a" stroke="#2f2e2e" strokeWidth={1.4} />
      <path d="M36 -25L42 -20M-36 -25L-42 -20M-30 33L-26 38M30 33L26 38M-7 -45H7" stroke="#050505" strokeWidth={4} />
      <circle r={39} fill="#b3b2b0" /><path d="M-38.6 2H-36V10H-38M38.6 -2H36V-10H38" fill="#0a0a0a" stroke="#0a0a0a" strokeWidth={1.6} />
      {PINS.map(([a, b]) => <g key={`${a}${b}`}><circle cx={a} cy={b} r={3.5} fill="#dcdad7" /><circle cx={a + 0.2} cy={b + 0.2} r={2.5} fill="#100f0f" /></g>)}
    </g>
    <g id="cl5r-switch">
      <rect x={-27.2} y={-38.6} width={54.4} height={77.2} rx={1} fill="#1d1d1d" stroke="#0b0b0b" strokeWidth={1.4} /><path d="M-26 -36.6H26M-26 36.4H26" stroke="#454443" strokeWidth={1.2} />
      <rect x={-24} y={-33} width={48} height={66} rx={3} fill="url(#cl5r-well)" />
      <rect x={-20} y={-18.8} width={37} height={37.6} rx={1} fill="#1a1a1a" stroke="#3b3a3a" strokeWidth={1.1} /><path d="M-19 18H16.4" stroke="#575655" strokeWidth={1} />
    </g>
    <g id="cl5r-inlet">
      <path d="M-30 -30H30L62 -10Q68 -6 68 0Q68 6 62 10L30 30H-30L-62 10Q-68 6 -68 0Q-68 -6 -62 -10Z" fill="#2e2d2d" stroke="#121212" strokeWidth={1.4} /><path d="M-62 10L-30 30H30L62 10" fill="none" stroke="#5c5a59" strokeWidth={0.9} />
      <rect x={-39.6} y={-29.4} width={79.2} height={58.4} rx={7} fill="#333232" stroke="#4f4e4d" strokeWidth={1.3} />
      <path d="M-30 -22.4H30Q33.4 -22 33.4 -18.6V9L21 23.4H-21L-33.4 9V-18.6Q-33.4 -22 -30 -22.4Z" fill="#080808" stroke="#5a5958" strokeWidth={1.2} />
      {[[-21.6, -8], [16, -8], [-1.8, 7.6]].map(([a, b]) => <g key={a}><rect x={a - 2.6} y={b - 8} width={5} height={5} fill="#4f4d4b" /><path d={`M${a} ${b - 1}H${a + 2.6}V${b + 8}H${a - 1.4}`} fill="none" stroke="#a3a09c" strokeWidth={1.4} /></g>)}
      {[-54.4, 54.4].map((a) => <g key={a} transform={`translate(${a} 0)`}><circle r={6.6} fill="#2a2929" stroke="#484746" strokeWidth={0.9} /><path d="M-3.8 -1L3.8 1M-1 3.8L1 -3.8" stroke="#080808" strokeWidth={2} /></g>)}
    </g>
  </defs>
)
