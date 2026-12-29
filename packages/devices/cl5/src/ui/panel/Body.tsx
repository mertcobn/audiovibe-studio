// Everything on the CL5 that never moves: housing, trims, plates, frames, printing. Drawn once, under the
// controls. Raised panel: canvas pixels measured on the front photo. Deck: `d(x, y)` from the overhead photo.

import { Fragment, memo } from 'react'
import { BLOCK_A_X, BLOCK_C_X, CANVAS_H, CANVAS_W, CENTRALOGIC_X, d, DECK_END, dx, dy, flat, HINGE_Y, MASTER_X, SCREEN, seen, SLANT, ux } from './geo'
import { CL5, YAMAHA } from './logos'
import { T } from './Print'

const W = CANVAS_W
/** Mirror of a left-hand path. */
const MIRROR = `matrix(-1 0 0 1 ${W} 0)`

/** Silver trim: beside the raised panel, through the bend, along the deck. Outer and inner edge. */
const TRIM_OUT = [[162, 34], [132, 500], [129, 528], [121, seen(556)], [107, seen(590)], [94, seen(640)]] as const
const TRIM_IN = [[171, 34], [141.5, 500], [138.5, 530], [131, seen(558)], [117, seen(592)], [104.5, seen(640)]] as const
/** Where the deck is seen to end. */
const END = seen(DECK_END)
const trimEnd = [dx(134, 1091), dx(141, 1091)]
/** Where the straight run along the deck begins, a little below a trim's last corner. */
const bend = (p: readonly (readonly [number, number])[]) => {
  const to = trimEnd[p === TRIM_OUT ? 0 : 1]
  return [p[5][0] + (to - p[5][0]) * 0.13, p[5][1] + (END - p[5][1]) * 0.13].map((n) => n.toFixed(1)).join(' ')
}
const curve = (p: readonly (readonly [number, number])[]) =>
  `L${p[1].join(' ')}C${p[2].join(' ')} ${p[3].join(' ')} ${p[4].join(' ')}Q${p[5].join(' ')} ${bend(p)}`
const back = (p: readonly (readonly [number, number])[]) =>
  `L${bend(p)}Q${p[5].join(' ')} ${p[4].join(' ')}C${p[3].join(' ')} ${p[2].join(' ')} ${p[1].join(' ')}L${p[0].join(' ')}`
const TRIM = `M${TRIM_OUT[0].join(' ')}${curve(TRIM_OUT)}L${trimEnd[0]} ${END}H${trimEnd[1]}${back(TRIM_IN)}Z`
/** The panel between the trims. */
const FACE = `M171 34${curve(TRIM_IN)}L${trimEnd[1]} ${END}H${W - trimEnd[1]}` +
  `L${W - 100} ${seen(720)}Q${W - 104.5} ${seen(640)} ${W - 117} ${seen(592)}C${W - 131} ${seen(558)} ${W - 138.5} 530 ${W - 141.5} 500L${W - 171} 34Z`
/** The rubbery side cheek, from the top corner round the arm rest's end. */
const CHEEK = `M166 32Q134 32 130.5 62L101 500C99 532 92 ${seen(556)} 80 ${seen(586)}Q63 ${seen(650)} 55.5 ${seen(735)}L8 ${seen(1340)}Q3 ${seen(1420)} 5 ${seen(1440)}C8 ${seen(1488)} 26 ${seen(1520)} 74 ${seen(1528)}L62 ${seen(1450)}L46 ${seen(1432)}L50 ${seen(1422)}L${trimEnd[0] + 3} ${END}${back(TRIM_OUT)}Z`

const A = { top: 561.6, bottom: 1090 }

/** A block of strips: frame, dividers, the lines round the [SEL] keys, the cover over the name displays. */
function Block({ x0, x1, n, thick = 5 }: { x0: number; x1: number; n: number; thick?: number }) {
  const step = (x1 - x0) / n
  const div = Array.from({ length: n - 1 }, (_, i) => x0 + (i + 1) * step)
  return (
    <g>
      <path d={`M${d(x0 + 1.6, 610)}L${d(x1 - 1.6, 610)}L${d(x1 - 1.6, 640.4)}L${d(x0 + 1.6, 640.4)}Z`} fill="url(#cl5-hatch)" />
      <path d={`M${d(x0 + 1.6, 610)}L${d(x1 - 1.6, 610)}M${d(x0 + 1.6, 640)}L${d(x1 - 1.6, 640)}`} className="b-hair" />
      <path d={div.map((x) => `M${d(x, A.top)}L${d(x, A.bottom)}`).join('')} className="b-div" />
      <path d={`M${d(x0, A.bottom)}L${d(x0, 566)}Q${d(x0, A.top)} ${d(x0 + 4, A.top)}L${d(x1 - 4, A.top)}Q${d(x1, A.top)} ${d(x1, 566)}L${d(x1, A.bottom)}`} className="b-frame" strokeWidth={2.4} />
      <path d={`M${d(x0, A.bottom)}L${d(x0, 564)}M${d(x1, 564)}L${d(x1, A.bottom)}`} className="b-frame" strokeWidth={thick} />
    </g>
  )
}

