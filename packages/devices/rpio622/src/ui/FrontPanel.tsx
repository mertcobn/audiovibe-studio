// The RPio622's front in the pixels of Yamaha's front photo (layout.ts): what never changes. Every card is 317.8 apart,
// every connector 182.4; the lamps, the LCD, the keys and the switches are in Front.tsx.
import { memo } from 'react'
import { cardX, CARDS, JACKS_PER_CARD, rowY } from '../layout'
import { RPIO622, YAMAHA } from './logos'
import { P } from './parts'

const range = (n: number) => Array.from({ length: n }, (_, i) => i)
/** The two halves of the panel's light: it falls from the upper left. */
const Shades = () => (
  <defs>
    <linearGradient id="rp-face" gradientUnits="userSpaceOnUse" x1={194} y1={0} x2={2956} y2={3809}><stop offset="0" stopColor="#7e899b" /><stop offset=".5" stopColor="#586173" /><stop offset="1" stopColor="#303744" /></linearGradient>
    <linearGradient id="rp-ear" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#2e3442" /><stop offset="1" stopColor="#1e222b" /></linearGradient>
    <linearGradient id="rp-ear-r" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#222631" /><stop offset="1" stopColor="#13171d" /></linearGradient>
    <linearGradient id="rp-plate" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#272c38" /><stop offset="1" stopColor="#1d212a" /></linearGradient>
    <linearGradient id="rp-foot" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#12151b" /><stop offset=".75" stopColor="#0a0d12" /><stop offset="1" stopColor="#1b1f27" /></linearGradient>
    <linearGradient id="rp-edge" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#0a0d13" stopOpacity="0" /><stop offset="1" stopColor="#0a0d13" stopOpacity=".55" /></linearGradient>
  </defs>
)

const EAR_HOLES = [278, 1066, 2347, 3134]
/** A rack ear with its four open slots (the panel behind shows through). */
const ear = (x0: number, x1: number, hx: number, right: boolean) => {
  const r = 14
  const body = right ? `M${x0} 0H${x1 - r}Q${x1} 0 ${x1} ${r}V${3410 - r}Q${x1} 3410 ${x1 - r} 3410H${x0}Z` : `M${x0 + r} 0H${x1}V3410H${x0 + r}Q${x0} 3410 ${x0} ${3410 - r}V${r}Q${x0} 0 ${x0 + r} 0Z`
  return body + EAR_HOLES.map((y) => `M${hx - 18} ${y - 26}H${hx + 18}A26 26 0 0 1 ${hx + 18} ${y + 26}H${hx - 18}A26 26 0 0 1 ${hx - 18} ${y - 26}Z`).join('')
}

const TORX: [number, number][] = [
  ...[157, 980, 1709, 2439, 3368].flatMap((y): [number, number][] => [[249, y], [3477, y]]),
  ...[250, 980, 1709, 2439, 3166].flatMap((y): [number, number][] => [[867.5, y], [2858, y]]),
  ...[909, 1864, 2817].flatMap((x): [number, number][] => [[x, 55], [x, 3368]]),
]

/** Vent slots over and under a card, its number beside them. */
const Vents = ({ x, n }: { x: number; n: number }) => (
  <g>
    {range(7).map((i) => <g key={i}><path d={`M${x + 57 + i * 31 - 6.8} 5H${x + 57 + i * 31 + 6.8}V116A6.8 6.8 0 0 1 ${x + 57 + i * 31 - 6.8} 116Z`} /><rect x={x + 50.2 + i * 31} y={3290} width={13.6} height={102.6} rx={6.8} /></g>)}
    <P x={x + 21.4} y={93.6} h={25} c="rp-print is-bold">{n}</P><P x={x + 21.4} y={3321.6} h={25} c="rp-print is-bold is-low">{n}</P>
  </g>
)

