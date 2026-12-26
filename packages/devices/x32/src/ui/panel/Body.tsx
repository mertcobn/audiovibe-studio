// Everything on the X32's top panel that does not move, drawn once: housing, side cheeks, arm rest, the
// section and strip fields, the display pod, printing, scales, fader slots, screws, XLRs and the palm rest.
// Places and tones measured on Behringer's top-front photo (see geo.ts); no photo is used.

import { memo } from 'react'
import { X32_CANVAS } from '../../layout'
import { faderPos } from '../../model/fader'
import { BEHRINGER_TOP, X32_TOP } from '../logos'
import { FADER_BOTTOM, FADER_TOP, grpX, inX, MAIN_X, METER_Y, panelPath, px, r2 } from './geo'
import { T } from './T'

/** The housing's outline, cheeks included. */
const OUTLINE = 'M175 19.6H1825C1846 20 1858 25 1866 37C1874 50 1880 62 1885 80C1905 135 1922 195 1934.5 240C1955 330 1969 420 1981 510C1989 575 1994.5 645 1997 735C1998.5 830 1995.5 900 1991 960C1988 985 1985 997 1980 1008C1975 1017 1962 1019.5 1944 1022L1932 1024H68L56 1022C37 1019.5 24 1017 19 1008C14 997 11 985 8 960C3.5 900 0.5 830 2 735C4.5 645 10 575 18 510C30 420 44 330 64.5 240C77 195 94 135 114 80C119 62 125 50 133 37C141 25 154 20 175 19.6Z'
/** The painted top between the cheeks. */
const EDGE: [number, number][] = [[166, 19.6], [158.6, 32], [152, 62], [143, 112], [128, 205], [110, 316], [98.6, 395], [74, 585], [56, 740], [45.6, 850], [40.6, 919]]
const EDGE_L = EDGE.map((p) => p.join(' ')).join('L')
const DECK = `M${EDGE_L}H${2000 - 40.6}L${[...EDGE].reverse().map(([x, y]) => `${2000 - x} ${y}`).join('L')}Z`
/** Arm rest: its ends curl in over the cheeks. */
const REST = 'M40.5 920H1959.5C1959 948 1955 962 1949 976C1941 992 1933 1003 1932.5 1016C1932.5 1021 1935 1023 1938 1024H62C65 1023 67.5 1021 67.5 1016C67 1003 59 992 51 976C45 962 41 948 40.5 920Z'
const CURL = 'M40.5 912C40.5 948 45 962 51 976C59 992 67 1003 67.5 1016C67.5 1021 65 1023 62 1024'

const DB = (db: number) => r2(FADER_TOP + (1 - faderPos(db)) * (FADER_BOTTOM - FADER_TOP))
const FADER_Y = [10, 5, 0, -5, -10, -20, -30, -40, -50, -60].map(DB).concat(FADER_BOTTOM)
const FADER_LABEL = ['10', '5', '0', '-5', '-10', '-20', '-30', '-40', '-50', '-60', '-∞']
/** The short lines between two printed values (two boxes stand between +5 and −5). */
const BETWEEN = [4, 0, 0, 4, 4, 4, 3, 3, 3, 3]
const SHORT = BETWEEN.flatMap((n, i) => Array.from({ length: n }, (_, j) => r2(FADER_Y[i] + ((FADER_Y[i + 1] - FADER_Y[i]) * (j + 1)) / (n + 1))))

/** The scale round one fader slot. */
function FaderScale({ x }: { x: number }) {
  const at = (y: number, dx: number) => r2(px(x, y) + dx)
  const line = (y: number, a: number, b: number) => `M${at(y, a)} ${y}H${at(y, b)}`
  const box = (y0: number, y1: number) => `M${at(y0, -11.5)} ${y0}H${at(y0, 12)}Q${at(y0, 15)} ${y0} ${at(y0 + 3, 15)} ${y0 + 3}L${at(y1 - 3, 15)} ${y1 - 3}Q${at(y1, 15)} ${y1} ${at(y1, 12)} ${y1}H${at(y1, -12)}Q${at(y1, -15)} ${y1} ${at(y1 - 3, -15)} ${y1 - 3}L${at(y0 + 3, -15)} ${y0 + 3}Q${at(y0, -15)} ${y0} ${at(y0, -11.5)} ${y0}Z`
  return (
    <g>
      <path d={SHORT.map((y) => line(y, -14.8, -6.8) + line(y, 6, 14.8)).join('') + FADER_Y.map((y) => line(y, -13.2, -4.4) + line(y, 5, 14.8)).join('')} className="x32-scale" />
      <path d={box(629.4, 648) + box(653.6, 672.2)} className="x32-scale" />
      {FADER_Y.map((y, i) => <T key={i} x={at(y, -15.4)} y={y} s={i === 10 ? 7 : 5.3} a="end" k={1.22} c="x32-t is-scale">{FADER_LABEL[i]}</T>)}
      <path d={`M${px(x, 596.6)} 596.6L${px(x, 806)} 806`} className="x32-slot-rim" />
      <path d={`M${px(x, 596.6)} 596.6L${px(x, 806)} 806`} className="x32-slot" />
    </g>
  )
}

const METER_LABEL = ['COMP', 'CLIP', '-6', '-12', '-18', '-30', '-60']
/** One strip's printing: key names, the meter's well and scale, the fader. */
function StripPrint({ x, last }: { x: number; last: 'GATE' | 'PRE' }) {
  const m = x - 4.1
  return (
    <g>
      <T x={px(x, 375.6)} y={375.6} s={6.5}>SELECT</T>
      <path d={panelPath(m - 6.6, m + 6.6, 381.4, 439.6, 2.4)} className="x32-well" />
      {[...METER_LABEL, last].map((l, i) => <T key={l} x={r2(px(x, METER_Y[i]) + 7)} y={METER_Y[i]} s={5.9} k={1.1} a="start">{l}</T>)}
      <T x={px(x, 477)} y={477} s={6.4}>SOLO</T>
      <T x={px(x, 557.6)} y={557.6} s={6.4}>MUTE</T>
      <FaderScale x={x} />
    </g>
  )
}