function Cover({ x0, x1 }: { x0: number; x1: number }) {
  const [t, b, l, m] = [757.6, 821.4, x0 - 4.6, x1 + 4.6]
  const plate = `M${d(l + 1.5, t)}L${d(m - 1.5, t)}Q${d(m, t)} ${d(m, t + 1.5)}L${d(m, b - 1.5)}Q${d(m, b)} ${d(m - 1.5, b)}L${d(l + 1.5, b)}Q${d(l, b)} ${d(l, b - 1.5)}L${d(l, t + 1.5)}Q${d(l, t)} ${d(l + 1.5, t)}Z`
  return (
    <g>
      <path d={plate} transform="translate(3 4)" className="b-shade" />
      <path d={plate} className="b-cover" />
      <path d={`M${d(l + 0.9, b - 1.6)}L${d(l + 0.9, t + 1.4)}L${d(m - 0.9, t + 1.4)}`} className="b-cover-hi" />
      <path d={`M${d(l + 1.4, b - 1.2)}L${d(m - 1.2, b - 1.2)}L${d(m - 1.2, t + 1.6)}`} className="b-cover-lo" />
    </g>
  )
}

/** Printing of a strip: its number, the meter's scale and the fader's. Fader scale: heights of the overhead photo. */
const MAJOR: [number, string][] = [
  [873.5, '10'], [893.9, '5'], [913.9, '0'], [935, '5'], [954.4, '10'], [973.9, '20'], [993.5, '30'], [1012.9, '40'], [1022.2, '50'], [1031.6, '60'], [1039.9, '∞'],
]
const MINOR = [884.5, 944.6, 964, 983.6, 1003]
/** The closer ticks round 0 dB, left of the slot. */
const FINE = [898, 902, 906, 910, 918, 922, 926.3, 930.6]

/** Scale of the strip meters (OM p11). */
const METER = ['OVER', '-6', '-12', '-18', '-30', '-60']

function Scale({ x, n }: { x: number; n: string }) {
  const ticks = (y: number, left = 14.6) => `M${d(x - left, y)}L${d(x - 5.4, y)}M${d(x + 0.9, y)}L${d(x + 8.4, y)}`
  return (
    <g>
      <path d={MAJOR.map(([y]) => ticks(y)).join('')} className="b-major" />
      <path d={MINOR.map((y) => ticks(y, 14.4)).join('') + FINE.map((y) => `M${d(x - 14.4, y)}L${d(x - 9, y)}`).join('')} className="b-minor" />
      <path d={`M${d(x - 2.3, 863)}L${d(x - 2.3, 1048.8)}`} className="b-slot-edge" />
      <path d={`M${d(x - 2.6, 863)}L${d(x - 2.6, 1048.8)}`} className="b-slot" />
      {MAJOR.map(([y, t], i) => <T key={i} x={dx(x + 9.6, y)} y={dy(y) + 0.4} s={9} a="start">{t}</T>)}
      {METER.map((t, i) => <T key={t} x={dx(x - 1.4, 676 + i * 8.45)} y={dy(675.4 + i * 8.45)} s={8.4} a="start" w={i ? undefined : 20}>{t}</T>)}
      <T x={dx(x + 0.8, 1077.5)} y={dy(1077.5)} s={12}>{n}</T>
      <T x={dx(x, 568.5)} y={dy(567.4)} s={10.6}>{n}</T>
    </g>
  )
}

/** Line art round the bank keys of block A or C. */
function BankFrames({ x0, box, right }: { x0: number; box: [number, number]; right: number }) {
  const [l, m] = box
  return (
    <g>
      <path d={`M${d(l + 3, 560.4)}L${d(m - 3, 560.4)}Q${d(m, 560.4)} ${d(m, 563.4)}L${d(m, 636)}Q${d(m, 639)} ${d(m - 3, 639)}L${d(l + 3, 639)}Q${d(l, 639)} ${d(l, 636)}L${d(l, 563.4)}Q${d(l, 560.4)} ${d(l + 3, 560.4)}Z`} className="b-line" />
      <path d={`M${d(x0, 590)}L${d(l, 590)}`} className="b-frame" strokeWidth={5.4} />
      <path d={`M${d(l + 15, 609)}L${d(l + 15, 613.6)}`} className="b-frame" strokeWidth={3} />
      <path d={`M${d(x0, 712)}Q${d(x0, 715.2)} ${d(x0 + 3, 715.2)}L${d(right - 3, 715.2)}Q${d(right, 715.2)} ${d(right, 718.2)}L${d(right, 1036.4)}Q${d(right, 1039.4)} ${d(right - 3, 1039.4)}L${d(x0 + 3, 1039.4)}Q${d(x0, 1039.4)} ${d(x0, 1042)}`} className="b-line" />
    </g>
  )
}

/** Light plate (its lettering stands with its knob, Sections.tsx) and the thin line that runs down its right side. */
function Plate({ x0, x1, y, to }: { x0: number; x1: number; y: number; to: number }) {
  const h = 12.6
  return (
      <path d={`M${x0} ${y + h}V${y + 1}Q${x0} ${y} ${x0 + 1} ${y}H${x1 - 4}Q${x1} ${y} ${x1} ${y + 4}L${x1 - 1} ${to}H${x1 - 3}L${x1 - 2.4} ${y + h + 4}Q${x1 - 2.4} ${y + h} ${x1 - 6} ${y + h}Z`} className="b-plate" />
  )
}

const Screw = ({ x, y }: { x: number; y: number }) => <use href="#cl5-screw" x={x} y={y} />