type Kind = (typeof CARDS)[number]
const LABEL: Record<Kind, [string, number]> = { input: ['INPUT', 97], output: ['OUTPUT', 132], aes: ['AES/EBU', 150] }
const Label = ({ x, y, kind }: { x: number; y: number; kind: Kind }) => {
  const [text, w] = LABEL[kind]
  const low = y > 1000 ? ' is-low' : ''
  return kind === 'output'
    ? <g><rect x={x + 48.4} y={y - 19.4} width={195} height={38.8} rx={5} className={`rp-white${low}`} /><P x={x + 146} y={y} h={24} w={w} c="rp-neg">{text}</P></g>
    : <g><rect x={x + 50.6} y={y - 18} width={192.6} height={36} rx={4} className={`rp-line${low}`} /><P x={x + 147.6} y={y} h={23.4} w={w} c={`rp-print is-bold${low}`}>{text}</P></g>
}

/** The printing beside one connector. Rows 1, 5, 9 and 13 have their line across the whole card. */
function Row({ x, y, kind, i }: { x: number; y: number; kind: Kind; i: number }) {
  const long = i % 4 === 0
  const n = i + 1
  if (kind === 'input') return (
    <g>
      <path d={`M${long ? x + 292 : x + 196} ${y}H${x + 14}Q${x + 1} ${y} ${x + 1} ${y + 13}V${y + 167}H${x + 34}`} className="rp-line" />
      <path d={`M${x + 58} ${y}Q${x + 39.4} ${y + 1} ${x + 39.4} ${y + 18}V${y + 150}`} className="rp-line" />
      <P x={x + 21} y={y + 17} h={22} w={n > 9 ? 27 : undefined} v c="rp-print is-bold">{n}</P>
      <rect x={x + 14.4} y={y + 104} width={14.4} height={38.6} rx={7.2} className="rp-hole" />
      <P x={x + 239} y={y + 32} h={14.4} w={51} v>PEAK</P><P x={x + 239} y={y + 82.4} h={14.4} w={32} v>SIG</P>
      <path d={`M${x + 226.4} ${y + 105.6}H${x + 262}V${y + 157}Q${x + 262} ${y + 167} ${x + 252} ${y + 167}H${x + 226.4}Z`} className="rp-white" />
      <P x={x + 239} y={y + 137} h={14.4} w={44} v c="rp-neg">+48V</P>
    </g>
  )
  if (kind === 'output') return (
    <g>
      <path d={`M${x + 14} ${y - 2}H${long ? x + 291 : x + 83}V${y + 2.4}H${x + 60}Q${x + 41.6} ${y + 3} ${x + 41.6} ${y + 20}V${y + 168}H${x}V${y + 12}Q${x} ${y - 2} ${x + 14} ${y - 2}Z`} className="rp-white" />
      <P x={x + 20.6} y={y + 17} h={22} w={n > 9 ? 27 : undefined} v c="rp-neg">{n}</P>
      <rect x={x + 12.4} y={y + 46.6} width={14} height={96} rx={7} className="rp-hole" />
      <P x={x + 238} y={y + 83} h={14.4} w={32.4} v>SIG</P>
    </g>
  )
  // AES/EBU: IN and OUT in turn, a connector for two channels
  const out = i % 2 === 1
  const a = i - (i % 2) + 1
  const c = out ? 'rp-neg' : 'rp-print is-bold'
  return (
    <g>
      {out
        ? <path d={`M${x + 16} ${y - 2.6}H${x + 83}A128 128 0 0 0 ${x + 41.6} ${y + 46}V${y + 168}H${x}V${y + 14}Q${x} ${y - 2.6} ${x + 16} ${y - 2.6}Z`} className="rp-white" />
        : <g><path d={`M${long ? x + 292 : x + 80} ${y}H${x + 14}Q${x + 1.6} ${y} ${x + 1.6} ${y + 14}V${y + 167}H${x + 34}`} className="rp-line" /><path d={`M${x + 81} ${y + 1.6}A128 128 0 0 0 ${x + 40} ${y + 46}V${y + 150}`} className="rp-line" /></g>}
      <P x={x + 21} y={y + 16} h={22} w={a > 9 ? 27 : undefined} v c={out ? 'rp-neg' : 'rp-print is-bold'}>{a}</P><P x={x + 45} y={y + 15} h={13.6} v c={c}>{a + 1}</P>
      <rect x={x + 12.4} y={y + 46.6} width={14} height={96} rx={7} className="rp-hole" />
      <P x={x + 238.4} y={y + 44} h={14.6} w={40} v>SRC</P>
      <P x={x + 238.4} y={y + 151} h={14.6} w={32.4} v>SIG</P><P x={x + 238.4} y={y + 122} h={14.6} w={a > 9 ? 21 : undefined} v>{a}</P>
      <path d={`M${x + 238.8} ${y + (a > 9 ? 107 : 110.6)}v-10.4`} className="rp-line is-thin" /><P x={x + 238.4} y={y + (a > 7 ? 83.4 : 85)} h={14.6} w={a > 7 ? 21 : undefined} v>{a + 1}</P>
      <rect x={x + 276.6} y={y + 59.4} width={16.4} height={46} rx={2.4} className={out ? 'rp-white' : 'rp-line is-thin'} />
      <P x={x + 285} y={y + 82.4} h={12} w={out ? 31 : 14.4} v c={out ? 'rp-neg is-mid' : 'rp-print'}>{out ? 'OUT' : 'IN'}</P>
    </g>
  )
}

