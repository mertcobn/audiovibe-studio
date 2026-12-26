import type { ReactNode } from 'react'
import type { Category } from '../domain/catalog'

// Tek renk ailesi, token'lardan: gövde, gövdedeki bölgeler, ekran/knob/fader başı.
const BODY = 'var(--ink-soft)'
const ZONE = 'var(--muted)'
const LIT = 'var(--chip)'

/** Aralarında `step` olan `n` konum. */
const at = (n: number, from: number, step: number) => Array.from({ length: n }, (_, i) => from + i * step)

const Box = ({ x, y, w, h, r = 3, fill = ZONE }: { x: number; y: number; w: number; h: number; r?: number; fill?: string }) =>
  <rect x={x} y={y} width={w} height={h} rx={r} fill={fill} />

/** Knob ya da konnektör ızgarası. */
const Dots = ({ xs, ys, r, fill = LIT }: { xs: number[]; ys: number[]; r: number; fill?: string }) =>
  <>{ys.flatMap((y) => xs.map((x) => <circle key={`${x},${y}`} cx={x} cy={y} r={r} fill={fill} />))}</>

/** Fader sırası: yarık ve başı. */
const Faders = ({ xs, y, h, cap }: { xs: number[]; y: number; h: number; cap: number }) => (
  <>
    {xs.map((x) => (
      <g key={x}>
        <rect x={x - 1.5} y={y} width={3} height={h} fill={ZONE} />
        <rect x={x - 3.5} y={cap} width={7} height={13} rx={1.5} fill={LIT} />
      </g>
    ))}
  </>
)

/** Kulaklı raf gövdesi. */
const Rack = ({ w, h }: { w: number; h: number }) => (
  <>
    <Box x={0} y={0} w={w} h={h} r={5} fill={BODY} />
    {[10, w - 10].flatMap((x) => [h * 0.18, h * 0.82].map((y) => <Box key={`${x},${y}`} x={x - 5} y={y - 4} w={10} h={8} r={4} fill={LIT} />))}
  </>
)

/** Rio3224: solda 32 giriş, sağda AES ve 16 çıkış; üç kuşak sağ üst panelinden ayrılır. */
const rio = (panel: ReactNode) => (
  <>
    <Rack w={530} h={245} />
    <Dots xs={at(8, 58, 27)} ys={[50, 102, 154, 206]} r={9.5} />
    <path d="M266 72h112v52h112v112H266z" fill={ZONE} />
    <Dots xs={at(4, 281, 27)} ys={[102]} r={9.5} />
    <Dots xs={at(8, 281, 27)} ys={[154, 206]} r={9.5} />
    {panel}
  </>
)

/** Ri8-D ve Ro8-D: 1U, solda 8 konnektör, ortada ışıklar, sağda güç. */
const rack8 = (jacks: ReactNode, lights: ReactNode) => (
  <>
    <Rack w={530} h={52} />
    {jacks}
    {lights}
    <Box x={357} y={7} w={15} h={15} r={2} fill={LIT} />
    <Box x={377} y={12} w={24} h={7} r={1} fill={LIT} />
    <Box x={454} y={10} w={20} h={32} fill={LIT} />
  </>
)