/** The bracket under a group of knobs: down the left, along the bottom. */
const bracket = (x: number, y0: number, y1: number, x1: number, rad = 4) => `M${x} ${y0}L${x - 1.4} ${y1 - rad}Q${x - 1.6} ${y1} ${x + rad - 1.6} ${y1}H${x1}`

const EQ_ROWS = [
  { name: 'HIGH', w: 20, y: 279.5, l: [1016, 1034], r: [1061, 1079], x: 0 },
  { name: 'HIGH-MID', w: 38, y: 338.4, l: [1016, 1025], r: [1070, 1079], x: -1 },
  { name: 'LOW-MID', w: 37, y: 397.6, l: [1015, 1024], r: [1068, 1078], x: -2 },
  { name: 'LOW', w: 17, y: 457, l: [1014, 1034], r: [1057, 1078], x: -3 },
]

/** The lit panel round SELECTED CHANNEL and the screen. */
function CentrePanel() {
  return (
    <g>
      <path d="M838.5 32L828 502Q828 516.5 842 516.5H1702Q1717.6 516.5 1717 502L1708 32Z" className="b-centre" />
      <path d="M838.5 32L828 502Q828 516.5 842 516.5H1702Q1717.6 516.5 1717 502L1708 32Z" fill="url(#cl5-top-light)" />
      <path d="M1134 99H1163V506H1131.5Z" fill="url(#cl5-perf)" />

      <T x={948.5} y={80} s={11.2} w={108.5} a="start" c="print bold">SELECTED CHANNEL</T>
      <path d="M850.8 112.4V91.4H888.6V112.4Z" className="b-plate" />
      <path d="M892 112.4V91.4H930V99.8H967Q971.3 99.8 971.2 104L966 504H963.6L968.4 116Q968.6 112.4 965 112.4Z" className="b-plate" />
      <path d={[bracket(850.6, 125, 206.8, 963), bracket(849, 221, 303.2, 961), bracket(846.6, 317, 400, 959), 'M843.6 414L841.4 490Q841 507.4 857 507.4H1125'].join('')} className="b-thin" />

      <Plate x0={975.4} x1={1050.6} y={99.8} to={152} />
      <Plate x0={1054.8} x1={1130} y={99.8} to={152} />
      <Plate x0={974.6} x1={1050} y={154.4} to={206.6} />
      <Plate x0={1054.2} x1={1129.8} y={154.4} to={206.6} />
      <Plate x0={973.6} x1={1129.6} y={209} to={255.4} />
      <Plate x0={972.6} x1={1129} y={257.6} to={504} />
      <T x={1087.8} y={150.4} s={7.6} w={39}>THRESHOLD</T>
      <T x={1087.4} y={204.8} s={7.6} w={39}>THRESHOLD</T>
      <T x={1086.2} y={250.8} s={7.6} w={39.4}>FREQUENCY</T>

      <path d="M972.4 329.4H1122M970.8 388.4H1121M970 447.8H1120.6" className="b-thin" />
      {EQ_ROWS.map((e, i) => {
        const y = 310 + i * 59.3
        return (
          <Fragment key={e.name}>
            <path d={`M${e.l[0]} ${e.y}H${e.l[1]}M${e.r[0]} ${e.y}H${e.r[1]}`} className="b-thin" />
            <T x={1048 + e.x} y={e.y} s={7.6} w={e.w}>{e.name}</T>
            {/* the narrow and the wide bell either side of Q */}
            <path d={`M${977.4 + e.x} ${y - 3}h2.6q1.4 -.4 1.5 -3.8q.1 3.4 1.5 3.8h2.6M${1012.6 + e.x} ${y - 2.4}q2 -.4 3.6 -3.6q1.6 3.2 3.6 3.6`} className="b-bell" />
            <T x={998 + e.x} y={y} s={7.6}>Q</T>
            <T x={1097 + e.x * 0.7} y={y} s={7.6} w={18.6}>GAIN</T>
            <T x={1048.2 + e.x} y={y + 13.4} s={7.6} w={39.4}>FREQUENCY</T>
          </Fragment>
        )
      })}
      <g transform="translate(1306.4 63.4) scale(.2172) translate(-231.2 -104.2)">
        <path d={YAMAHA} fillRule="evenodd" className="b-logo" />
      </g>
    </g>
  )
}