const Card = ({ n }: { n: number }) => {
  const x = cardX(n)
  const kind = CARDS[n]
  return (
    <g>
      <Vents x={x} n={n + 1} />
      {/* the card's edges: a round corner at the right, dark gaps where the guide rails show */}
      <path d={`M${x + 290} 142Q${x + 304} 143 ${x + 304} 158V3264Q${x + 304} 3279 ${x + 290} 3279H${x + 8}Q${x - 6} 3279 ${x - 8} 3266`} className="rp-seam" />
      <path d={`M${x + 306.4} 206V3208`} className="rp-gap" /><path d={`M${x + 307.4} 206V314M${x + 307.4} 3098V3208`} className="rp-gap is-wide" />
      <Label x={x} y={225} kind={kind} /><Label x={x} y={3188.4} kind={kind} />
      {/* the light falls off downwards, the white print with it */}
      {range(JACKS_PER_CARD).map((i) => <g key={i} opacity={1 - i * 0.011}><Row x={x} y={rowY(i)} kind={kind} i={i} /></g>)}
      <path d={`M${x + 252} ${rowY(16)}H${x + 292}`} className="rp-line is-low" />
      {[165, 3242.6].map((y) => <use key={y} href="#rp-thumbscrew" x={x + 148} y={y} />)}
    </g>
  )
}
/** The connectors over the printing, then their screws. */
const Connectors = () => (
  <g>
    {CARDS.map((kind, n) => range(JACKS_PER_CARD).map((i) => {
      const [x, y] = [cardX(n), rowY(i)]
      const male = kind === 'output' || (kind === 'aes' && i % 2 === 1)
      return (
        <g key={`${n} ${i}`}>
          <use href={male ? '#rp-male' : '#rp-female'} x={x + 125.6} y={y + 82.8} />
          <use href="#rp-screw" x={x + 202.4} y={y + 5.6} /><use href="#rp-screw" x={x + 48.8} y={y + 159.6} />
        </g>
      )
    }))}
  </g>
)

/** A power supply's vent, name and marks. */
const Supply = ({ dy, name }: { dy: number; name: string }) => (
  <g transform={`translate(0 ${dy})`}>
    {range(5).flatMap((i) => [3050, 3221].map((x) => <rect key={`${x} ${i}`} x={x} y={494 + i * 31} width={138.6} height={14} rx={7} className="rp-hole" />))}
    <P x={3289} y={717} h={29} c="rp-print is-bold">{name}</P>
    <path d="M3157 800H3199M3422.4 792V821" className="rp-line is-thin" />
    <path d="M3422.4 936V953M3415 942A12.6 12.6 0 1 0 3429.8 942" className="rp-line is-thin" />
  </g>
)