const DARK = (j: number, first: number, pitch: number) => panelPath(first + j * pitch, first + 49.8 + j * pitch, 342.4, 844, 12)
const LIGHT = (j: number, first: number, pitch: number) => panelPath(first + j * pitch, first + 50.6 + j * pitch, 343, 843.4, 12)

const SCREWS: [number, number][] = [
  [180.7, 116], [310, 187.7], [486, 115.7], [703.3, 115.7], [575, 187.7], [733.3, 216.7], [470.7, 310], [694.7, 310], [316.7, 310], [156, 310.7],
  [154, 334], [336.7, 334], [490, 334], [591.7, 334], [642.7, 334], [821.3, 334.3], [1000, 334.3], [995, 115.7], [995, 286.3], [886, 216.7],
  [916.7, 46], [998.3, 46], [960, 90], [1061, 334.3], [1214, 334], [1367, 334], [1536.7, 334], [1611.7, 332.3], [133, 497], [103, 736],
  [403.5, 442.5], [610, 442.5], [816, 442.5], [1033.3, 442.7], [1295.3, 442.7], [1510, 461], [1062.3, 497.3], [1065, 736],
  [234, 569.3], [392.5, 569.3], [551, 569.3], [656, 569.3], [815, 569.3], [974, 569.3], [1142.3, 569.7], [1301.7, 569.7], [1460.5, 569.7],
  [201, 874], [366, 874], [531.5, 874], [642, 874], [807, 874], [972, 874], [1148.5, 874], [1314, 874], [1479, 874], [1580, 874.4],
  [1840, 364], [1727.8, 471.4], [1667.8, 561.7], [1807.5, 561.7], [1872.8, 625.6], [1610.6, 657.2], [1613.3, 690.6], [1718, 690.6], [1677.8, 825],
  [1642, 126], [1660, 310], [1816.7, 176], [1830.5, 286],
]

function Screw({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <ellipse rx={5.4} ry={4.9} className="x32-screw-seat" />
      <ellipse rx={4.5} ry={4} cy={0.3} fill="url(#x32-screw)" />
      <path d="M-2.3 -1.5L2.3 1.7M-2 1.8L2.2 -1.4" className="x32-screw-slot" />
    </g>
  )
}

/** The dark lettering on a grey-green field that names each VIEW key. */
function ViewTag({ x, y }: { x: number; y: number }) {
  return (
    <g>
      <rect x={x - 10.4} y={y - 3.4} width={20.8} height={6.8} rx={2.2} className="x32-tag" />
      <T x={x} y={y} s={6.2} k={1.25} c="x32-t is-dark">VIEW</T>
    </g>
  )
}

/** The scale of the turning pots beside the display (MONITOR, PHONES, TALK LEVEL). */
function PotScale({ x, y }: { x: number; y: number }) {
  return (
    <g>
      {Array.from({ length: 12 }, (_, i) => {
        const t = ((-146 + (i * 292) / 11) * Math.PI) / 180
        const [s, c] = [Math.sin(t), -Math.cos(t)]
        return i === 0 || i === 11
          ? <path key={i} d={`M${r2(x + s * 16)} ${r2(y + c * 16)}L${r2(x + s * 19.4)} ${r2(y + c * 19.4)}`} className="x32-pot-end" />
          : <circle key={i} cx={r2(x + s * 21)} cy={r2(y + c * 20)} r={1.5} className="x32-pot-dot" />
      })}
      <T x={x - 12.3} y={y + 20} s={6}>MIN</T>
      <T x={x + 16.4} y={y + 20} s={6}>MAX</T>
    </g>
  )
}

/** A panel XLR seen from above. */
function Xlr({ x, y, pins, r }: { x: number; y: number; pins: [number, number][]; r: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <ellipse rx={r + 0.6} ry={r * 0.86 + 1} cy={0.8} fill="#0d0d0d" />
      <ellipse rx={r} ry={r * 0.86} fill="url(#x32-xlr)" />
      <ellipse rx={r * 0.88} ry={r * 0.75} cy={-0.4} fill="#070707" />
      <ellipse rx={r * 0.73} ry={r * 0.61} cy={0.8} fill="url(#x32-xlr-core)" />
      {pins.map(([a, b], i) => <ellipse key={i} cx={a} cy={b} rx={2.4} ry={1.9} fill="#050505" />)}
    </g>
  )
}

const HeadPhones = ({ x, y, turned }: { x: number; y: number; turned?: boolean }) => (
  <g transform={`translate(${x} ${y})`}>
    <path d="M-7.6 3.4C-8.4 -2.6 -5 -6.2 0 -6.2C5 -6.2 8.4 -2.6 7.6 3.4" fill="none" className="x32-phones" />
    <path d="M-8.9 0.6L-5.3 0.2L-4.2 5.4L-7 6.6Q-9.6 4.6 -8.9 0.6ZM8.9 0.6L5.3 0.2L4.2 5.4L7 6.6Q9.6 4.6 8.9 0.6Z" className="x32-print-fill" />
    <path d={turned ? 'M12.5 -3.2L19.5 0.2L12.5 3.6Z' : 'M-12.5 -3.2L-19.5 0.2L-12.5 3.6Z'} className="x32-print-fill" />
  </g>
)