/** Centralogic: the light panel comes down from the screen over the eight strips. */
function CentralogicPanel() {
  const [x0, x1] = [873, 1160.4]
  const n = 8
  const step = (x1 - x0) / n
  const upper = (i: number) => (i === 0 ? 1169 : i === n ? 1572.6 : 1222 + (i - 1) * 49.95)
  // from the bent plate under the screen onto the deck in one soft curve
  const line = (i: number) => {
    const x = x0 + i * step
    return `M${upper(i)} ${flat(470)}L${upper(i)} ${flat(495)}C${upper(i)} ${flat(525)} ${dx(x, 550)} 540 ${d(x, 566)}L${d(x, A.bottom)}`
  }
  const right = `C1575 ${flat(525)} ${dx(x1, 550)} 540 ${d(x1, 566)}`
  const left = `L${d(x0, 566)}C${dx(x0, 550)} 540 1167 ${flat(525)} 1167 ${flat(495)}Z`
  return (
    <g>
      <path d={`M1167 ${flat(470)}H1575V${flat(495)}${right}L${d(x1, A.bottom + 1)}L${d(x0, A.bottom + 1)}${left}`} className="b-cl" />
      <path d={`M1167 ${flat(470)}H1575V${flat(495)}${right}L${d(x1, 620)}L${d(x0, 620)}${left}`} fill="url(#cl5-cl-light)" />
      <path d={`M1169 ${flat(472)}H1574V${flat(508)}H1168Z`} fill="url(#cl5-perf)" />
      <path d={`M${d(x0 + 1.6, 610)}L${d(x1 - 1.6, 610)}L${d(x1 - 1.6, 640.4)}L${d(x0 + 1.6, 640.4)}Z`} fill="url(#cl5-hatch-light)" />
      <path d={`M${d(x0 + 1.6, 610)}L${d(x1 - 1.6, 610)}M${d(x0 + 1.6, 640)}L${d(x1 - 1.6, 640)}`} className="b-hair" />
      <path d={[1, 2, 3, 4, 5, 6, 7].map(line).join('')} className="b-div" />
      <path d={line(0) + line(8)} className="b-frame" strokeWidth={5.4} strokeLinejoin="round" />
    </g>
  )
}

/** Lines and printing of SCENE MEMORY, MONITOR LEVEL, the Centralogic bank keys and the USER DEFINED keys. */
function CentreDeck() {
  return (
    <g>
      <T x={dx(1184.6, 568.5)} y={dy(568.5)} s={12.4} w={82.5} a="start">SCENE MEMORY</T>
      {/* STORE … RECALL frame, PREVIEW frame and the line between them */}
      <path d={`M${d(1188.6, 612.4)}L${d(1299.6, 612.4)}Q${d(1302.6, 612.4)} ${d(1302.6, 615.4)}L${d(1302.6, 634.2)}Q${d(1302.6, 637.2)} ${d(1299.6, 637.2)}L${d(1188.6, 637.2)}Q${d(1185.6, 637.2)} ${d(1185.6, 634.2)}L${d(1185.6, 615.4)}Q${d(1185.6, 612.4)} ${d(1188.6, 612.4)}Z`} className="b-line" />
      <path d={`M${d(1332.6, 578)}L${d(1365.4, 578)}Q${d(1368.4, 578)} ${d(1368.4, 581)}L${d(1368.4, 600)}Q${d(1368.4, 603)} ${d(1365.4, 603)}L${d(1332.6, 603)}Q${d(1329.6, 603)} ${d(1329.6, 600)}L${d(1329.6, 581)}Q${d(1329.6, 578)} ${d(1332.6, 578)}Z`} className="b-line" />
      <path d={`M${d(1302, 612.4)}L${d(1345, 612.4)}Q${d(1349, 612.4)} ${d(1349, 608.4)}L${d(1349, 603)}`} className="b-line" />
      <path d={`M${d(1219.8, 624.8)}L${d(1268, 624.8)}`} className="b-frame" strokeWidth={3} />
      <path d={`M${d(1229.6, 593.2)}L${d(1258.8, 593.2)}Q${d(1261.8, 593.2)} ${d(1261.8, 596.2)}L${d(1261.8, 653.4)}Q${d(1261.8, 656.4)} ${d(1258.8, 656.4)}L${d(1229.6, 656.4)}Q${d(1226.6, 656.4)} ${d(1226.6, 653.4)}L${d(1226.6, 596.2)}Q${d(1226.6, 593.2)} ${d(1229.6, 593.2)}Z`} className="b-incdec" />
      <path d={`M${d(1226.6, 624.8)}L${d(1261.8, 624.8)}`} className="b-incdec-mid" />
      <path d={`M${d(1240.2, 622)}L${d(1244.2, 618.4)}L${d(1248.2, 622)}ZM${d(1240.2, 627.6)}L${d(1244.2, 631.2)}L${d(1248.2, 627.6)}Z`} className="b-arrow" />
      <path d={`M${d(1283.2, 600.6)}L${d(1283.2, 604.4)}`} className="b-frame" strokeWidth={2.4} />
      {/* INPUT / OUTPUT join and run down into the bank keys' frame */}
      <path d={`M${d(1210, 690.8)}L${d(1218.6, 690.8)}M${d(1214.3, 691)}L${d(1214.3, 715)}`} className="b-line" />
      <path d={`M${d(1211.4, 690.6)}L${d(1217.2, 690.6)}L${d(1214.3, 693.6)}ZM${d(1211.4, 715.6)}L${d(1217.2, 715.6)}L${d(1214.3, 712.6)}Z`} className="b-plate" />
      <path d={`M${d(1161, 712)}Q${d(1161, 715.4)} ${d(1164, 715.4)}L${d(1258, 715.4)}Q${d(1261, 715.4)} ${d(1261, 718.4)}L${d(1261, 1036.6)}Q${d(1261, 1039.6)} ${d(1258, 1039.6)}L${d(1164, 1039.6)}Q${d(1161, 1039.6)} ${d(1161, 1043)}`} className="b-line" />
      {/* USER DEFINED KEYS */}
      <T x={dx(1324, 708)} y={dy(708)} s={12.4} w={107}>USER DEFINED KEYS</T>
      <path d={`M${d(1278, 715.4)}L${d(1366.6, 715.4)}Q${d(1369.6, 715.4)} ${d(1369.6, 718.4)}L${d(1369.4, 1039.6)}`} className="b-line" />
      <path d={([[725, 794.4], [804, 872.4], [882.4, 950.4], [960, 1039.6]] as const).map(([a, b]) => `M${d(1278.4, a)}L${d(1278.4, b - 2.6)}Q${d(1278.4, b)} ${d(1281, b)}L${d(1361.6, b)}`).join('')} className="b-line" strokeWidth={1.8} />
      {/* Centralogic mark */}
      <g className="b-mark">
        <path d={`M${d(1188.6, 1056.8)}L${d(1200.8, 1056.8)}L${d(1200.8, 1069.4)}L${d(1188.6, 1069.4)}ZM${d(1192.4, 1061.4)}L${d(1214.2, 1061.4)}L${d(1214.2, 1068.2)}L${d(1192.4, 1068.2)}ZM${d(1196.4, 1063.4)}L${d(1202.4, 1063.4)}L${d(1202.4, 1074)}L${d(1196.4, 1074)}Z`} />
        <path d={`M${d(1196.4, 1062.8)}L${d(1201, 1062.8)}L${d(1201, 1067.6)}L${d(1196.4, 1067.6)}Z`} className="is-full" />
      </g>
      <T x={dx(1178.4, 1077.6)} y={dy(1077.6)} s={12.6} w={62} a="start">Centralogic</T>
      <T x={dx(1222.6, 1079)} y={dy(1079)} s={5.4} w={7} a="start">TM</T>
    </g>
  )
}

