// The icons of the plug-ins, 58 x 34 pixels (OM p.261-263, p.268-296): SPX effects with the colour of their kind, the others a piece of their panel.
// Those the manual shows are drawn after it; TODO(verify) the icons of the panels it never shows small: a piece of the panel itself.

import type { ReactNode } from 'react'
import { plugType } from '../model/plugins'
import { F, Flat, Up } from './flat'
import type { Tools } from './windowParts'

export const ICON_W = 58
export const ICON_H = 34
/** The SPX letters: broad, square, their corners round. 52 x 10.5 from the corner of the drawing. */
const SPX = 'M17 1.4H2.6A1.6 1.6 0 0 0 1 3V4.1A1.6 1.6 0 0 0 2.6 5.7H14.6A1.6 1.6 0 0 1 16.2 7.3V8.2A1.6 1.6 0 0 1 14.6 9.8H.6 M19.8 10.6V1.4H32.4A1.8 1.8 0 0 1 34.2 3.2V5A1.8 1.8 0 0 1 32.4 6.8H20 M36 .8L51.6 10.4 M51.6 .8L36 10.4'
const GEQ = 'M14 1.4H3A1.8 1.8 0 0 0 1.2 3.2V7.8A1.8 1.8 0 0 0 3 9.6H13.4V6H8 M30 1.4H17.8V9.6H30 M18 5.4H29 M35 1.4H44A1.6 1.6 0 0 1 45.6 3V8A1.6 1.6 0 0 1 44 9.6H35A1.6 1.6 0 0 1 33.4 8V3A1.6 1.6 0 0 1 35 1.4 M41 5.4H49'
const PEQ = 'M1.2 10.4V1.4H12.6A1.6 1.6 0 0 1 14.2 3V5A1.6 1.6 0 0 1 12.6 6.6H1.4 M30 1.4H17.8V9.6H30 M18 5.4H29 M35 1.4H44A1.6 1.6 0 0 1 45.6 3V8A1.6 1.6 0 0 1 44 9.6H35A1.6 1.6 0 0 1 33.4 8V3A1.6 1.6 0 0 1 35 1.4 M41 5.4H49'
const DIGIT: Record<string, string> = {
  '31': 'M0 1H9V9H0 M2 5H9 M14 1H17V10', '15': 'M1 1H4V10 M18 1H9V5H18V9H8.6', '8': 'M1 1H11V9H1Z M1 5H11',
}
const square = (d: string, x: number, y: number, w = 2.2, color = '#fff') => <path d={d} transform={`translate(${x} ${y})`} fill="none" stroke={color} strokeWidth={w} strokeLinejoin="round" />