/** The EQ types down their window (UM p6), as printed: HCUT, HSHV, VEQ, PEQ, LSHV, LCUT. */
export const EQ_LAMPS = [
  { t: 'HCUT', y: 155.4, d: 'M-6 -2H0Q3 -2 6 3' }, { t: 'HSHV', y: 164.6, d: 'M-6 -2.4H-2L2 2.4H6' }, { t: 'VEQ', y: 184, d: 'M-6.6 4H-4C-2 4 -2 -3.6 0 -3.6C2 -3.6 2 4 4 4H6.6' },
  { t: 'PEQ', y: 193.2, d: 'M-6.6 3H-4.6C-2 3 -2 -2.6 0 -2.6C2 -2.6 2 3 4.6 3H6.6' }, { t: 'LSHV', y: 213.4, d: 'M-6 2.4H-2L2 -2.4H6' }, { t: 'LCUT', y: 221.6, d: 'M-6 3Q-3 -2 0 -2H6' },
] as const
export const eqLampX = (y: number) => r2(483 - (y - 152) * 0.066)

function Defs() {
  return (
    <defs>
      <linearGradient id="x32-deck" x1="0" y1="19" x2="0" y2="919" gradientUnits="userSpaceOnUse">
        <stop offset="0" stopColor="#5a5857" /><stop offset=".004" stopColor="#4c4a4a" /><stop offset=".009" stopColor="#4b4949" /><stop offset=".013" stopColor="#737271" /><stop offset=".016" stopColor="#6c6a69" /><stop offset=".02" stopColor="#4e4c4b" />
        <stop offset=".3" stopColor="#4f4d4c" /><stop offset=".62" stopColor="#545251" /><stop offset=".85" stopColor="#5e5c5b" /><stop offset=".975" stopColor="#656362" /><stop offset=".992" stopColor="#6b6968" /><stop offset=".997" stopColor="#474645" /><stop offset="1" stopColor="#2a2a29" />
      </linearGradient>
      {/* the light falls a little warmer right of the middle */}
      <linearGradient id="x32-warm" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#6a5a56" stopOpacity="0" /><stop offset=".42" stopColor="#7a6a66" stopOpacity=".16" /><stop offset=".7" stopColor="#76706c" stopOpacity=".12" /><stop offset="1" stopColor="#76706c" stopOpacity=".1" /></linearGradient>
      <linearGradient id="x32-rest" x1="0" y1="920" x2="0" y2="1024" gradientUnits="userSpaceOnUse">
        <stop offset="0" stopColor="#0c0c0c" /><stop offset=".02" stopColor="#30302f" /><stop offset=".045" stopColor="#4a4a49" /><stop offset=".31" stopColor="#4e4d4c" /><stop offset=".345" stopColor="#686766" /><stop offset=".385" stopColor="#6d6c6b" /><stop offset=".43" stopColor="#4a4a49" /><stop offset=".49" stopColor="#2e2e2d" /><stop offset=".53" stopColor="#232322" /><stop offset=".575" stopColor="#252524" />
        <stop offset=".62" stopColor="#3a3a39" /><stop offset=".67" stopColor="#3a3a39" /><stop offset=".735" stopColor="#252524" /><stop offset=".87" stopColor="#232322" /><stop offset=".96" stopColor="#2e2e2d" /><stop offset="1" stopColor="#171716" />
      </linearGradient>
      <linearGradient id="x32-cheek-l" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#474746" /><stop offset=".12" stopColor="#262625" /><stop offset=".5" stopColor="#1f1f1f" /><stop offset="1" stopColor="#262625" /></linearGradient>
      <linearGradient id="x32-field" x1="0" y1="40" x2="0" y2="844" gradientUnits="userSpaceOnUse"><stop offset="0" stopColor="#2b2b2a" /><stop offset=".35" stopColor="#292928" /><stop offset=".75" stopColor="#333332" /><stop offset="1" stopColor="#3a3a39" /></linearGradient>
      <linearGradient id="x32-light" x1="0" y1="343" x2="0" y2="844" gradientUnits="userSpaceOnUse"><stop offset="0" stopColor="#4f4c4c" /><stop offset=".4" stopColor="#524f4f" /><stop offset=".8" stopColor="#5a5857" /><stop offset="1" stopColor="#605e5d" /></linearGradient>
      <radialGradient id="x32-screw"><stop offset="0" stopColor="#3f3e3d" /><stop offset=".7" stopColor="#343332" /><stop offset="1" stopColor="#1d1d1c" /></radialGradient>
      <linearGradient id="x32-pod-face" x1="0" y1="2" x2="0" y2="313" gradientUnits="userSpaceOnUse"><stop offset="0" stopColor="#4c4c4b" /><stop offset=".02" stopColor="#404040" /><stop offset=".65" stopColor="#444443" /><stop offset=".8" stopColor="#40403f" /><stop offset=".94" stopColor="#4a4a49" /><stop offset=".975" stopColor="#5a5958" /><stop offset="1" stopColor="#3b3b3a" /></linearGradient>
      <linearGradient id="x32-pod-side" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#333332" /><stop offset=".12" stopColor="#1a1a1a" /><stop offset="1" stopColor="#141413" /></linearGradient>
      <linearGradient id="x32-recess" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#0f0f0f" /><stop offset=".08" stopColor="#1d1d1d" /><stop offset="1" stopColor="#262625" /></linearGradient>
      <radialGradient id="x32-xlr" cx=".5" cy=".3" r=".75"><stop offset="0" stopColor="#3d3d3c" /><stop offset=".8" stopColor="#1d1d1d" /><stop offset="1" stopColor="#3b3b3a" /></radialGradient>
      <radialGradient id="x32-xlr-core"><stop offset="0" stopColor="#383837" /><stop offset="1" stopColor="#242423" /></radialGradient>
      <linearGradient id="x32-pad" x1="0" y1="684" x2="0" y2="930" gradientUnits="userSpaceOnUse"><stop offset="0" stopColor="#2f2f2e" /><stop offset=".08" stopColor="#373736" /><stop offset="1" stopColor="#3f3f3e" /></linearGradient>
      <pattern id="x32-dots" width="5.6" height="6.72" patternUnits="userSpaceOnUse" patternTransform="matrix(1,0,.121,1,-82,2)"><ellipse cx="2.8" cy="3.3" rx="1.35" ry="1.05" fill="#292928" /><path d="M1.6 4.3Q2.8 5.1 4 4.3" stroke="#4b4b4a" strokeWidth=".5" fill="none" /></pattern>
      <linearGradient id="x32-lipped" x1="0" y1="925" x2="0" y2="992" gradientUnits="userSpaceOnUse"><stop offset="0" stopColor="#1a1a19" /><stop offset=".5" stopColor="#2f2f2e" /><stop offset=".62" stopColor="#232322" /><stop offset="1" stopColor="#1b1b1a" /></linearGradient>
      <linearGradient id="x32-scoop" x1="0" y1="932" x2="0" y2="962" gradientUnits="userSpaceOnUse"><stop offset="0" stopColor="#3c3c3b" /><stop offset=".7" stopColor="#424241" /><stop offset="1" stopColor="#50504f" /></linearGradient>
      {/* fine grain of the paint */}
      <pattern id="x32-grain" width="53" height="47" patternUnits="userSpaceOnUse">
        {Array.from({ length: 420 }, (_, i) => <rect key={i} x={r2((i * 17.31 + ((i * i) % 97) * 0.31) % 52)} y={r2((i * 23.77 + i * i * 0.113) % 46)} width={1} height={0.8} fill={i % 3 ? '#000' : '#fff'} opacity={r2(0.02 + ((i * 7) % 5) * 0.008)} />)}
      </pattern>
      <filter id="x32-soft" x="-10%" y="-10%" width="120%" height="130%"><feGaussianBlur stdDeviation="5" /></filter>
      <filter id="x32-soft2" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="2.2" /></filter>
    </defs>
  )
}