/** Printing of the right-hand part of the raised panel. */
function RightPanel() {
  const Y = [104.5, 115.5, 127, 138.2, 149.4, 160.8, 172.2, 183.6, 195, 206.2, 217.6, 228.9]
  const LABEL = ['OVER', '-3', '-6', '-9', '-12', '-15', '-18', '-24', '-30', '-40', '-50', '-60']
  return (
    <g>
      <path d="M1731.6 182.4V165.4Q1731.6 164.4 1732.6 164.4H1780Q1784.6 164.4 1784.6 169L1790.6 431.4H1788.4L1782.4 186Q1782.4 182.4 1779 182.4Z" className="b-plate" />
      <T x={1734.6} y={170.6} s={7} w={47} a="start" c="print dark">USER DEFINED</T>
      <T x={1734.6} y={177.4} s={7} w={23} a="start" c="print dark">KNOBS</T>
      <path d={([[1733, 195, 244, 1774], [1734.4, 258, 306, 1774], [1735.8, 319, 368, 1776], [1737.2, 382, 431, 1778]] as const).map(([x, a, b, e]) => `M${x} ${a}L${x + 1} ${b - 5}Q${x + 1.2} ${b} ${x + 6} ${b}H${e}`).join('')} className="b-thin" />

      {Y.map((y, i) => (
        <Fragment key={y}>
          {[1815, 1961.6, 2108.2, 2255, 2401.6].map((x) => <T key={x} x={ux(x, y)} y={y} s={7.4} a="end" w={i ? undefined : 16}>{LABEL[i]}</T>)}
          <T x={ux(2492, y) + (i ? 6 : 0)} y={y} s={7.4} a="start" w={i ? undefined : 16}>{LABEL[i]}</T>
          <path d={`M${ux(2415.6, y)} ${y}h5.6M${ux(2474, y)} ${y}h5.4`} className="b-line" strokeWidth={1.2} />
        </Fragment>
      ))}
      <path d="M1823.4 238.4Q1824 243.6 1830 243.6H2018M2046 243.6H2234Q2240 243.6 2240.4 238.4M2266.6 238.4Q2267.4 243.6 2273 243.6H2306M2349 243.6H2382Q2388 243.6 2388.6 238.4" className="b-line" strokeWidth={1.6} />
      <T x={2032} y={243.4} s={8.4} w={15.4}>MIX</T>
      <T x={2327.6} y={243.4} s={8.4} w={31.6}>MATRIX</T>
      <T x={2425} y={243.4} s={8.4} w={29.4}>STEREO</T>
      <T x={2456.6} y={243.4} s={8.4} w={23}>MONO</T>
      <T x={2484.4} y={243.4} s={8.4} w={16.6}>CUE</T>

      <T x={2201} y={300} s={9.2} w={118.6} a="start">DIGITAL MIXING CONSOLE</T>
      <path d={CL5} transform="translate(2326.8 275.4) skewX(1.5) scale(.2502 .249)" className="b-silver" />

      <path d="M2414 364.6H2509Q2513.4 364.6 2513.8 369L2517.6 425Q2518 429.6 2513.4 429.6H2419Q2414.4 429.6 2414 425L2410.2 369Q2410 364.6 2414 364.6Z" className="b-line" strokeWidth={1.6} />
      <g transform="translate(2463.4 376.4)">
        <circle cx={-8.4} r={1.6} className="b-silver" />
        <path d="M-8.4 0H7M-4 0L-.6 -2.8H2.6M-2 0L1.4 2.8H4.4" className="b-thin" />
        <path d="M6.6 -1.7L10.4 0L6.6 1.7ZM2.4 -4h2.4v2.4h-2.4Z" className="b-silver" />
        <circle cx={5} cy={2.8} r={1.2} className="b-silver" />
      </g>
      <g transform="translate(2464 398.2)">
        <path d="M-15.4 -8.6H-6.6L-5 -7H5L6.6 -8.6H15.4L17 -7V7L15 9H-15L-17 7V-7Z" fill="#c9ccd0" stroke="#171718" strokeWidth={1} />
        <rect x={-14} y={-5.8} width={28} height={12.2} rx={1} fill="#0b0b0c" />
        <rect x={-10.6} y={-3.6} width={21.2} height={5} fill="#2b2725" />
        <path d="M-9 4.2h18" stroke="#8d8578" strokeWidth={1.6} strokeDasharray="3 2" />
        <path d="M-8.4 8.4v-3M8.4 8.4v-3" stroke="#efeae0" strokeWidth={2} />
      </g>
      <T x={2464.8} y={418.4} s={8.4} w={16.6}>USB</T>
    </g>
  )
}