export const FrontPanel = memo(function FrontPanel() {
  return (
    <g>
      <Shades />
      <path d="M410 3405H626L611 3500Q608 3514 592 3514H444Q428 3514 425 3500ZM3098 3405H3314L3299 3500Q3296 3514 3280 3514H3132Q3116 3514 3113 3500Z" fill="url(#rp-foot)" />
      <path d={ear(0, 195, 66, false)} fillRule="evenodd" fill="url(#rp-ear)" /><path d={ear(3526, 3724, 3658, true)} fillRule="evenodd" fill="url(#rp-ear-r)" />
      <rect x={170} y={0} width={25} height={3410} fill="url(#rp-edge)" />
      <rect x={194} y={0} width={3333} height={3411} rx={4} fill="url(#rp-face)" />
      <rect x={196} y={2} width={3329} height={3407} fill="url(#rp-grain)" />
      <path d="M198 1.4H3524" stroke="#99a4b6" strokeWidth={2} opacity={0.6} /><path d="M196 4V3408" stroke="#98a3b5" strokeWidth={2} opacity={0.4} /><path d="M3525.6 4V3408" stroke="#141820" strokeWidth={2.4} opacity={0.7} />
      <path d="M206 3410H3516" stroke="#1a1f29" strokeWidth={3} />
      <path d={YAMAHA} transform="translate(260 40)" fillRule="evenodd" className="rp-white" />
      <P x={2986.6} y={98.6} h={17} w={101}>I/O RACK</P><path d={RPIO622} transform="translate(3050 60)" fillRule="evenodd" className="rp-white" />
      {/* left of the first card: the rail's gap */}
      <path d="M903 206V3208" className="rp-gap" /><path d="M902.6 206V240M902.6 3098V3208" className="rp-gap is-wide" />
      {CARDS.map((_, n) => <Card key={n} n={n} />)}
      <Connectors />
      {/* mini-YGDAI slots, their blank covers on */}
      {[1261, 2239].map((y, k) => (
        <g key={y}>
          <P x={371.6} y={y + 444} h={26} w={97} c="rp-print is-mid">SLOT</P><rect x={k ? 324 : 322} y={y + 469} width={98} height={35} rx={3} className={k ? 'rp-white is-low' : 'rp-white'} /><P x={371.6 + k} y={y + 486.4} h={25} c="rp-neg">{k + 1}</P>
          <rect x={484} y={y + 4} width={312} height={932} rx={7} fill="#0c1018" opacity={0.4} /><rect x={481} y={y} width={311} height={931} rx={6} fill="url(#rp-plate)" /><path d={`M485 ${y + 1.4}H788`} stroke="#3c4454" strokeWidth={1.6} />
          <use href="#rp-thumbscrew" transform={`translate(636.6 ${y + 35}) scale(.9)`} /><use href="#rp-thumbscrew" transform={`translate(636.6 ${y + 896}) scale(.9)`} />
        </g>
      ))}
      <Supply dy={0} name="A" /><Supply dy={1621} name="B" />
      {TORX.map(([x, y]) => <use key={`${x} ${y}`} href="#rp-torx" x={x} y={y} />)}
      {/* control panel and the +48V MASTER frame */}
      <rect x={289} y={315} width={494} height={263} rx={7} fill="#262b37" stroke="#171b24" strokeWidth={2} />
      <P x={555.4} y={333.6} h={17.4} w={68}>MENU</P><P x={555} y={469} h={17.4} w={76}>ENTER</P>
      <path d="M646 386.4H634.6V436M634.6 472V522H646M665 454.4H749" className="rp-line is-thin" /><path d="M707 435.6L722 448.4H692ZM707 474.4L722 460.6H692Z" className="rp-white" />
      <path d="M627 453.6H642.4V466H627Z" className="rp-white" /><path d="M630 454V449.6A4.7 4.7 0 0 1 639.4 449.6V454" className="rp-line is-thin" />
      <rect x={290.6} y={628.8} width={343} height={52} rx={5} className="rp-line" /><path d="M295 627H471V682.4H295Q289 682.4 289 676.6V633Q289 627 295 627Z" className="rp-white" />
      <P x={380.4} y={655.4} h={17} w={155} c="rp-neg">+48V MASTER</P><P x={502.4} y={655} h={17} w={41}>OFF</P><P x={604} y={655} h={17} w={32}>ON</P>
    </g>
  )
})