/** Side cheeks: a rounded edge that catches the light, a flat inside, and a foot under the arm rest. */
function Cheek({ right }: { right?: boolean }) {
  return (
    <g transform={right ? 'matrix(-1,0,0,1,2000,0)' : undefined}>
      <path d={`M175 19.6C154 20 141 25 133 37C125 50 119 62 114 80C94 135 77 195 64.5 240C44 330 30 420 18 510C10 575 4.5 645 2 735C0.5 830 3.5 900 8 960C11 985 14 997 19 1008C24 1017 37 1019.5 56 1022L68 1024L${[...EDGE].reverse().map((p) => p.join(' ')).join('L')}Z`} fill="url(#x32-cheek-l)" />
      {/* the light on the round edge */}
      <path d="M150 27C134 40 126 66 119 86C99 141 82 200 69.5 245C49 335 35 424 23 513C15 578 9.5 648 7 737C5.6 832 8.4 900 13 958" fill="none" stroke="#4a4a49" strokeWidth={5} opacity={0.75} filter="url(#x32-soft2)" />
      <path d={`M${EDGE_L}`} fill="none" stroke="#0f0f0f" strokeWidth={2.4} />
      <path d="M22 905H37" stroke="#4a4a49" strokeWidth={9} opacity={0.35} filter="url(#x32-soft2)" />
      <path d="M21 961C28 957 40 957 47 962L58 990C50 1000 36 1010 24 1007C17 995 14 975 21 961Z" fill="#383837" opacity={0.55} filter="url(#x32-soft2)" />
    </g>
  )
}

/** The pod that carries the display, the meters and their keys. */
function Pod() {
  return (
    <g>
      <path d="M1026 40L1018 290Q1017 336 1046 336H1618Q1640 336 1637 300L1610 40Z" fill="#000" opacity={0.5} filter="url(#x32-soft)" />
      <path d="M1066 1.2H1572C1590 1.6 1599 12 1600 28C1602 60 1610 90 1617 120C1624 170 1627 230 1630.5 285C1632 312 1622 324 1604 324H1052C1034 324 1025 312 1026.5 285C1028 230 1023 170 1022 120C1022 90 1026 60 1032 28C1036 12 1046 1.6 1066 1.2Z" fill="url(#x32-pod-side)" />
      <path d="M1068 1.6H1570C1584 2 1594 12 1596 28C1599 60 1601.6 90 1604.6 120L1621 282C1623 304 1616 312.6 1602 312.6H1050C1036 312.6 1030 304 1032 282L1040.6 120C1041.4 90 1041.6 60 1043.4 28C1044.6 12 1054 2 1068 1.6Z" fill="url(#x32-pod-face)" />
      <path d="M1044 28C1045 12 1055 2.6 1068 2.4H1570C1583 2.8 1592 11 1595 26" fill="none" stroke="#5a5958" strokeWidth={1} opacity={0.8} />
      <path d="M1032.6 286C1032 303 1038 311.6 1050 311.6H1602C1615 311.6 1621.4 303 1620.6 286" fill="none" stroke="#666564" strokeWidth={1.2} opacity={0.8} />
      {/* the recess of the glass */}
      <path d="M1082 13.4H1498Q1508.6 13.4 1509 24L1515 190Q1515.6 203.4 1503 203.4H1084Q1071.6 203.4 1072 191L1070.4 26Q1070.4 13.4 1082 13.4Z" fill="url(#x32-recess)" />
      <path d="M1072 191Q1071.6 203.4 1084 203.4H1503Q1515.6 203.4 1515 190" fill="none" stroke="#565554" strokeWidth={0.9} />
      <path d="M1081 30H1497L1504 197H1083Z" fill="#212120" />
      <path d="M1389 33L1395.4 195" stroke="#4a4a49" strokeWidth={0.8} />
      {/* turning marks above the encoders */}
      {[0, 1, 2, 3, 4, 5].map((i) => <path key={i} d={`M${r2(1109.5 + i * 54.8)} 207.5V222`} stroke="#141413" strokeWidth={2} />)}
      {['CLIP', '-1', '-2', '-3', '-4', '-6', '-8', '-10', '-12', '-15', '-18', '-21', '-24', '-27', '-30', '-33', '-36', '-39', '-42', '-45', '-48', '-51', '-54', '-57'].map((l, i) => (
        <T key={l} x={r2(1434.8 + i * 0.27)} y={r2(45.2 + i * 5.77)} s={i ? 6.1 : 5.6} k={i ? 1.05 : 1}>{l}</T>
      ))}
      <T x={1425.4} y={186.6} s={6.6}>M/C</T>
      <T x={1425.4} y={193} s={6.6}>SOLO</T>
      <T x={1457} y={186.6} s={6.6}>L</T>
      <T x={1475.6} y={186.6} s={6.6}>R</T>
      <T x={1453} y={243.6} s={7.4}>LAYER</T>
      <T x={1553.8} y={224.7} s={7.4}>PAGE SELECT</T>
      <T x={1538.4} y={262.2} s={6.4}>NO</T>
      <T x={1574.4} y={262.2} s={6.4}>YES</T>
      <path d="M1055.2 289.2Q1052.4 293 1055.2 296.8M1063.2 289V297M1071.2 289.2Q1074 293 1071.2 296.8" fill="none" stroke="#0f0f0f" strokeWidth={2.2} strokeLinecap="round" />
      <T x={1085} y={293} s={6.6}>MIC</T>
    </g>
  )
}