/** Left of the screen: the ribbed book rest with CL5 pressed into it, and its holder bar. */
function BookRest() {
  return (
    <g>
      <path d="M203 100H809L793.6 517H178.6Z" fill="url(#cl5-ribs)" />
      <path d={CL5} transform="translate(251 268) scale(.652 .634)" className="b-pressed" />
      <path d="M243 500L246 536M722 500L726 536" stroke="#1d1d1d" strokeWidth={11} strokeLinecap="round" />
      <path d="M240.6 499.4Q243 490.6 252 490.6H715Q724 490.6 727 499.4" transform="translate(4 14)" fill="none" stroke="#000" strokeOpacity={0.32} strokeWidth={12} strokeLinecap="round" />
      <path d="M241 499.4Q243 491.4 252 491.4H715Q724 491.4 727 499.4" className="b-bar is-low" />
      <path d="M241 498.6Q243 490.6 252 490.6H715Q724 490.6 727 498.6" className="b-bar" />
      <path d="M249 488.6H718" stroke="#fff" strokeOpacity={0.85} strokeWidth={1.8} strokeLinecap="round" />
    </g>
  )
}

function Defs() {
  const v = (id: string, y1: number, y2: number, stops: [number, string, number?][]) => (
    <linearGradient id={id} gradientUnits="userSpaceOnUse" x1="0" x2="0" y1={y1} y2={y2}>
      {stops.map(([y, c, o]) => <stop key={y} offset={(y - y1) / (y2 - y1)} stopColor={c} stopOpacity={o ?? 1} />)}
    </linearGradient>
  )
  /** The same for what crosses the deck's edge: heights as in the flat drawing. */
  const vs = (id: string, y1: number, y2: number, stops: [number, string, number?][]) =>
    v(id, seen(y1), seen(y2), stops.map(([y, c, o]) => [seen(y), c, o]))
  const lines = (id: string, h: number, base: string, line: string, t: number) => (
    <pattern id={id} width={12} height={h} patternUnits="userSpaceOnUse">
      <rect width={12} height={h} fill={base} />
      <rect width={12} height={t} fill={line} />
    </pattern>
  )
  return (
    <defs>
      {vs('cl5-face', 31, 1335, [[31, '#8a8889'], [33, '#383637'], [36, '#474546'], [40, '#615f60'], [45, '#625f60'], [50, '#535051'], [55, '#3f3e40'], [61, '#383839'], [85, '#363637'], [300, '#333333'], [450, '#303030'], [512, '#2b2b2b'], [528, '#2e2e2e'], [540, '#323231'], [553, '#3a3a3a'], [566, '#393939'], [590, '#363636'], [900, '#353535'], [1310, '#343434'], [1330, '#2c2c2c'], [1335, '#1c1c1c']])}
      <linearGradient id="cl5-side-light">
        <stop offset="0" stopColor="#fff" stopOpacity="0.085" /><stop offset="0.28" stopColor="#fff" stopOpacity="0.03" /><stop offset="0.5" stopColor="#000" stopOpacity="0" /><stop offset="1" stopColor="#000" stopOpacity="0.16" />
      </linearGradient>
      {/* the deck in the overhead photo: lighter toward both ends, darkest right of the middle */}
      <linearGradient id="cl5-deck-light">
        <stop offset="0" stopColor="#fff" stopOpacity="0.08" /><stop offset="0.2" stopColor="#fff" stopOpacity="0.05" /><stop offset="0.38" stopColor="#fff" stopOpacity="0" /><stop offset="0.55" stopColor="#000" stopOpacity="0.09" /><stop offset="0.68" stopColor="#fff" stopOpacity="0.02" /><stop offset="0.85" stopColor="#fff" stopOpacity="0.05" /><stop offset="1" stopColor="#fff" stopOpacity="0.12" />
      </linearGradient>
      {v('cl5-deck-in', HINGE_Y, HINGE_Y + 60, [[HINGE_Y, '#fff', 0], [HINGE_Y + 60, '#fff']])}
      <mask id="cl5-deck-mask" maskUnits="userSpaceOnUse" x={0} y={HINGE_Y} width={W} height={END - HINGE_Y}><rect x={0} y={HINGE_Y} width={W} height={END - HINGE_Y} fill="url(#cl5-deck-in)" /></mask>
      <clipPath id="cl5-face-clip"><path d={FACE} /></clipPath>
      {v('cl5-top-light', 31, 470, [[31, '#fff', 0.45], [33, '#000', 0.1], [40, '#fff', 0.2], [46, '#fff', 0.17], [56, '#fff', 0.06], [62, '#fff', 0.03], [160, '#fff', 0], [470, '#000', 0.2]])}
      {v('cl5-cl-light', flat(470), 640, [[flat(470), '#000', 0.22], [flat(510), '#000', 0.06], [538, '#fff', 0.02], [556, '#fff', 0.09], [575, '#fff', 0.05], [640, '#fff', 0]])}
      {vs('cl5-cheek-v', 32, 1530, [[32, '#6b696a'], [44, '#5a5859'], [80, '#4e4c4d'], [300, '#535253'], [500, '#525151'], [545, '#686767'], [590, '#6e6d6d'], [900, '#6b6a6a'], [1340, '#5f5e5e'], [1430, '#646363'], [1470, '#4c4b4b'], [1530, '#282727']])}
      <linearGradient id="cl5-cheek-h" gradientUnits="userSpaceOnUse" x1="0" x2="1" y1="0" y2="0" gradientTransform={`matrix(38 0 -90 ${END - 35} 112 100)`}>
        <stop offset="0" stopColor="#000" stopOpacity="0.1" /><stop offset="0.45" stopColor="#fff" stopOpacity="0.1" /><stop offset="0.75" stopColor="#fff" stopOpacity="0" /><stop offset="1" stopColor="#000" stopOpacity="0.3" />
      </linearGradient>
      {vs('cl5-trim', 34, 1335, [[34, '#d9d7d3'], [52, '#efede8'], [62, '#9b9994'], [300, '#8f8e8a'], [490, '#83827e'], [530, '#a9a7a3'], [552, '#f2f0ec'], [600, '#ffffff'], [900, '#fdfcfb'], [1335, '#efeeec']])}
      {vs('cl5-arm', DECK_END, 1529, [[DECK_END, '#5d5b5b'], [DECK_END + 2, '#2a2928'], [DECK_END + 6, '#232222'], [1405, '#201f1f'], [1412, '#282727'], [1418, '#5a5958'], [1424, '#878582'], [1430, '#5b5854'], [1434, '#15130f'], [1450, '#0f0d0b'], [1464, '#0d0b0a'], [1465, '#3a3939'], [1466.5, '#121111'], [1468, '#242424'], [1500, '#363636'], [1518, '#363635'], [1529, '#2a2a29']])}
      {vs('cl5-arm-end', 1404, 1530, [[1404, '#fff', 0], [1424, '#fff', 0.14], [1452, '#fff', 0.02], [1530, '#000', 0.35]])}
      {v('cl5-bar', 486, 497, [[486, '#8f8b86'], [488.5, '#fdfcfa'], [491, '#e4e1dc'], [494, '#a19b93'], [497, '#4d4945']])}
      {lines('cl5-ribs', 4.15, '#3d3d3d', '#2e2e2e', 1.7)}
      {lines('cl5-perf', 3, '#555453', '#3f3e3d', 1.4)}
      {lines('cl5-hatch', 3.4, '#747474', '#5a5a5a', 1.4)}
      {lines('cl5-hatch-light', 3.4, '#8d8d8d', '#767676', 1.4)}
      <symbol id="cl5-screw" overflow="visible">
        <circle r={7.6} fill="#2a2a2a" /><path d="M-6.8 3.4A7.6 7.6 0 0 0 6.8 3.4" fill="none" stroke="#777" strokeOpacity={0.6} />
        <circle r={5.4} fill="#191919" /><circle r={3.4} fill="#383838" /><circle r={1.7} fill="#060606" />
      </symbol>
      <linearGradient id="cl5-incdec" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#d4d4d4" /><stop offset="1" stopColor="#bcbcbc" /></linearGradient>
    </defs>
  )
}