const Dot = ({ x, y, r, fill, ring = '#3c4048', pos = -40 }: { x: number; y: number; r: number; fill: string; ring?: string; pos?: number }) => (
  <Up x={x} y={y}><circle r={r} fill={fill} stroke={ring} strokeWidth={r * 0.28} /><path d={`M0 0V${-r * 0.8}`} stroke="#fff" strokeWidth={r * 0.2} transform={`rotate(${pos})`} /></Up>
)
const Tag = ({ s = 9, fill, children }: { s?: number; fill: string; children: string }) => <F x={3} y={28} s={s} fill={fill} a="start">{children}</F>
/** A cut of a panel: its ground, knobs and name. */
function Cut({ ground, ink, tag, knobs, more }: { ground: string; ink: string; tag: string; knobs: [number, number, number, string][]; more?: ReactNode }) {
  return <>{<rect width={58} height={34} fill={ground} />}{more}{knobs.map(([x, y, r, c], i) => <Dot key={i} x={x} y={y} r={r} fill={c} pos={-60 + i * 50} />)}<Tag fill={ink} s={tag.length > 6 ? 7.4 : 9}>{tag}</Tag></>
}
const vu = (x: number, y: number, w: number, h: number) => <g><rect x={x} y={y} width={w} height={h} fill="#f0dca4" stroke="#15171b" /><path d={`M${x + 2} ${y + h * 0.55}Q${x + w / 2} ${y + h * 0.1} ${x + w - 2} ${y + h * 0.55}`} fill="none" stroke="#3b2f1c" strokeWidth={0.7} /><path d={`M${x + w / 2} ${y + h}L${x + w * 0.3} ${y + h * 0.3}`} stroke="#111" strokeWidth={0.6} /></g>
const [BLUE, DARK, SILVER] = ['#2737b0', '#23262c', '#b9bdc6']
const PANELS: Record<string, ReactNode> = {
  'REV-X': <><rect width={58} height={34} fill="url(#pm7-i-revx)" />{[13, 9.4, 5.8].map((r, i) => <Up key={r} x={28} y={17}><path d={`M${r * 0.5} ${-r * 0.87}A${r} ${r} 0 1 0 ${r * 0.5} ${r * 0.87}`} fill="none" stroke={['#3a8fe8', '#5fb4f4', '#9bd4fb'][i]} strokeWidth={1.7} /></Up>)}<F x={24} y={17.4} s={6.6} fill="#d2b43c" a="start">REV-</F><F x={45.4} y={17.4} s={11.4} fill="#d2b43c" bold={false}>X</F></>,
  VSS4HD: <><rect width={58} height={34} fill="#0f1113" />{[3, 9, 15].map((y) => <rect key={y} x={3} y={y} width={52} height={4} fill="#3b3f45" />)}<F x={29} y={28} s={9}>VSS4HD</F></>,
  NonLin2: <><rect width={58} height={34} fill="#0f1113" />{[3, 11].map((y) => <rect key={y} x={6} y={y} width={y > 5 ? 46 : 32} height={6} fill="#54585e" />)}<F x={29} y={28} s={9}>NonLin2</F></>,
  'Analog Delay': <Cut ground="#141518" ink="#fff" tag="" knobs={[[45, 17, 7.5, '#0d0e10']]} more={<><rect x={1} y={6} width={28} height={13} fill="#080304" /><F x={9} y={12.4} s={13} fill="#e02a20" a="start" font="'Courier New', monospace">10</F><F x={27} y={16} s={3.6} fill="#e02a20">ms</F><F x={45} y={5} s={4.4}>DELAY</F><rect x={10} y={24} width={16} height={5} fill="#33363c" /></>} />,
  Max100: <Cut ground="#c3d640" ink="#23300d" tag="100" knobs={[[12, 9, 5.4, DARK], [29, 9, 5.4, DARK], [46, 9, 5.4, DARK]]} />,
  'Dual Phaser': <Cut ground="#3c70c4" ink="#fff" tag="Dual" knobs={[[12, 9, 4.6, DARK], [26, 9, 4.6, DARK], [40, 9, 4.6, DARK], [47, 23, 4.6, DARK]]} />,
  'Vintage Phaser': <Cut ground="#5e4a8e" ink="#fff" tag="Vintage" knobs={[[12, 11, 5.4, '#ece6d6'], [29, 11, 5.4, '#ece6d6'], [46, 11, 5.4, '#ece6d6']]} />,
  'H3000 Live': <><rect width={58} height={34} fill="#3b3e44" /><rect x={4} y={4} width={50} height={11} fill="#a7cf3b" /><F x={29} y={9.8} s={6} fill="#25330a">H3000</F><F x={29} y={26} s={11} italic>H3000</F></>,
  RupertEQ773: <Cut ground="#3d4a4a" ink="#dfe6e4" tag="773" knobs={[[12, 9, 5.6, '#8e2733'], [29, 9, 5.6, '#2a4a8e'], [46, 9, 5.6, '#2a4a8e'], [46, 25, 5, SILVER]]} />,
  RupertEQ810: <Cut ground="#bcc2cb" ink="#4a50b4" tag="EQ" knobs={[[16, 9.6, 2.8, BLUE], [27.6, 10.4, 5.4, '#2e3036'], [16, 21, 2.8, BLUE], [27.6, 26, 5.4, '#2e3036'], [40, 20, 2.6, BLUE], [49.6, 20, 2.6, BLUE], [52, 8, 2.8, '#a62b35']]} more={<>{[[4, 4], [4, 16], [38, 29]].map(([x, y]) => <Up key={y} x={x} y={y}><circle r={1.8} fill="#e2283a" /></Up>)}</>} />,
  Portico5033: <Cut ground="#cfe0f6" ink="#2434b8" tag="EQ 5033" knobs={[[12, 10, 5.6, BLUE], [29, 10, 5.6, BLUE], [46, 10, 5.6, BLUE]]} />,
  'EQ-1A': <Cut ground="#3f6c86" ink="#fff" tag="EQ-1A" knobs={[[11, 9, 5.4, DARK], [25, 9, 5.4, DARK], [39, 9, 5.4, DARK], [48, 23, 5, DARK]]} />,
  Equalizer601: <Cut ground="#26386e" ink="#fff" tag="EQ601" knobs={[[9, 9, 4, SILVER], [22, 9, 4, SILVER], [35, 9, 4, SILVER], [48, 9, 4, SILVER]]} />,
  DynamicEQ: <Cut ground="#b4b8be" ink="#1d2026" tag="DynEQ" knobs={[[9, 9, 4, DARK], [22, 9, 4, DARK], [35, 9, 4, DARK], [48, 9, 4, DARK]]} />,
  DynamicEQ4: <Cut ground="#b4b8be" ink="#1d2026" tag="DynEQ4" knobs={[[9, 7, 3.2, DARK], [22, 7, 3.2, DARK], [35, 7, 3.2, DARK], [48, 7, 3.2, DARK], [48, 18, 3.2, DARK], [35, 18, 3.2, DARK]]} />,
  RupertComp754: <Cut ground="#3d4a4a" ink="#dfe6e4" tag="754" knobs={[[36, 9, 5, '#2a4a8e'], [49, 9, 5, '#8e2733'], [49, 25, 5, SILVER]]} more={vu(3, 3, 24, 16)} />,
  RupertComp830: <Cut ground="#bcc2cb" ink="#4a50b4" tag="COMP" knobs={[[12, 10, 5, '#2e3036'], [29, 10, 5, '#2e3036'], [46, 10, 5, '#2e3036']]} />,
  Portico5043: <><rect width={58} height={34} fill="#c6d8f6" /><F x={2} y={15} s={7.4} fill="#4a72dc" a="start">5043</F><F x={1.4} y={28.4} s={9.4} fill="#1f33c8" a="start">COMP</F><Up x={35} y={7}><circle r={2.3} fill="#a6eab0" stroke="#fff" strokeWidth={0.6} /></Up>{[0, 1, 2, 3].map((i) => <rect key={i} x={43 + i * 4} y={4} width={3.2} height={5} fill="#8ddf6c" />)}<Up x={37.6} y={23.4}><circle r={8.6} fill="none" stroke="#3b5be0" strokeWidth={1.4} strokeDasharray="1 1.5" /><circle r={6.2} fill="#0d1a86" /><path d="M0 -6V-1.6" stroke="#fff" strokeWidth={1.3} /></Up></>,
  Portico5045: <Cut ground="#cfe0f6" ink="#2434b8" tag="PSE 5045" knobs={[[33, 10, 5.6, BLUE], [48, 10, 5.6, BLUE]]} />,
  U76: <Cut ground="#1c1e22" ink="#fff" tag="U76" knobs={[[9, 9, 5.4, '#0d0e10'], [24, 9, 5.4, '#0d0e10']]} more={vu(34, 3, 21, 16)} />,
  'Opt-2A': <Cut ground="#d8d2c0" ink="#22242a" tag="Opt-2A" knobs={[[9, 11, 5.4, DARK], [49, 11, 5.4, DARK]]} more={vu(18, 3, 22, 16)} />,
  Comp276: <Cut ground="#2f4f86" ink="#fff" tag="276" knobs={[[9, 9, 5.4, DARK], [24, 9, 5.4, DARK]]} more={vu(34, 3, 21, 16)} />,
  BussComp369: <Cut ground="#3f6c86" ink="#fff" tag="369" knobs={[[34, 9, 4.6, '#d9dde4'], [48, 9, 4.6, '#b8322e'], [48, 24, 4.6, '#d9dde4']]} more={vu(3, 3, 22, 16)} />,
  MBC4: <Cut ground="#23272f" ink="#fff" tag="MBC4" knobs={[[9, 9, 4, '#c94a3a'], [22, 9, 4, '#c9a23a'], [35, 9, 4, '#4a9c50'], [48, 9, 4, '#3a74c9']]} />,
  OpenDeck: (
    <><rect width={58} height={34} fill="#17181a" /><rect y={7} width={58} height={8} fill="#eacb9c" /><rect width={58} height={7} fill="#d3241e" /><F x={48.4} y={3.8} s={6.4} font="Georgia, 'Times New Roman', serif">VCM</F>
      {[[11, 26, 0], [46, 26, 50]].map(([x, y, a]) => <Up key={x} x={x} y={y} rot={a}><circle r={14.6} fill="#ccd0cd" />{[0, 120, 240].map((b) => <rect key={b} x={-2} y={-13} width={4} height={8} rx={2} fill="#17181a" transform={`rotate(${b})`} />)}<circle r={4.2} fill="#ccd0cd" stroke="#17181a" strokeWidth={1.4} /></Up>)}</>
  ),
}
const KIND: [RegExp, string][] = [[/Reverb|Early|REV/, 'rev'], [/Delay|Echo/, 'dly'], [/Pitch/, 'pit'], [/Distortion|Amp/, 'dist']]
const spxOf = (type: string) => KIND.find(([r]) => r.test(type))?.[1] ?? 'mod'