/** The black tray with the rubber pad and the embossed logo. */
function PalmRest() {
  return (
    <g>
      <path d="M1752 673.4H1880C1893 673.4 1898 680 1900 694L1930 936C1932 965 1905 991.5 1845 991.5C1790 991.5 1762 962 1760 936L1735.4 692C1735 680 1741 673.4 1752 673.4Z" fill="#141413" />
      <path d="M1753 674.6H1879C1890 674.6 1896 682 1898 694" fill="none" stroke="#3b3b3a" strokeWidth={1.2} />
      {/* its front lip hangs over the arm rest, a scoop for the hand in it */}
      <path d="M1770 928C1762 934 1761 944 1764 951C1776 978 1802 991 1845 991C1896 991 1927 968 1929.4 940C1929.6 932 1926 928 1921 926Z" fill="url(#x32-lipped)" />
      <path d="M1792 932C1803 934 1808 944 1812 951C1818 959 1830 961 1852 961C1876 961 1888 957 1894 948C1898 940 1902 933 1912 931Z" fill="url(#x32-scoop)" />
      <path d="M1794 933C1804 935 1809 946 1813 952.6C1819 960.6 1830 962.4 1852 962.4C1877 962.4 1889 958.4 1895 949.4C1899 941 1903 934 1911 932" fill="none" stroke="#575655" strokeWidth={1.2} opacity={0.8} />
      <path d="M1759 684.4H1880Q1891.6 684.4 1893 696L1921.6 920Q1922.4 929.6 1912 932.6H1782Q1770.6 929.6 1769.4 919L1747 696Q1747 684.4 1759 684.4Z" fill="url(#x32-pad)" />
      <path d="M1759 688H1880Q1888 688 1889.4 697L1917.6 918Q1918 926 1911 928.6H1783Q1773.8 926 1773 917L1751 697Q1751 688 1759 688Z" fill="url(#x32-dots)" />
      <path d="M1768.6 917L1747.6 698Q1747 685 1759 685H1880Q1891.6 685 1893 698L1921 917" fill="none" stroke="#070707" strokeWidth={3} opacity={0.8} />
      {/* no dots under the logo */}
      <path d="M1826 760L1786 832L1772 838L1775 856L1900 853L1895 832L1880 826L1832 760Z" fill="#3a3a39" />
      <g transform="matrix(1.44,0,.21,1.63,1449,694)">
        <path d={BEHRINGER_TOP} className="x32-emboss-light" transform="translate(.4 .5)" />
        <path d={BEHRINGER_TOP} className="x32-emboss" />
      </g>
    </g>
  )
}