const numbered = (xs: number[]) => xs.map((x, i): [number, string] => [x, String(i + 1)])
const STRIPS: [number, string][] = [...numbered(BLOCK_A_X), ...numbered(CENTRALOGIC_X), ...numbered(BLOCK_C_X), [MASTER_X[0], 'A'], [MASTER_X[1], 'B']]

export const Body = memo(function Body() {
  const frames = (right: boolean) => (right ? { transform: MIRROR } : {})
  return (
    <svg className="cl5-body" width={W} height={CANVAS_H} viewBox={`0 0 ${W} ${CANVAS_H}`} aria-hidden="true">
      <Defs />
      <path d={FACE} fill="url(#cl5-face)" />
      <path d={FACE} fill="url(#cl5-side-light)" />
      <path d={`M171 33.4H${W - 171}`} stroke="#8d8b8c" strokeOpacity={0.7} strokeWidth={1.4} />

      <BookRest />
      <CentrePanel />
      <RightPanel />

      <rect x={60} y={HINGE_Y} width={W - 120} height={END - HINGE_Y} clipPath="url(#cl5-face-clip)" mask="url(#cl5-deck-mask)" fill="url(#cl5-deck-light)" />
      {/* the deck, drawn flat and seen at a slant */}
      <g transform={`matrix(1 0 0 ${SLANT} 0 ${HINGE_Y * (1 - SLANT)})`}>
        {/* the grey link between strips 8 and 9 */}
        <path d={`M${d(455.6, 610)}L${d(492.4, 610)}L${d(492.4, 640.4)}L${d(455.6, 640.4)}Z`} fill="url(#cl5-hatch-light)" />
        <path d={`M${d(455.6, 590)}L${d(492.4, 590)}`} className="b-frame" strokeWidth={5.4} />
        <Block x0={167.6} x1={455.5} n={8} />
        <Block x0={492.6} x1={779.6} n={8} />
        <CentralogicPanel />
        <Block x0={1399.6} x1={1686.4} n={8} />
        <Block x0={1762.4} x1={1835.8} n={2} />
        <BankFrames x0={779.6} box={[790.6, 838]} right={838} />
        <BankFrames x0={1686.4} box={[1697.6, 1745.4]} right={1744.8} />
        <path d={`M${d(1745.4, 590)}L${d(1762.4, 590)}`} className="b-frame" strokeWidth={5.4} />
        <CentreDeck />
        {STRIPS.map(([x, n], i) => <Scale key={i} x={x} n={n} />)}
        <Cover x0={167.6} x1={455.5} />
        <Cover x0={492.6} x1={779.6} />
        <Cover x0={873} x1={1160.4} />
        <Cover x0={1399.6} x1={1686.4} />
        <Cover x0={1762.4} x1={1835.8} />
        {[624, 833, 1045].map((y) => <Fragment key={y}><Screw x={dx(150, y)} y={dy(y)} /><Screw x={dx(1854.6, y)} y={dy(y)} /></Fragment>)}
      </g>

      {/* the screen's black surround */}
      <path d={`M${SCREEN.x - 3} ${SCREEN.y - 3}H${SCREEN.x + SCREEN.w + 1}L${SCREEN.x + SCREEN.w + 6} ${SCREEN.y + SCREEN.h + 2.6}H${SCREEN.x - 5}Z`} fill="#151517" />
      <path d={`M${SCREEN.x - 4} ${SCREEN.y + SCREEN.h + 3}H${SCREEN.x + SCREEN.w + 5}`} stroke="#8a8a8a" strokeOpacity={0.6} strokeWidth={1} />

      {[false, true].map((right) => (
        <g key={String(right)} {...frames(right)}>
          <path d={CHEEK} fill="url(#cl5-cheek-v)" />
          <path d={CHEEK} fill="url(#cl5-cheek-h)" />
          <path d={TRIM} fill="url(#cl5-trim)" />
          <path d={`M172 34${curve(TRIM_IN)}L${trimEnd[1]} ${END}`} fill="none" stroke="#121212" strokeOpacity={0.7} strokeWidth={1.6} />
        </g>
      ))}
      {/* the arm rest between the two cheeks: leather top, its lit edge, the front face */}
      <path d={`M${trimEnd[0] + 3} ${END}H${W - trimEnd[0] - 3}L${W - 38} ${seen(1412)}Q${W - 34} ${seen(1424)} ${W - 35} ${seen(1436)}L${W - 40} ${seen(1468)}Q${W - 44} ${seen(1516)} ${W - 56} ${seen(1529)}H56Q44 ${seen(1516)} 40 ${seen(1468)}L35 ${seen(1436)}Q34 ${seen(1424)} 38 ${seen(1412)}Z`} fill="url(#cl5-arm)" />
      {[false, true].map((right) => (
        <g key={String(right)} {...frames(right)}>
          <path d={`M${trimEnd[0] + 3} ${END}L38 ${seen(1412)}Q34 ${seen(1424)} 35 ${seen(1436)}L40 ${seen(1468)}Q44 ${seen(1516)} 56 ${seen(1529)}H72C24 ${seen(1520)} 8 ${seen(1488)} 5 ${seen(1440)}Q3 ${seen(1420)} 8 ${seen(1340)}L8.6 ${seen(1334)}Z`} fill="url(#cl5-cheek-v)" />
          <path d={`M${trimEnd[0] + 3} ${END}L38 ${seen(1412)}Q34 ${seen(1424)} 35 ${seen(1436)}L40 ${seen(1468)}Q44 ${seen(1516)} 56 ${seen(1529)}H72C24 ${seen(1520)} 8 ${seen(1488)} 5 ${seen(1440)}Q3 ${seen(1420)} 8 ${seen(1340)}L8.6 ${seen(1334)}Z`} fill="url(#cl5-cheek-h)" />
          <path d={`M${trimEnd[0] + 3} ${END}L38 ${seen(1412)}Q34 ${seen(1424)} 35 ${seen(1436)}L40 ${seen(1468)}Q44 ${seen(1516)} 56 ${seen(1529)}H72C24 ${seen(1520)} 8 ${seen(1488)} 5 ${seen(1440)}Q3 ${seen(1420)} 8 ${seen(1340)}L8.6 ${seen(1334)}Z`} fill="url(#cl5-arm-end)" />
          <path d={`M${trimEnd[0] + 3} ${END}L38 ${seen(1412)}Q34 ${seen(1424)} 35 ${seen(1436)}L40 ${seen(1468)}Q44 ${seen(1516)} 56 ${seen(1529)}`} fill="none" stroke="#0c0c0c" strokeWidth={2.4} />
        </g>
      ))}
      {[[176, 116], [160.6, 400]].map(([x, y]) => <Fragment key={y}><Screw x={x} y={y} /><Screw x={W - x - 6} y={y} /></Fragment>)}
    </svg>
  )
})