export const AutoLogo = ({ x, y, k = 1 }: { x: number; y: number; k?: number }) => (
  <Up x={x} y={y} k={k}><path d="M-1.4 -8.2A8.4 8.4 0 0 0 -1.4 8.2ZM1.4 -8.2A8.4 8.4 0 0 1 1.4 8.2Z" fill="none" stroke="#4a9df0" strokeWidth={2.1} /><path d="M-4.4 0H4.4" stroke="#4a9df0" strokeWidth={2.1} /></Up>
)
function Drawn({ type }: { type: string }) {
  if (type === '31BandGEQ' || type === 'Flex15GEQ' || type === '8BandPEQ') {
    const peq = type === '8BandPEQ'
    return <><rect width={58} height={34} fill="#35c749" stroke="#0e0f10" strokeWidth={0.8} />{square(peq ? PEQ : GEQ, 5, 5, 2.2)}{type === 'Flex15GEQ' ? <><F x={18} y={24.4} s={11}>Flex</F>{square(DIGIT['15'], 32, 19, 2)}</> : square(DIGIT[peq ? '8' : '31'], peq ? 23 : 20, 19, 2.2)}</>
  }
  if (type === 'Automixer') {
    return <><rect width={58} height={34} fill="#22262a" /><AutoLogo x={13} y={13} k={0.95} />{[27, 38, 49].map((x) => <g key={x}><rect x={x - 1} y={0} width={3.4} height={11} fill="#62e014" /><path d={`M${x + 4} 1H${x + 7}M${x + 5.5} 1V8`} stroke="#5f86d8" strokeWidth={1.4} /><rect x={x - 2} y={14} width={9} height={6} fill="#98a0a4" /><path d={`M${x} 17H${x + 5}`} stroke="#4fc51d" strokeWidth={1.6} /></g>)}<F x={29} y={28.4} s={9.6}>Automixer</F></>
  }
  if (PANELS[type]) return PANELS[type]
  const label = plugType(type)?.short ?? type
  return <><rect width={58} height={34} fill={`url(#pm7-i-${spxOf(type)})`} />{square(SPX, 3, 4, 2.3)}<F x={29} y={26.4} s={label.length > 8 ? 8.6 : 10.4}>{label}</F></>
}
/** The icon with its corner at (x, y), at the size of the plates or smaller. */
export const PlugIcon = ({ t, type, x, y, w = ICON_W, h = ICON_H }: { t: Tools; type: string; x: number; y: number; w?: number; h?: number }) => (
  <g pointerEvents="none"><Flat t={t} x={x} y={y} w={w} h={h} size={[ICON_W, ICON_H]}><Drawn type={type} /></Flat></g>
)
export const IconDefs = () => (
  <>
    {([['revx', '#4a5254', '#222728'], ['rev', '#2f86ab', '#175a77'], ['dly', '#2f9a5a', '#17663a'], ['mod', '#c75512', '#7f3508'], ['pit', '#8a4bb4', '#582c7a'], ['dist', '#b03a34', '#6f1d1a']]).map(([id, a, b]) => (
      <linearGradient key={id} id={`pm7-i-${id}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={a} /><stop offset="1" stopColor={b} /></linearGradient>
    ))}
  </>
)