/** Names of the sections and of everything in them. */
function Printing() {
  const t = (x: number, y: number, l: string, s?: number, c?: string) => <T key={`${l}${x}`} x={x} y={y} s={s ?? 6.6} c={c}>{l}</T>
  const title = (x: number, y: number, l: string) => <T key={l} x={x} y={y} s={7.7} k={1.24} c="x32-t is-title">{l}</T>
  return (
    <g>
      {title(319, 108.7, 'CONFIG / PREAMP')}{title(239.6, 219.7, 'GATE')}{title(374.7, 219.7, 'DYNAMICS')}{title(600.7, 108.7, 'EQUALIZER')}
      {title(824.3, 108.7, 'BUS SENDS')}{title(957.3, 108.7, 'MAIN BUS')}{title(957.7, 45.8, 'USB RECORDER')}{title(1666, 45.8, 'MONITOR')}
      {title(1774.5, 96.8, 'TALKBACK')}{title(1714.7, 348, 'SCENES')}{title(1722.2, 413.9, 'ASSIGN')}{title(1665.3, 683.7, 'MUTE GROUPS')}

      {t(245.3, 168, 'GAIN')}{t(312, 174.7, 'LEVEL / dB')}{t(380, 168, 'FREQUENCY')}{t(215.7, 203, '48V')}{t(376.3, 203, 'LOW CUT')}
      <circle cx={267} cy={203.8} r={2.7} className="x32-print-line" /><path d="M264.4 207.6L269.8 200" className="x32-print-line" />
      {['CLIP', '-3', '-6', '-9', '-12', '-18', '-30', 'SIG'].map((l, i) => <T key={l} x={r2((i ? 327.6 : 328.4) - i * 0.5)} y={[120, 128.3, 133.3, 138.7, 144, 149.2, 154.5, 163][i]} s={5.9} k={1.1} a="start">{l}</T>)}
      <path d={panelPath(286, 299.2, 114.6, 167.6, 2.4)} className="x32-well" />
      {t(349.3, 141.8, '35', 5.6, 'x32-t is-dim')}{t(360.7, 123.4, '55', 5.6, 'x32-t is-dim')}{t(409, 123.4, '140', 5.6, 'x32-t is-dim')}{t(417.7, 141.8, '230', 5.6, 'x32-t is-dim')}

      {t(232.3, 281, 'THRESHOLD')}{t(369.3, 281, 'THRESHOLD')}{t(300, 287.7, 'GR / dB')}{t(228.3, 317.2, 'GATE / DUCKER')}{t(366, 317.2, 'COMP / EXP')}{t(283, 276, 'GATE')}
      <T x={316.8} y={231} s={6.2} k={1.1} a="start">COMP</T>
      {['2', '4', '6', '10', '18', '30'].map((l, i) => <T key={l} x={r2(320 - i * 0.55)} y={r2(240 + i * 5.42)} s={5.9} k={1.1} a="end">{l}</T>)}
      <path d={panelPath(284.6, 298.6, 226.4, 280.6, 2.4)} className="x32-well" />

      {/* EQUALIZER: the lines that tie its controls together */}
      <path transform="translate(150 30) scale(.33333)" className="x32-ties" d="M920 335H1073Q1091 335 1090 353L1085 440M895 618H1053Q1071 618 1072 600L1077 505M1200 335H1155Q1138 335 1137 352L1131 440M1363 335H1421Q1439 335 1438 353L1434 430M1124 505L1122 534Q1121 552 1137 552H1148Q1164 552 1164 575M1421 628L1419 652Q1418 670 1401 670H1240M1612 392H1585Q1570 392 1569 408L1568 434M1565 463L1564 490Q1564 505 1579 505H1608M1604 618H1575Q1560 618 1559 634L1558 660M1556 690L1554 718Q1554 733 1569 733H1598" />
      <path d={panelPath(460.4, 478.4, 149.6, 226.4, 2.4)} className="x32-well" />
      {EQ_LAMPS.map((e) => (
        <g key={e.t}>
          <path d={e.d} transform={`translate(${eqLampX(e.y)} ${e.y})`} className="x32-eqlamp" />
          <T x={r2(471.4 - (e.y - 152) * 0.066)} y={e.y} s={6.2} k={1.1} a="end">{e.t}</T>
        </g>
      ))}
      {t(545.7, 188.4, 'MODE', 6.4)}{t(575.7, 168.2, 'Q')}{t(623.7, 234.2, 'FREQ')}{t(533.3, 281.2, 'GAIN')}{t(530.7, 317.2, 'EQUALIZER')}
      <T x={719.6} y={160.8} s={6.4} a="start">HIGH</T>
      <T x={718} y={195.2} s={6.4} a="start">HIGH</T><T x={718} y={201} s={6.4} a="start">MID</T>
      <T x={716.6} y={233} s={6.4} a="start">LOW</T><T x={716.6} y={238.8} s={6.4} a="start">MID</T>
      <T x={715} y={274.4} s={6.4} a="start">LOW</T>
      {t(672.3, 179.4, 'HIGH 2', 6.4)}{t(668.7, 255.1, 'LOW 2', 6.4)}
      {t(593.3, 216.8, '40', 5.6, 'x32-t is-dim')}{t(593.3, 196.8, '120', 5.6, 'x32-t is-dim')}{t(608.6, 182.4, '350', 5.6, 'x32-t is-dim')}{t(639.3, 182.4, '1k', 5.6, 'x32-t is-dim')}{t(659, 196.8, '3k3', 5.6, 'x32-t is-dim')}{t(657.7, 216.8, '10k', 5.6, 'x32-t is-dim')}

      {t(822, 141.7, '1')}{t(820.7, 191.7, '2')}{t(819.3, 242.3, '3')}{t(818, 294, '4')}
      {t(877.3, 160.7, '1–4', 6.4)}{t(877.3, 198, '5–8', 6.4)}{t(878, 236, '9–12', 6.4)}{t(879, 274.3, '13–16', 6.4)}
      {t(956.3, 168.3, 'LEVEL')}{t(956.7, 203, 'MONO BUS')}{t(956, 270, 'PAN / BAL')}{t(956, 306.2, 'STEREO BUS')}

      {/* USB RECORDER */}
      <rect x={912.8} y={54} width={34} height={15.6} rx={2.4} fill="#c9c6c0" />
      <path d="M916.4 58H943.2L944 65.8H915.8Z" fill="#0c0c0c" />
      <path d="M920 61.4H939.6V65H920Z" fill="#2c2b2b" />
      <T x={949.6} y={60} s={5.9} a="start" k={1.1}>DATA /</T><T x={949.6} y={65} s={5.9} a="start" k={1.1}>AUDIO</T>
      <path d="M921 75.6H938M926 75.6L929 72.8H932.4M928.6 75.6L931.6 78.4H934.4" fill="none" className="x32-print-line" />
      <circle cx={920.8} cy={75.6} r={1.9} className="x32-print-fill" /><path d="M937.4 73.8L941 75.6L937.4 77.4Z" className="x32-print-fill" /><circle cx={933} cy={72.8} r={1.2} className="x32-print-fill" /><rect x={934} y={77.2} width={2.3} height={2.3} className="x32-print-fill" />
      <rect x={912.6} y={86.4} width={12.6} height={8.8} rx={1.6} className="x32-well" />
      {t(938, 90.8, 'ACCESS', 6)}

      {/* MONITOR, TALKBACK */}
      <PotScale x={1674} y={125.6} /><PotScale x={1680.6} y={191.2} /><PotScale x={1786.2} y={191.2} />
      {t(1676.7, 152.6, 'MONITOR LEVEL')}{t(1683.5, 218, 'PHONES LEVEL')}<T x={1684.2} y={224} s={5.8} k={1.1}>(JACKS IN SIDE CAPS)</T>
      {t(1688.5, 267.6, 'MONO')}{t(1692.5, 306.3, 'DIM')}
      {t(1802.7, 53.3, 'LAMP')}<T x={1797.8} y={66.8} s={6.2} a="start" k={1.05}>12 V</T><T x={1799} y={72.2} s={6.2} a="start" k={1.05}>5 W</T>
      <path d="M1811.4 66H1816.6M1811.4 67.8H1812.8M1813.4 67.8H1814.8M1815.4 67.8H1816.6" className="x32-print-line is-thin" />
      {t(1781.2, 152.6, 'EXT MIC')}{t(1789.2, 218, 'TALK LEVEL')}{t(1795, 267.6, 'TALK A')}{t(1799.7, 306.3, 'TALK B')}
      <rect x={1760} y={36.8} width={21} height={9} rx={4.4} fill="#d9d6cf" /><rect x={1766.4} y={44.6} width={8.6} height={9} fill="#d9d6cf" />
      <T x={1770.5} y={41.4} s={6.2} k={1.1} c="x32-t is-push">PUSH</T>
      <Xlr x={1771} y={67.4} r={22.4} pins={[[-8.6, -1.6], [10.2, 0.4], [-2.8, 4.8], [6.8, 6.6]]} />
      <path d="M1759.4 52.6Q1764 49.8 1770.6 49.4M1776 49.6Q1780 50.6 1782 52.6" fill="none" stroke="#d9d6cf" strokeWidth={1} />
      <Xlr x={1779.2} y={126} r={25} pins={[[-7.4, -1], [9.8, -1], [1.8, 5.8]]} />
      {[[1749.2, 51.8], [1794.5, 84.2], [1756.5, 105.5], [1800.7, 145]].map(([x, y]) => <Screw key={x} x={x} y={y} />)}

      {/* DAW REMOTE, layers */}
      <path d="M163.4 359H197.6L199.6 361L194.4 396Q194 397.6 192.4 397.6H159.4Q157.8 397.6 158 396L161.6 361Z" className="x32-tag" />
      <T x={177.2} y={387} s={6.6} c="x32-t is-dark">DAW</T><T x={176.3} y={392.8} s={6.6} c="x32-t is-dark">REMOTE</T>
      {t(155, 569.6, 'CH 1–16')}{t(149.2, 618, 'CH 17–32')}{t(143.3, 667, 'AUX IN / USB')}{t(143, 673.3, 'FX RETURNS')}{t(137.2, 716.8, 'BUS MASTER')}
      {t(1061.7, 387.3, 'SENDS')}{t(1061.7, 392.9, 'ON FADER')}{t(1063.3, 569.4, 'GROUP')}{t(1063.6, 575.8, 'DCA 1–8')}{t(1063.8, 617.8, 'BUS 1–8')}{t(1064.3, 667, 'BUS 9–16')}{t(1065, 717, 'MATRIX 1–6')}{t(1065, 723, 'MAIN C')}

      {/* MAIN */}
      {t(1539.7, 375.6, 'SELECT', 6.5)}{t(1545.3, 439.8, 'CLEAR SOLO')}{t(1548.3, 477, 'SOLO', 6.4)}{t(1554.7, 557.6, 'MUTE', 6.4)}
      <rect x={1531} y={381.6} width={12} height={10.4} rx={2} className="x32-well" />
      <T x={1547.4} y={386.8} s={5.9} k={1.1} a="start">COMP</T>
      <FaderScale x={MAIN_X} />
      <rect x={1561.2} y={828.6} width={31.6} height={10.8} rx={2.6} className="x32-tag" />
      <T x={1577} y={834} s={8.8} k={1.2} c="x32-t is-dark">MAIN</T>

      {/* SCENES, ASSIGN, MUTE GROUPS */}
      {t(1617.2, 393, 'PREV')}{t(1665.8, 393, 'NEXT')}{t(1719.4, 393, 'UNDO')}{t(1787.8, 393, 'GO')}
      <path d="M1764.6 358.4H1803.6Q1806 358.4 1806.2 360.6L1808.8 386.6Q1809 388.8 1806.8 388.8H1767.6Q1765.6 388.8 1765.4 386.6L1762.6 360.6Q1762.6 358.4 1764.6 358.4Z" className="x32-ties is-frame" />
      {[1624.4, 1693.9, 1763, 1831.7].map((x, i) => (
        <g key={x}>
          {t(x, 475.4, String(i + 1))}
          <T x={r2(1601 + i * 68.9)} y={489.6} s={6} a="end" k={1.05}>{i + 1}</T><T x={r2(1602 + i * 68.9)} y={499.2} s={6} a="end" k={1.05}>{i + 5}</T><T x={r2(1602.6 + i * 68.9)} y={504.2} s={6} a="end" k={1.05}>{i + 9}</T>
          {t(1632.6 + i * 69.8, 557.6, String(i + 5))}{t(1636.4 + i * 70.3, 599.8, String(i + 9))}
        </g>
      ))}
      {t(1638.3, 625.8, 'SET')}{t(1675.8, 644.8, 'A')}{t(1746.4, 644.8, 'B')}{t(1817, 644.8, 'C')}
      <path d="M1646.8 625.6H1660.2M1687.8 625.6H1730.6M1758.4 625.6H1801.4" className="x32-ties is-set" />
      {[[1643.2, 733], [1695.8, 733], [1647, 773.6], [1700, 773.6], [1650.6, 814.6], [1703.8, 814.6]].map(([x, y], i) => t(x, y, String(i + 1)))}

      {[[425.7, 183.7], [278.7, 297.3], [415.7, 297.3], [721.7, 297.3], [875.7, 297.2], [995.3, 297.2], [995.3, 73.4], [1724.5, 297.1], [1831.5, 297.1], [1841.4, 375.8], [1874.2, 642.2]].map(([x, y]) => <ViewTag key={`${x} ${y}`} x={x} y={y} />)}
      <HeadPhones x={183.4} y={333} /><HeadPhones x={1836} y={332.4} turned />
    </g>
  )
}