/** Cihazların kendi yerleşimi, sitedeki ön görünümlerinden (packages/devices) ölçülerek sadeleştirildi. */
const DRAWINGS: Record<string, { box: string; art: ReactNode }> = {
  cl5: {
    box: '0 0 530 254',
    art: (
      <>
        <path d="M30 2H500Q506 2 507 8L513 70Q515 92 522 108L530 222V240Q530 252 518 252H12Q0 252 0 240V222L8 108Q15 92 17 70L23 8Q24 2 30 2Z" fill={BODY} />
        <Box x={163} y={6} w={170} h={90} />
        <Dots xs={at(5, 174, 11)} ys={at(6, 20, 13)} r={3.6} />
        <Box x={228} y={14} w={80} h={72} fill={LIT} />
        <Box x={353} y={14} w={142} h={27} />
        <path d="M48 98V91H143V98" fill="none" stroke={LIT} strokeWidth={4} />
        <Box x={228} y={98} w={82} h={114} />
        <Dots xs={[...at(8, 33, 10.2), ...at(8, 125, 10.2), ...at(8, 383, 10.2), 488, 500]} ys={[113]} r={3} />
        <Dots xs={at(8, 234, 10.2)} ys={[113]} r={3} />
        <Faders xs={[...at(8, 33, 10.2), ...at(8, 125, 10.2)]} y={155} h={55} cap={170} />
        <g>{at(8, 234, 10.2).map((x) => <rect key={x} x={x - 3.5} y={170} width={7} height={13} rx={1.5} fill={LIT} />)}</g>
        <Faders xs={[...at(8, 383, 10.2), 488, 500]} y={155} h={55} cap={194} />
        <Dots xs={[340, 354, 368]} ys={[160, 175, 190, 205]} r={3} />
      </>
    ),
  },
  x32: {
    box: '0 0 530 274',
    art: (
      <>
        <path d="M46 8H276L280 2H424L428 8H484Q490 9 492 15C508 70 526 150 529 225Q529 268 512 270H18Q1 268 1 225C4 150 22 70 38 15Q40 8 46 8Z" fill={BODY} />
        <Dots xs={[64, 98]} ys={[40, 68]} r={7} />
        <Dots xs={[152, 170]} ys={[40, 60]} r={7} />
        <Dots xs={[208]} ys={[36, 56, 76]} r={7} />
        <Dots xs={[252]} ys={[36, 56, 76]} r={5} />
        <Box x={278} y={4} w={146} h={78} r={8} />
        <Box x={288} y={10} w={82} h={44} fill={LIT} />
        <Dots xs={at(6, 294, 14.5)} ys={[67]} r={5} />
        <Dots xs={[446, 472]} ys={[30, 52]} r={6} />
        <Dots xs={at(4, 428, 18)} ys={[118]} r={6} />
        {[...at(16, 57, 13.7), ...at(8, 296, 13.4), 411].map((x) => <rect key={x} x={x - 4.5} y={126} width={9} height={8} rx={1} fill={LIT} />)}
        <Faders xs={[...at(16, 57, 13.7), ...at(8, 296, 13.4), 411]} y={150} h={72} cap={168} />
        <Box x={462} y={180} w={46} h={84} r={8} />
      </>
    ),
  },
  dm7: {
    box: '0 0 490 298',
    art: (
      <>
        <path d="M24 2H466Q471 2 472 8L476 138L488 280Q488 296 474 296H16Q2 296 2 280L14 138L18 8Q19 2 24 2Z" fill={BODY} />
        <Box x={42} y={32} w={150} h={96} fill={LIT} />
        <Box x={217} y={32} w={150} h={96} fill={LIT} />
        <Box x={392} y={36} w={54} h={90} fill={LIT} />
        <Dots xs={[204, 380]} ys={at(6, 40, 16)} r={3.5} />
        <path d="M8 143H482" stroke={ZONE} strokeWidth={3} />
        <Dots xs={[...at(12, 46, 12.6), ...at(12, 222, 12.6), ...at(4, 398, 14)]} ys={[156]} r={3.6} />
        <Faders xs={[...at(12, 44, 12.6), ...at(12, 222, 12.6), ...at(4, 398, 14)]} y={186} h={68} cap={200} />
        <Box x={196} y={176} w={16} h={62} />
        <Box x={373} y={176} w={16} h={62} />
      </>
    ),
  },
  pm7: {
    box: '0 0 530 290',
    art: (
      <>
        <path d="M22 2H508L514 18L520 120L529 235V272Q529 288 513 288H17Q1 288 1 272V235L10 120L16 18Z" fill={BODY} />
        <path d="M8 14H522" stroke={ZONE} strokeWidth={3} />
        <path d="M157 18V240M299 18V240" stroke={ZONE} strokeWidth={3} />
        <Box x={24} y={30} w={104} h={70} fill={LIT} />
        <Box x={166} y={30} w={104} h={70} fill={LIT} />
        <Box x={308} y={30} w={182} h={70} />
        <Dots xs={[...at(3, 320, 15), ...at(8, 372, 15)]} ys={[42, 58, 73, 88]} r={3.6} />
        <Dots xs={[...at(12, 28, 8.8), ...at(12, 170, 8.8), ...at(12, 358, 10)]} ys={[128]} r={3} />
        <Faders xs={[...at(12, 28, 8.8), ...at(12, 170, 8.8), ...at(12, 358, 10)]} y={168} h={64} cap={184} />
        <Dots xs={at(4, 313, 9.5)} ys={at(5, 158, 17)} r={3.2} />
      </>
    ),
  },
  rio3224d: {
    box: '0 0 530 255',
    art: rio(
      <>
        <Box x={60} y={240} w={26} h={12} fill={BODY} />
        <Box x={444} y={240} w={26} h={12} fill={BODY} />
        {[270, 322, 356].map((x) => <Box key={x} x={x} y={14} w={26} h={6} r={2} />)}
        <Box x={302} y={30} w={14} h={14} fill={LIT} />
        <Box x={324} y={34} w={24} h={6} r={1} fill={LIT} />
        <Dots xs={[400, 416]} ys={[36, 44]} r={2.5} />
        <Box x={464} y={36} w={18} h={26} fill={LIT} />
      </>,
    ),
  },
  rio3224d2: {
    box: '0 0 530 255',
    art: rio(
      <>
        <Box x={266} y={14} w={192} h={48} />
        <Box x={274} y={20} w={176} h={14} fill={LIT} />
        <Dots xs={[420]} ys={[48]} r={9} />
        <Box x={362} y={44} w={9} h={8} r={1} fill={LIT} />
        <Box x={384} y={44} w={9} h={8} r={1} fill={LIT} />
        <Box x={467} y={14} w={18} h={36} fill={LIT} />
      </>,
    ),
  },
  rio3224d3: {
    box: '0 0 530 255',
    art: rio(
      <>
        <Box x={240} y={10} w={192} h={52} />
        <Dots xs={[258]} ys={[34]} r={5} />
        <Dots xs={[290, 411]} ys={[34]} r={11} />
        <Box x={344} y={22} w={26} h={24} fill={LIT} />
        <Dots xs={[329, 381]} ys={[26, 44]} r={4} />
        <Box x={448} y={14} w={20} h={34} fill={LIT} />
      </>,
    ),
  },
  rio1608d: {
    box: '0 0 530 160',
    art: (
      <>
        <Rack w={530} h={146} />
        <Dots xs={at(8, 60, 26)} ys={[62, 114]} r={9.5} />
        <Box x={261} y={61} w={230} h={77} />
        <Dots xs={at(8, 279, 27.7)} ys={[112]} r={9.5} />
        {at(4, 266, 24.3).map((x) => <Box key={x} x={x} y={13} w={20} h={10} r={2} />)}
        <Box x={294} y={34} w={15} h={14} r={2} fill={LIT} />
        <Box x={312} y={38} w={25} h={8} r={1} fill={LIT} />
        <Dots xs={[397, 403, 411, 417]} ys={[45]} r={2.5} />
        <Box x={462} y={40} w={19} h={31} fill={LIT} />
        <Box x={60} y={146} w={28} h={12} fill={BODY} />
        <Box x={440} y={146} w={28} h={12} fill={BODY} />
      </>
    ),
  },
  ri8d: {
    box: '0 0 530 52',
    art: rack8(<Dots xs={at(8, 63, 26)} ys={[24]} r={10} />, <Dots xs={at(8, 288, 7)} ys={[21, 30, 39]} r={2.2} />),
  },
  ro8d: {
    box: '0 0 530 52',
    art: rack8(
      <>
        <Dots xs={at(8, 61, 27.7)} ys={[22]} r={10} />
        {at(8, 49, 27.7).map((x) => <Box key={x} x={x} y={38} w={24} h={6} r={1} fill={LIT} />)}
      </>,
      <Dots xs={at(8, 288, 7)} ys={[30]} r={2.2} />,
    ),
  },
  rpio622: {
    box: '0 0 322 296',
    art: (
      <>
        <Box x={0} y={0} w={322} h={292} r={5} fill={BODY} />
        <Box x={26} y={30} w={18} h={16} fill={LIT} />
        <Dots xs={[52, 62]} ys={[33, 43]} r={3} />
        <Box x={42} y={110} w={26} h={80} />
        <Box x={42} y={194} w={26} h={80} />
        {at(6, 77, 28).map((x) => <Box key={x} x={x} y={14} w={25} h={266} />)}
        <Dots xs={at(6, 89.5, 28)} ys={at(16, 28, 15.8)} r={6} />
        <Box x={278} y={66} w={14} h={22} fill={LIT} />
        <Box x={278} y={204} w={14} h={22} fill={LIT} />
      </>
    ),
  },
  splitter32: {
    box: '0 0 530 196',
    art: (
      <>
        <Rack w={530} h={196} />
        <Box x={36} y={34} w={458} h={66} />
        <Dots xs={at(16, 59, 27.4)} ys={[50, 84]} r={8} />
        <g fill="none" stroke={LIT} strokeWidth={5}>
          {[132, 166].flatMap((y) => at(16, 59, 27.4).map((x) => <circle key={`${x},${y}`} cx={x} cy={y} r={7.5} />))}
        </g>
      </>
    ),
  },
}

/** Kendi çizimi henüz olmayan yeni cihaz için türünün genel çizimi. */
const generic = (category: Category) =>
  category === 'mixer'
    ? <><Box x={0} y={20} w={530} h={220} r={12} fill={BODY} /><Box x={330} y={40} w={150} h={70} fill={LIT} /><Faders xs={at(16, 50, 28)} y={150} h={70} cap={168} /></>
    : <><Rack w={530} h={245} /><Dots xs={at(16, 59, 27.4)} ys={[80, 160]} r={8} /></>

/** Ana ekrandaki cihaz kartlarının çizimi. */
export function DeviceIcon({ category, type }: { category: Category; type: string }) {
  const d = DRAWINGS[type]
  return <svg aria-hidden viewBox={d?.box ?? '0 0 530 254'} className="h-20 w-full max-w-40">{d?.art ?? generic(category)}</svg>
}