export const Body = memo(function Body() {
  return (
    <svg className="x32-art" width={X32_CANVAS.width} height={X32_CANVAS.height} viewBox={`0 0 ${X32_CANVAS.width} ${X32_CANVAS.height}`} aria-hidden="true">
      <Defs />
      <path d={OUTLINE} fill="#1f1f1f" />
      <Cheek /><Cheek right />
      <path d={DECK} fill="url(#x32-deck)" />
      <path d={DECK} fill="url(#x32-warm)" />
      {/* the vents along the back edge */}
      <path d="M264 23.3H892M1604 23.3H1738" stroke="#0e0e0e" strokeWidth={3.4} strokeLinecap="round" strokeDasharray="2 13.7" />
      <path d="M272 20.6H892M1612 20.6H1738" stroke="#1a1a1a" strokeWidth={1.8} strokeLinecap="round" strokeDasharray="2 13.7" />
      <path d={REST} fill="url(#x32-rest)" />
      <path d={CURL} fill="none" stroke="#0a0a0a" strokeWidth={1.6} />
      <path d={CURL} fill="none" stroke="#0a0a0a" strokeWidth={1.6} transform="matrix(-1,0,0,1,2000,0)" />
      <path d={DECK} fill="url(#x32-grain)" /><path d="M50 924H1950V953H50Z" fill="url(#x32-grain)" />

      <g className="x32-fields">
        <path d={panelPath(157.8, 427.2, 102.8, 209.2)} />
        <path d={`M${px(157.8, 214) + 10} 214H298Q303.6 214 305 219Q307 223.4 309.6 219Q312 214 317 214H${px(427.4, 214) - 10}Q${px(427.4, 214)} 214 ${px(427.4, 224)} 224L${px(427.4, 313.6)} 313.6Q${px(427.4, 323.6)} 323.6 ${px(427.4, 323.6) - 10} 323.6H306Q300.6 323.6 299.6 319Q297.4 311.6 294 319Q292 323.6 286.6 323.6H${px(157.8, 323.6) + 10}Q${px(157.8, 323.6)} 323.6 ${px(157.8, 313.6)} 313.6L${px(157.8, 224)} 224Q${px(157.8, 214)} 214 ${px(157.8, 214) + 10} 214Z`} />
        <path d={panelPath(434.6, 735.4, 102.8, 323.6)} />
        <path d={panelPath(743, 891.2, 102.8, 323.6)} />
        <path d={panelPath(898.4, 1012.6, 102.8, 323.6)} />
        <path d={panelPath(899.2, 1012.4, 40.4, 98.8, 8)} />
        <path d={panelPath(1646.6, 1747.8, 40.4, 323.6)} />
        <path d={panelPath(1755.4, 1855.4, 40.4, 323.6)} />
        <path d={panelPath(1575.4, 1855.8, 341.8, 403, 11)} />
        <path d={panelPath(1575.4, 1856.4, 407.8, 671.6, 11)} />
        <path d={panelPath(1575, 1693.2, 676.6, 844, 11)} />
        <path d={panelPath(160, 200.8, 342.4, 844, 11)} />
        <path d={panelPath(1041.6, 1081.5, 342.4, 844, 11)} />
        <path d={panelPath(1509, 1568.6, 342.4, 844, 11)} />
        {Array.from({ length: 8 }, (_, j) => <path key={j} d={DARK(j, 257.8, 102.54)} />)}
        {Array.from({ length: 4 }, (_, j) => <path key={j} d={DARK(j, 1138.6, 102.44)} />)}
      </g>
      <g className="x32-lights">
        {Array.from({ length: 8 }, (_, j) => <path key={j} d={LIGHT(j, 206.6, 102.54)} />)}
        {Array.from({ length: 4 }, (_, j) => <path key={j} d={LIGHT(j, 1087.4, 102.44)} />)}
      </g>
      {SCREWS.map(([x, y]) => <Screw key={`${x} ${y}`} x={x} y={y} />)}

      <path d={BEHRINGER_TOP} className="x32-logo-fill" />
      <path d={X32_TOP} className="x32-logo-fill" />
      <T x={641.6} y={73} s={6.2} k={1.36} c="x32-t is-powered">POWERED BY</T>
      <circle cx={675.2} cy={72.3} r={2.5} fill="none" stroke="#8b8883" strokeWidth={1.9} />
      <path d="M681.4 75V71Q681.4 69.6 683 69.6H686.6V75M686.6 69.6H690Q691.6 69.6 691.6 71V75M694.6 69.6V75M697.8 69.6H703.6Q705.2 69.6 705.2 71.2V73.4Q705.2 75 703.6 75H697.8ZM708 75V71Q708 69.6 709.6 69.6H711.6Q713 69.6 713 71V75M708 72.8H713M719.6 69.6H716.4Q715.4 69.6 715.4 71Q715.4 72.2 716.4 72.2H718.6Q719.6 72.2 719.6 73.6Q719.6 75 718.6 75H715.4" fill="none" stroke="#8b8883" strokeWidth={1.25} />

      <Printing />
      {Array.from({ length: 16 }, (_, i) => <StripPrint key={i} x={inX(i)} last="GATE" />)}
      {Array.from({ length: 8 }, (_, i) => <StripPrint key={i} x={grpX(i)} last="PRE" />)}
      <Pod />
      <PalmRest />
    </svg>
  )
})

