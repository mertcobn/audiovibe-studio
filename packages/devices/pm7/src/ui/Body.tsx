// The PM7's fixed parts, drawn 1:1 over the front photo (geo.ts): shell with the arm rest, the three bays'
// lanes and scales, the key columns' frames and printing, the Selected Channel panel, SCENE MEMORY and USER
// DEFINED KEYS/KNOBS, the utility column. What lights, turns or slides is in Front.tsx.
// Printing follows the PM7's photo, not the manual's pictures (those show the PM10): INPUT 73-120, MIX to 60.

import { memo } from 'react'
import { at, band, BAYS, frame, HALF, MARKS, MASTERS, outline, run, U, X } from './geo'
import { RIVAGE, SIGNATURE, YAMAHA } from './logos'
import { Screw, T, UsbMark } from './parts'

const line = (x0: number, y0: number, x1: number, y1 = y0) => `M${x0} ${y0}L${x1} ${y1}`
/** Silver trims between the sections. */
export const TRIMS = [108.8, 1079, 2049.6, 3516.2]
/** Offset of the C bay's and the R section's key columns from bay L's. */
export const COLUMN_DU = [0, BAYS[1][0] - BAYS[0][0], BAYS[2][0] - BAYS[0][0]] as const

function Shell() {
  const side = (flip: boolean) => {
    const m = (pts: [number, number][]) => pts.map(([x, y]) => [flip ? 3625 - x : x, y] as [number, number])
    // past the arm rest (y 1825) the cheek goes on down beside the front edge, as on Yamaha's front drawing
    const edge: [number, number][] = [[102, 100], [87, 100], [70, 103], [66, 106], [63, 110], [61.5, 116], [61, 130], [60, 400], [63, 700], [61, 800], [55, 900], [23, 1400], [4, 1700], [1, 1750], [0.5, 1800], [0.5, 1855], [3, 1904], [8, 1925], [18, 1942], [32, 1955], [50, 1963], [80, 1966]]
    const inner: [number, number][] = [[92, 1966], [92, 1609], [X(112, 1580), 1580], [X(108.8, 750), 750], [X(108.8, 200), 200]]
    const id = `pm7-cheek-${flip ? 'r' : 'l'}`
    // the rounded outer edge catches the light: nested strokes along it, cut to the cheek
    return (
      <g>
        <clipPath id={id}><path d={outline(m([...edge, ...inner]), 6)} /></clipPath>
        <g clipPath={`url(#${id})`}>
          <rect x={flip ? 3485 : 0} y={98} width={140} height={1870} fill="url(#pm7-cheek)" />
          {[5, 8, 11, 14, 17, 20, 23, 26, 29, 33].map((w) => <path key={w} d={outline(m(edge), 6, false)} fill="none" stroke={flip ? '#66758e' : '#6f7f98'} strokeWidth={w * 2} strokeOpacity={0.072} />)}
        </g>
      </g>
    )
  }
  const b = (x: number) => 3625 - x
  return (
    <g>
      {/* the back of the console, seen over the top edge */}
      <path d={`M${137} 3H${b(137)}L${b(128)} 102H128Z`} fill="url(#pm7-back)" />
      {[false, true].map((f) => <path key={String(f)} d={outline(([[144, 2], [134, 1], [127, 6], [124.5, 20], [119, 102], [137, 102]] as [number, number][]).map(([x, y]) => [f ? b(x) : x, y]), 0)} className="pm7-back-end" />)}
      {side(false)}
      {side(true)}
      <path d={band(TRIMS[0], TRIMS[3], 100, 1581)} fill="url(#pm7-face)" />
      <path d={line(102, 100.5, b(102))} className="pm7-top-edge" />
      {/* arm rest */}
      <path d={`M84 1579H${b(84)}L${b(80)} 1610H80Z`} fill="url(#pm7-rail)" />
      <path d={`M80 1609H${b(80)}L${b(74)} 1806C${b(74)} 1814 ${b(74)} 1820 ${b(76)} 1825H76C74 1820 74 1814 74 1806Z`} fill="url(#pm7-arm)" />
      <path d={`M80 1609L74 1806M${b(80)} 1609L${b(74)} 1806`} className="pm7-arm-seam" />
      {[149, 569, 1003, 1447, 1812.5, 2178, 2622, 3056, 3476].map((x) => (
        <g key={x}>
          <use href="#pm7-screw-light" x={x} y={1596.5} />
          <path d={`M${x - 7} 1583.5A8 6 0 0 0 ${x + 7} 1583.5`} className="pm7-rail-mirror" />
        </g>
      ))}
    </g>
  )
}

/** Screen bezels and the dark ground the lanes stand on. */
function Grounds() {
  return (
    <g>
      {[151, 151 + COLUMN_DU[1]].map((u, i) => (
        <g key={u}>
          <path d={`${outline([[X(u, 260), 260], [X(u, 196), 196], [X(u + 738, 196), 196], [X(u + 738, 260), 260]], 13, false)}L${run(u + 738, 262, 1580)}L${run(u, 1580, 262)}Z`} className="pm7-bezel" />
          <path d={band(u, u + 738, 676, 1580)} fill="url(#pm7-side)" />
          <path d={band(u + 11.5, u + 727, 208, 673)} className="pm7-glass-edge" />
          <path d={band(u + 14, u + 725, 209.5, 672)} className="pm7-glass" />
          <path d={line(X(u + 8, 673.5), 673.5, X(u + 731, 673.5))} className="pm7-bezel-lip" data-bay={i} />
        </g>
      ))}
      {[[2408, 3149], [3303, 3460]].map(([a, b]) => (
        <path key={a} d={`${outline([[X(a, 860), 860], [X(a, 802), 802], [X(b, 802), 802], [X(b, 860), 860]], 17, false)}L${run(b, 862, 1580)}L${run(a, 1580, 862)}Z`} fill="url(#pm7-side)" />
      ))}
    </g>
  )
}

/** Lanes of one group: grounds, white lines, name plate. `top`: screens sit above (bays L and C), or a closed frame. */
function Lanes({ us, top }: { us: readonly number[]; top: boolean }) {
  const [a, b] = [us[0] - HALF, us[us.length - 1] + HALF]
  const y0 = top ? 681 : 814
  return (
    <g>
      {us.map((u, i) => <path key={u} d={band(u - HALF, u + HALF, y0, 1580)} fill={`url(#pm7-lane-${i % 2 ? 'b' : 'a'})`} />)}
      <path d={band(a + 1, b - 1, 938, 973.5)} className="pm7-selband" />
      <path d={Array.from({ length: 12 }, (_, i) => 940.5 + i * 2.75).map((y) => line(X(a, y), y, X(b, y))).join('')} className="pm7-rib" />
      <path d={us.slice(1).map((u) => `M${run(u - HALF, y0, 1580)}`).join('')} className="pm7-lane-line" />
      {top
        ? <path d={`M${run(a, y0, 1580)}M${run(b, y0, 1580)}`} className="pm7-lane-edge" />
        : <path d={`M${run(a, 1580, 818)}L${X(a, 813)} 813L${X(b, 813)} 813L${run(b, 818, 1580)}`} className="pm7-lane-edge" />}
      <path d={band(a - 7, b + 7, 1109, 1160)} className="pm7-plate" />
      <path d={band(a - 5, b + 5, 1110, 1111)} className="pm7-plate-hi" />
    </g>
  )
}

const MINOR = [1257.5, 1329.5, 1353, 1376, 1399.5]
const FINE = [1275.4, 1281.4, 1287.6, 1299.8, 1305.8, 1312]
/** Ticks of all lanes in one path each. */
function Scales({ us }: { us: readonly number[] }) {
  const tick = (ys: number[], x0: number, x1: number) => us.flatMap((u) => ys.map((y) => line(X(u, y) + x0, y, X(u, y) + x1))).join('')
  return (
    <g>
      <path d={tick(MARKS.map(([, y]) => y), -25.5, 13.5)} className="pm7-scale-major" />
      <path d={tick(MINOR, -25.5, 14.5)} className="pm7-scale-minor" />
      <path d={tick(FINE, -23, 13)} className="pm7-scale-minor" />
      {us.map((u) => <path key={u} d={`M${run(u - 4.6, 1234.5, 1455)}`} className="pm7-slot" />)}
      {us.flatMap((u) => MARKS.map(([v, y, t]) => <T key={`${u}${v}`} x={X(u, y) + (t === '5' || t === '0' ? 19.8 : 21.8)} y={y} s={t === '∞' ? 13 : 8.4} c="pm7-print is-scale">{t}</T>))}
    </g>
  )
}

/** Printing of one lane; `n` on top and `m` at the bottom. */
function LanePrint({ u, n, top }: { u: number; n: string; top: boolean }) {
  const p = (dx: number, y: number, s: number, t: string, a?: 'start') => <T key={`${t}${y}`} x={X(u, y) + dx} y={y} s={s} a={a} c="pm7-print is-small">{t}</T>
  return (
    <g>
      <T x={X(u, top ? 703 : 824)} y={top ? 703 : 824} s={11}>{n}</T>
      <T x={X(u, 902)} y={902} s={8.8}>Fn</T>
      {([['OVER', 980], ['-6', 991.5], ['-12', 1003], ['-18', 1014.5], ['-30', 1026], ['-60', 1043.5]] as [string, number][]).map(([t, y]) => p(-9.2, y, 6.6, t, 'start'))}
      {p(14.6, 991.5, 6.6, 'DYN1')}
      {p(14.6, 1026, 6.6, 'DYN2')}
      {p(-14, 1504, 7, 'SAFE')}
      {p(-21.5, 1514.5, 6.6, 'R')}
      {p(-21, 1532, 6.6, 'M')}
      {p(-10.8, 1550, 6.8, 'ISOLATE')}
      <path d={`M${X(u, 1514) - 17} 1514.5h4.5M${X(u, 1510) - 12.2} 1508.5L${X(u, 1530) - 12.4} 1530Q${X(u, 1532) - 12.4} 1532 ${X(u, 1532) - 14} 1532H${X(u, 1532) - 17}`} className="pm7-hair" />
      <T x={X(u, 1566.5)} y={1566.5} s={11}>{n}</T>
    </g>
  )
}

const MIX_RANGES = ['1-12', '13-24', '25-36', '37-48', '49-60']
export const RANGE_Y = [357, 398, 438.5, 479, 519.5]
/** The frame of the VIEW / MIX / MATRIX column at `du`; on the Selected Channel panel only the MIX part. */
function RangeColumn({ u, view }: { u: number; view: boolean }) {
  const x = (d: number, y: number) => X(u + d, y)
  return (
    <g>
      {view && <T x={x(0, 228)} y={228} s={8.8}>VIEW</T>}
      <T x={x(-24, 301)} y={301} s={8.8}>MIX</T>
      <T x={x(23, 301)} y={301} s={8.8}>MATRIX</T>
      <path d={`M${x(-7, 316)} 315.5H${x(9, 316)}M${x(1, 317)} 316V332`} className="pm7-line" />
      <path d={frame(u - 23, u + 22, 332.5, 540, 5)} className="pm7-line" />
      {MIX_RANGES.map((t, i) => <T key={t} x={x(0.8, RANGE_Y[i] - 15.6)} y={RANGE_Y[i] - 15.6} s={8.4}>{t}</T>)}
    </g>
  )
}

const LAYER_Y = [1261, 1299.5, 1338, 1377, 1416, 1455]
/** The key column right of a bay (OM p.71). `encoder`: TOUCH AND TURN (bays with a screen). */
function KeyColumn({ du, encoder }: { du: number; encoder: boolean }) {
  // photo x of bay L → this column
  const x = (px: number, y: number) => X(U(px, y) + du, y)
  const t = (px: number, y: number, s: number, text: string, a?: 'start') => <T key={text + y} x={x(px, y)} y={y} s={s} a={a}>{text}</T>
  const f = (y0: number, y1: number) => frame(908.8 + du, 1019.4 + du, y0, y1, 5)
  const glass = (y: number) => x(941, y)
  return (
    <g>
      {encoder && (
        <g>
          {t(914, 779, 8.8, 'TOUCH AND TURN', 'start')}
          <path d={`${outline([[x(1042, 821), 821], [x(1042, 789), 789], [x(913, 789), 789], [x(913, 821), 821], [x(978, 821), 821]], 4, false)}Q${x(986, 821)} 821 ${x(990, 826)} 826Q${x(1008, 836)} 836 ${x(1026, 826)} 826Q${x(1030, 821)} 821 ${x(1038, 821)} 821Q${x(1042, 821)} 821 ${x(1042, 817)} 817Z`} className="pm7-tt-plate" />
          <path d={`M${x(915, 791)} 791H${x(928, 791)}L${x(915, 801)} 801Z`} className="pm7-tt-ink" />
          {/* push pin */}
          <g transform={`${at(x(930, 805), 805)} rotate(32) scale(0.82)`} className="pm7-tt-ink"><path d="M-4.4 -8H4.4L3 -6V-1.5L6 1.5H-6L-3 -1.5V-6ZM-0.8 1.5H0.8L0 9Z" /></g>
          <rect x={x(942, 805)} y={801.5} width={16} height={7.4} className="pm7-tt-led" />
          <path d={line(x(963, 805), 805, x(982, 805))} className="pm7-tt-line" />
        </g>
      )}
      {/* channel strip encoder: display, [UP], [DOWN] */}
      <path d={frame(900.6 + du, 1032 + du, 841.5, 909, 5)} className="pm7-line" />
      <path d={line(X(869 + du, 875), 875, X(900 + du, 875))} className="pm7-line is-thick" />
      <path d={line(x(975, 875), 875, x(1029, 875))} className="pm7-line is-thin" />
      <path d={`M${x(1002.5, 874)} 874h9.6l-4.8 -5.4ZM${x(1002.5, 876)} 876.4h9.6l-4.8 5.4Z`} className="pm7-fill" />
      {t(943.5, 931, 8.8, 'SHIFT')}
      {t(941.5, 986.5, 8.6, 'SENDS ON')}
      {t(941.5, 993.6, 8.6, 'FADER')}
      <path d={outline([[x(957.5, 995.5), 995.5], [x(970.5, 995.5), 995.5], [x(970, 1026), 1026], [x(956, 1026), 1026], [x(956, 1023), 1023], [x(962, 1023), 1023], [x(962, 998), 998], [x(957.5, 998), 998]], 1.2)} className="pm7-fill" />
      <path d={line(x(921, 1025), 1025, x(960, 1025))} className="pm7-line is-thin" />
      {[999, 1003.7, 1008.4, 1013.1].map((y) => <circle key={y} cx={x(966.4, y)} cy={y} r={1.9} className="pm7-ink" />)}
      {/* fader bank */}
      <path d={`${outline([[X(869 + du, 1034.5), 1034.5], [X(1031 + du, 1034.5), 1034.5], [X(1031 + du, 1474), 1474], [X(869 + du, 1474), 1474]], 5, false)}`} className="pm7-line is-mid" />
      {t(914, 1041, 8.6, 'INPUT', 'start')}
      <path d={f(1046, 1086.5)} className="pm7-line" />
      {t(941, 1051.7, 8.6, '1-72')}
      {t(997.5, 1051.7, 8.6, '73-120')}
      {t(912.3, 1093, 8.6, 'OUTPUT', 'start')}
      <path d={f(1097.5, 1138)} className="pm7-line" />
      {t(939, 1103.6, 8.6, 'MIX')}
      {t(996, 1103.6, 8.6, 'MATRIX')}
      {t(910, 1145, 8.6, 'DCA', 'start')}
      <path d={f(1150, 1186.5)} className="pm7-line" />
      {t(908.5, 1193, 8.6, 'CUSTOM', 'start')}
      <path d={f(1198, 1238.5)} className="pm7-line" />
      {t(935, 1204, 8.6, '1')}
      {t(992.5, 1204, 8.6, '2')}
      {[1092, 1144, 1192].map((y) => <path key={y} d={`M${x(963.5, y)} ${y - 5.5}h10q-2.6 2 -2.6 5.5t2.6 5.5h-10q2.6 -2 2.6 -5.5t-2.6 -5.5Z`} className="pm7-fill" />)}
      {['A', 'B', 'C', 'D', 'E', 'F'].map((k, i) => <T key={k} x={x([972, 971, 969.7, 968.5, 967.3, 966][i], LAYER_Y[i])} y={LAYER_Y[i]} s={9.4}>{k}</T>)}
      <path d={[1281, 1358, 1435.5].map((y) => line(glass(y) + 20, y, x(1019, y)) ).join('') + [1319.5, 1397].map((y) => line(x(904, y), y, x(1019, y))).join('')} className="pm7-line is-thin" />
      <path d={frame(912.5 + du, 964 + du, 1508.5, 1549, 5)} className="pm7-line" />
      {t(926, 1515.5, 8.6, 'HOME')}
    </g>
  )
}

/** Header bar of a Selected Channel block, with the line down its right side. */
function Head({ x0, x1, y, end, text }: { x0: number; x1: number; y: number; end: number; text: string }) {
  const u1 = U(x1, y)
  return (
    <g>
      <path d={`M${x0} ${y}H${x1 - 5}Q${x1} ${y} ${x1} ${y + 5}V${y + 14}L${x1 - 2.6} ${y + 14}Q${x1 - 2.6} ${y + 11.8} ${x1 - 6} ${y + 11.8}H${x0}Z`} className="pm7-head" />
      <path d={`M${run(u1 - 1.3, y + 5, end)}`} className="pm7-head-line" />
      {text && <T x={x0 + 4} y={y + 6} s={8.6} a="start" c="pm7-headtext">{text}</T>}
    </g>
  )
}

export const EQ_ROWS = [0, 108, 215.4, 321.6]
export const SEND_Y = [0, 82, 163.3, 244.5, 325, 404.5]
/** u of the sends' two halves (knob, keys) and the displays. */
export const SEND_U = { knob: [2957.8, 3230], pre: [3013, 3170], on: [3012.6, 3169.6], lcd: 3091.6 }

function SelectedChannel() {
  const t = (x: number, y: number, text: string, s = 8.6, a?: 'start' | 'end') => <T key={`${text}${x}${y}`} x={x} y={y} s={s} a={a}>{text}</T>
  const sep = (x0: number, x1: number, y: number) => line(x0, y, x1)
  const meterMarks = ['OVER', '', '-6', '', '-12', '', '-18', '', '-30', '', '', '-60']
  return (
    <g>
      <path d={`M${run(2093.5, 100, 684)}Q${X(2093.5, 703)} 703 ${X(2093.5, 703) + 20} 703H${X(3361, 703) - 20}Q${X(3361, 703)} 703 ${run(3361, 684, 100)}Z`} fill="url(#pm7-black)" />
      <g transform={`translate(${2125 - 231.2 * 0.2725} ${163 - 104.2 * 0.2725}) scale(0.2725)`}><path d={YAMAHA} className="pm7-logo" /></g>
      <g transform={`matrix(0.3885 0 ${0.013} 0.3885 ${3153 - 1610.8 * 0.3885 - 1.8} ${163.8 - 133.3 * 0.3885})`}><path d={RIVAGE} className="pm7-logo" /></g>
      <T x={3086.5} y={167.5} s={9} c="pm7-print is-wide">DIGITAL MIXING SYSTEM</T>

      {/* frame around everything */}
      <path d={`M${run(U(2105.4, 219), 219, 680)}Q${X(U(2105.4, 219), 696)} 696 ${X(U(2105.4, 219), 696) + 13} 696H3318Q3331 696 3332.5 681L${run(U(3354.6, 216), 678, 208)}`} className="pm7-line" />
      <Head x0={2104.5} x1={2235} y={202} end={689} text="" />
      <Head x0={2243} x1={2364.5} y={202} end={254} text="INPUT A/B" />
      <Head x0={2242.5} x1={2363} y={259} end={333} text="ANALOG GAIN" />
      <Head x0={2241} x1={2362} y={338.8} end={455} text="SILK" />
      <Head x0={2239.5} x1={2360} y={460.6} end={534} text="DIGITAL GAIN" />
      <Head x0={2238} x1={2358.5} y={540} end={689.5} text="DELAY" />
      <Head x0={2371.5} x1={2570} y={202} end={689.5} text="EQUALIZER" />
      <Head x0={2577} x1={2703} y={202} end={299} text="LPF" />
      <Head x0={2710.5} x1={2901.5} y={202} end={281} text="DCA ASSIGN" />
      <Head x0={2708} x1={2898.5} y={286} end={335} text="MUTE GROUP ASSIGN" />
      <Head x0={2706} x1={2896} y={340.3} end={416} text="INSERT" />
      <Head x0={2572} x1={2893.5} y={421} end={559} text="DYNAMICS 1" />
      <Head x0={2568} x1={2888} y={564.5} end={690} text="DYNAMICS 2" />
      <path d="M2909.5 202H3350Q3355.5 202 3355.5 207V215H3353Q3353 213.8 3350 213.8H2909.5Z" className="pm7-head" />
      <T x={2913} y={208} s={8.6} a="start" c="pm7-headtext">MIX/MATRIX SENDS</T>
      {/* HPF hangs from the bottom of its block */}
      <path d="M2572.5 397H2694.5Q2697.5 397 2697.5 394H2700V403Q2700 408.5 2694.5 408.5H2572Z" className="pm7-head" />
      <path d={`M${run(U(2701, 311), 311, 398)}`} className="pm7-head-line" />
      <T x={2575.5} y={403} s={8.6} a="start" c="pm7-headtext">HPF</T>

      {/* ISOLATE … name */}
      <path d={outline([[2115, 221.5], [2162, 221.5], [2162, 259], [2114.5, 259]], 1)} className="pm7-subhead" />
      {t(2138.5, 228, 'ISOLATE')}
      {t(2203, 228, 'RCL SAFE')}
      {t(2203, 267.5, 'MUTE SAFE')}
      <path d={sep(2112, 2226, 301.3) + sep(2111, 2165, 400) + sep(2110, 2164, 491.5) + sep(2177.5, 2225, 384) + sep(2177, 2224.5, 426.7) + sep(2176.5, 2224, 471)} className="pm7-line is-thin" />
      <path d={`M${run(U(2172.5, 307), 307, 534)}`} className="pm7-line is-thin" />
      {t(2138, 310, 'TO ST')}
      {t(2138, 324, 'A', 8.4)}
      {t(2137.5, 363, 'B', 8.4)}
      {t(2202, 322, 'PAN/BAL')}
      {t(2201.5, 391.5, 'Fn')}
      {t(2200, 478.5, 'FADER')}
      {meterMarks.map((m, i) => m && <T key={m} x={2136.5 - i * 0.05} y={414 + i * 5.82} s={6.4} c="pm7-print is-small">{m}</T>)}
      <path d={outline([[2114, 540], [2225.5, 540], [2225, 580], [2113.5, 580]], 5)} className="pm7-line" />
      <path d={line(2169.8, 546.5, 2169.4, 573)} className="pm7-line is-thin" />
      <path d="M2164.5 580h10q-3 2 -3 6v5h-4v-5q0 -4 -3 -6Z" className="pm7-fill" />
      {t(2143, 549, 'COPY')}
      {t(2196, 549, 'PASTE')}
      <path d={outline([[2113, 590.5], [2224.8, 590.5], [2224.2, 689.5], [2112.6, 689.5]], 5)} className="pm7-head" />
      <path d={Array.from({ length: 11 }, (_, i) => line(2112.8, 662 + i * 2.6, 2224.4)).join('')} className="pm7-rib is-dark" />
      <path d={line(2168.8, 655, 2168.5, 690)} className="pm7-cut" />
      <T x={2142} y={657} s={8.6} c="pm7-headtext">DEC</T>
      <T x={2194} y={657} s={8.6} c="pm7-headtext">INC</T>

      {/* INPUT … DELAY */}
      {t(2275, 227.5, 'A', 9)}
      {t(2333, 227.5, 'B', 9)}
      {t(2331, 308.5, '+48V')}
      <path d={outline([[2241.5, 352.5], [2358, 352.5], [2356.5, 455], [2240, 455]], 1)} fill="url(#pm7-silk-g)" className="pm7-silk" />
      <path d={outline([[2244.5, 355.5], [2355, 355.5], [2353.8, 452], [2243.2, 452]], 0)} className="pm7-silk-line" />
      <T x={2273} y={373} s={8.8} c="pm7-headtext">TEXTURE</T>
      <T x={2330} y={396} s={8.2} c="pm7-headtext">BLUE/RED</T>
      <T x={2296} y={443.5} s={7.8} c="pm7-headtext is-light">approved by</T>
      <path d={SIGNATURE} className="pm7-signature" />
      {t(2308, 487.5, 'GC', 8.2)}
      <g transform={at(2328, 507.5)}><circle r={2.9} className="pm7-line is-thin" /><path d="M-3.4 4.2L3.4 -4.2" className="pm7-line is-thin" /></g>
      <path d="M2269 627.5Q2262 628 2262 634L2261.4 668Q2261.4 673.5 2267 673.5H2322Q2328 673.5 2328.4 668L2329 634Q2329 628 2323 627.5" className="pm7-line is-faint" />

      {/* EQUALIZER */}
      {t(2467.5, 222, 'FLAT')}
      {t(2441, 227.5, '1-4', 8.4)}
      {t(2494, 227.5, '(5-8)', 8.4)}
      <path d="M2467.5 227.5V242M2456 242.3H2479" className="pm7-line is-thin" />
      {['4/(8)', '3/(7)', '2/(6)', '1/(5)'].map((b, i) => {
        const y = 265 + EQ_ROWS[i]
        const x = (px: number, dy = 0) => X(U(px, 265), y + dy)
        return (
          <g key={b}>
            <path d={sep(x(2370.5), x(2558), y)} className="pm7-line is-thin" />
            <path d={band(U(2370.5, 265), U(2558, 265), y + 2.6, y + 13)} className="pm7-subhead" />
            <T x={x(2554)} y={y + 7.8} s={9} a="end">{b}</T>
            {(i === 0 || i === 3) && <T x={x(2433)} y={y + 7.8} s={8.2}>SHELF</T>}
            <T x={x(2400.5)} y={y + 37.5} s={9}>Q</T>
            <T x={x(2532)} y={y + 37.5} s={8.8}>GAIN</T>
            <T x={x(2465.5)} y={y + 68} s={8.6}>FREQUENCY</T>
            <path d={`M${x(2441)} ${y + 41}Q${x(2432)} ${y + 41} ${x(2432)} ${y + 48}L${x(2430.6)} ${y + 82}Q${x(2430.6)} ${y + 88} ${x(2438)} ${y + 88}H${x(2494)}Q${x(2500)} ${y + 88} ${x(2500.6)} ${y + 82}L${x(2501.4)} ${y + 48}Q${x(2501.4)} ${y + 41} ${x(2493)} ${y + 41}`} className="pm7-line is-faint" />
          </g>
        )
      })}

      {/* LPF, HPF */}
      {t(2617, 226.5, 'FREQUENCY')}
      {t(2679, 258.5, 'SLOPE', 8.4)}
      {t(2676.5, 320, 'SLOPE', 8.4)}
      {t(2614, 341, 'FREQUENCY')}
      <path d="M2606 246.7Q2582 246 2582 254L2580.5 286Q2580.5 293.5 2588 293.5H2643Q2650 293.5 2650.3 286L2651.6 254Q2651.6 246 2632 246.7M2590 317Q2581 317 2581 324L2579.6 353Q2579.6 360.5 2587 360.5H2641Q2647.6 360.5 2648 353L2649 324Q2649 317 2641 317" className="pm7-line is-faint" />
      <path d={sep(2574.5, 2589, 304.5) + sep(2643, 2700, 304.5)} className="pm7-line" />

      {/* DCA, MUTE, INSERT */}
      {Array.from({ length: 12 }, (_, i) => (
        <g key={i}>
          <T x={2740 + i * 11.52} y={229} s={8.6}>{i + 1}</T>
          <T x={2738.8 + i * 11.52} y={258.7} s={8.6}>{i + 13}</T>
          <T x={2737.2 + i * 11.5} y={312.7} s={8.6}>{i + 1}</T>
        </g>
      ))}
      <path d={outline([[2715, 370], [2769.5, 370], [2768.5, 407.5], [2714.2, 407.5]], 0.5)} className="pm7-head" />
      <path d={outline([[2716.8, 371.8], [2767.8, 371.8], [2766.9, 405.8], [2716, 405.8]], 0.5)} className="pm7-insert-in" />
      <path d={outline([[2773, 370.5], [2826.5, 370.5], [2825.5, 407.2], [2772, 407.2]], 0.5) + outline([[2830.6, 370.5], [2884, 370.5], [2883, 407.2], [2829.7, 407.2]], 0.5)} className="pm7-line" />
      <T x={2741.5} y={376.5} s={8.2} c="pm7-headtext">PLUG-INS</T>
      {t(2799.5, 376.5, '1')}
      {t(2857, 376.5, '2')}

      {/* DYNAMICS 1, 2 */}
      {[0, 143.1].map((dy, i) => {
        const x = (px: number, py: number) => X(U(px, py), py + dy)
        const p = (px: number, py: number, text: string, s = 6.8, a?: 'start' | 'end') => <T key={text + py + px} x={x(px, py)} y={py + dy} s={s} a={a}>{text}</T>
        return (
          <g key={i}>
            {p(2596.5, 458, 'IN', 8)}
            {p(2626, 458, 'GR', 8)}
            {['OVER', '-6', '-12', '-18', '-30', '-60'].map((m, k) => p(2589.5 - k * 0.12, [465, 476.7, 488.3, 500, 511.7, 529.3][k], m, 6.4, 'end'))}
            {['0', '2', '4', '8', '15', '30'].map((m, k) => p(2632.8 - k * 0.12, [465, 476.7, 488.3, 500, 511.7, 529.3][k], m, 6.4, 'start'))}
            {p(2672.5, 470, '<', 10)}
            {p(2853, 470, '>', 10)}
            <path d={`M${x(2688, 485)} ${485 + dy}H${x(2719, 485)}M${x(2808, 485)} ${485 + dy}H${x(2838, 485)}M${x(2672, 495)} ${495 + dy}L${x(2671, 525)} ${525 + dy}Q${x(2671, 531)} ${531 + dy} ${x(2677, 531)} ${531 + dy}H${x(2846, 531)}Q${x(2852, 531)} ${531 + dy} ${x(2852, 525)} ${525 + dy}L${x(2853, 495)} ${495 + dy}`} className="pm7-line is-faint" />
          </g>
        )
      })}

      {/* MIX/MATRIX SENDS */}
      {SEND_Y.map((dy, i) => (
        <g key={dy}>
          <path d={`M${run(3092.8, 217 + (i ? dy - 1.5 : 0), 228.5 + dy)}`} className="pm7-line is-thin" />
          {i < 5 && <path d={line(X(2904.5, 292.5 + dy), 292.5 + dy, X(3266.5, 292.5 + dy))} className="pm7-line is-thin" />}
        </g>
      ))}
      <RangeColumn u={3306} view={false} />
    </g>
  )
}

/** SCENE MEMORY and USER DEFINED KEYS/KNOBS. */
function Centre() {
  const t = (x: number, y: number, text: string, s = 8.8) => <T key={`${text}${y}`} x={x} y={y} s={s}>{text}</T>
  const open = (pts: [number, number][]) => outline(pts, 5, false)
  return (
    <g>
      {t(2138.5, 803, 'OVERLAY')}
      {t(2309, 803, 'UNDO')}
      {t(2225.5, 862.5, 'SCENE MEMORY', 9.8)}
      {t(2140, 867, 'UPDATE')}
      {t(2310.5, 867, 'PREVIEW')}
      <path d={open([[2124, 881.5], [2098.5, 881.5], [2099.5, 981], [2355, 981], [2353, 881.5], [2327, 881.5]])} className="pm7-line" />
      <path d={line(2156, 881.5, 2178) + line(2273, 881.5, 2296)} className="pm7-line" />
      {t(2140, 931, 'STORE')}
      {t(2311, 931, 'RECALL')}
      <path d={outline([[2170, 926.5], [2225.5, 926.5], [2226, 975.5], [2170.6, 975.5]], 4) + outline([[2227.6, 926.5], [2282, 926.5], [2283, 975.5], [2228.2, 975.5]], 4)} className="pm7-tt-plate" />
      <T x={2197} y={931} s={8.8} c="pm7-headtext">DEC</T>
      <T x={2254.5} y={931} s={8.8} c="pm7-headtext">INC</T>
      {t(2226.5, 996, 'USER DEFINED KEYS/KNOBS', 9.6)}
      <path d={open([[2099, 1005.5], [2355.5, 1005.5], [2366.5, 1568.5]])} className="pm7-line" />
      <path d={open([[2100, 1015], [2100.6, 1065], [2347, 1065]])} className="pm7-line is-thin" />
      {['A', 'B', 'C', 'D'].map((k, i) => t(2141.5 + i * 57.2, 1016, k, 9))}
      {[0, 1, 2, 3].map((i) => (
        <g key={i}>
          <path d={outline([[2118.5 + i * 57.3, 1021], [2165 + i * 57.3, 1021], [2165.6 + i * 57.3, 1052], [2119 + i * 57.3, 1052]], 5)} className="pm7-line" />
          {i < 3 && <path d={`M${2165.4 + i * 57.3} 1033q2.4 2.4 5.4 2.4t5.4 -2.4v7.6q-2.4 -2.4 -5.4 -2.4t-5.4 2.4Z`} className="pm7-fill" />}
        </g>
      ))}
      {t(2228.5, 1060, 'BANK')}
      {UDK.map((r) => (
        <g key={r.y}>
          <path d={band(U(2112, 1100), U(2346, 1100), r.y - 25, r.y + 29)} className="pm7-udk-shade" />
          <path d={open([[X(U(2100.6, 1075), r.top), r.top], [X(U(2100.6, 1075), r.end), r.end], [X(U(2349.5, 1177), r.end), r.end]])} className="pm7-line is-thin" />
        </g>
      ))}
      {[1, 2, 3, 4].map((n, i) => <g key={n}><T x={2127 + i * 57.4} y={1137.5} s={9.4}>{n}</T>{i < 3 && <path d={line(2171.8 + i * 57.4, 1134, 2172.4 + i * 57.4, 1169)} className="pm7-line is-thin" />}</g>)}
      {[1, 2, 3, 4].map((n, i) => <g key={n}><T x={2144 + i * 57.7} y={1253.5} s={9.4}>{n}</T><T x={2145 + i * 58} y={1372} s={9.4}>{n + 4}</T><T x={2146.5 + i * 58.3} y={1488} s={9.4}>{n + 8}</T>
        {i < 3 && <path d={line(2173 + i * 57.8, 1247, 2173.6 + i * 57.8, 1282) + line(2174.4 + i * 58.1, 1365.5, 2175 + i * 58.1, 1401) + line(2176 + i * 58.2, 1485.5, 2176 + i * 58.2, 1491)} className="pm7-line is-thin" />}</g>)}
      <path d={outline([[2114.5, 1494.5], [2355.5, 1494.5], [2356.5, 1560], [2115, 1560]], 1)} className="pm7-udk-well" />
    </g>
  )
}
/** Rows of USER DEFINED displays: glass centre y, top and end of the bracket. */
export const UDK = [
  { y: 1096, top: 1074.5, end: 1177 },
  { y: 1208.5, top: 1187, end: 1290 },
  { y: 1326.5, top: 1305.5, end: 1409.5 },
  { y: 1445.5, top: 1424, end: 1568.5 },
]

function Utility() {
  const t = (x: number, y: number, text: string, s = 8.4, a?: 'start') => <T key={`${text}${x}`} x={x} y={y} s={s} a={a}>{text}</T>
  return (
    <g>
      {t(3426.5, 209, 'POWER', 8.4, 'start')}
      {t(3412.5, 249.5, 'USB')}
      <UsbMark x={3432} y={249.5} s={0.8} />
      {t(3421, 286.5, 'RECORDING')}
      <UsbMark x={3420.5} y={298.5} s={0.8} />
      <path d={outline([[3396.6, 292.5], [3443.5, 292.5], [3442, 326], [3394.8, 326]], 5)} className="pm7-line is-thin" />
      {[263, 312].map((y, i) => (
        <g key={y} transform={at(3421.8 - i * 3, y)} {...(i ? { 'data-btn': 'rec-do|load', role: 'button', 'aria-label': 'RECORDING USB', className: 'pm7-btn' } : {})}>
          <rect x={-18.5} y={-8} width={37} height={16} rx={3} className="pm7-well" />
          <path d="M-14 -6.2H-8.6L-7.6 -4.8H-4L-3 -6.2H3L4 -4.8H7.6L8.6 -6.2H14V-2.6L16.6 -0.6V4.6L14 6.6H4.6L3 4.6H-3L-4.6 6.6H-14L-16.6 4.6V-0.6L-14 -2.6Z" className="pm7-usb" />
          <rect x={-12.6} y={-4.6} width={25.2} height={5.6} className="pm7-usb-tongue" />
        </g>
      ))}
      {t(3417.5, 341.5, 'SYSTEM')}
      {t(3415.5, 384.5, 'TALKBACK')}
      <path d={outline([[3377.5, 390.5], [3454, 390.5], [3444.5, 580.5], [3367, 580.5]], 5)} className="pm7-line is-thin" />
      <g transform={at(3412.5, 431)}>
        {[[-19.8, -20], [23.5, 19.5]].map(([x, y]) => (
          <g key={x} transform={`translate(${x} ${y})`}><circle r={6.4} className="pm7-xlr-screw" /><path d="M-4.4 -1.4A4.6 4.6 0 0 1 3 -3.4M-3.4 3A4.6 4.6 0 0 0 4.4 1.2M-1.8 -1.8L1.8 1.8M1.8 -1.8L-1.8 1.8" className="pm7-xlr-slot" /></g>
        ))}
        <g transform="translate(0.8 0.4)">
          <circle r={26} className="pm7-xlr-edge" />
          <circle r={24} className="pm7-xlr-ring" />
          <path d="M-19.6 13.6A24 24 0 0 0 19.6 13.6M23.6 -4A24 24 0 0 0 15 -18.8" className="pm7-xlr-shine" />
          <circle r={21.6} className="pm7-xlr-gap" />
          <circle r={18.4} className="pm7-xlr-core" />
          <path d="M-11 -5.6H11.4" className="pm7-xlr-mould" />
          {[[-8.6, 0.4], [8.8, 0.4], [-0.2, 9]].map(([x, y]) => <circle key={x} cx={x} cy={y} r={2.7} className="pm7-hole" />)}
          <circle cy={1} r={3} className="pm7-xlr-key" />
          <path d="M-7 -26.6Q2.2 -28.6 11.4 -26.6Q13.6 -24 12.4 -20.6Q10.6 -16.6 7 -16H-3Q-6.6 -16.6 -8.2 -20.6Q-9.2 -24 -7 -26.6Z" className="pm7-xlr-latch" />
          <path d="M-5.6 -25.6Q2.2 -27.2 9.8 -25.6" className="pm7-xlr-shine" />
          <text x={2.2} y={-19.2} fontSize={5.6} className="pm7-xlr-push">PUSH</text>
        </g>
      </g>
      {t(3409.5, 472.5, '+48V', 8.4, 'start')}
      {t(3388, 525, '0', 8.2)}
      {t(3427.8, 525, '10', 8.2)}
      {t(3407.5, 535, 'LEVEL', 8)}
      {([['A', 3375], ['B', 3431.5]] as [string, number][]).map(([k, x]) => (
        <g key={k}>
          {t(x, 607, 'MONITOR', 8.6)}
          {t(x, 614, k, 8.4)}
          {t(x - 22.5, 655, '0', 8.2)}
          {t(x + 18.8, 655, '10', 8.2)}
          {t(x - 1.5, 665, 'LEVEL', 8)}
        </g>
      ))}
    </g>
  )
}

export const Body = memo(function Body() {
  return (
    <g>
      <Shell />
      <Grounds />
      {BAYS.map((us, b) => (
        <g key={b}>
          <Lanes us={us} top={b < 2} />
          <Scales us={us} />
          {us.map((u, i) => <LanePrint key={u} u={u} n={String(i + 1)} top={b < 2} />)}
          <KeyColumn du={COLUMN_DU[b]} encoder={b < 2} />
          {b < 2 && <RangeColumn u={997.8 + COLUMN_DU[b]} view />}
        </g>
      ))}
      <Lanes us={MASTERS} top={false} />
      <Scales us={MASTERS} />
      {MASTERS.map((u, i) => <LanePrint key={u} u={u} n={'AB'[i]} top={false} />)}
      {/* the line on to A and B */}
      <path d={line(X(3289.5, 875), 875, X(3324, 875))} className="pm7-line is-thick" />
      <SelectedChannel />
      <Centre />
      <Utility />
      {TRIMS.map((u, i) => (
        <g key={u}>
          <path d={band(u - 6.6, u + 6.6, 100, 1580)} className="pm7-trim-shade" />
          <path d={band(u - (i % 3 ? 4.6 : 5.2), u + (i % 3 ? 4.6 : 5.2), 98, 1580)} fill="url(#pm7-trim)" />
        </g>
      ))}
      {[128, 1061, 1098, 2031.5, 2068.5, 3497].flatMap((u) => [216, 402, 586, 911, 1160, 1413].map((y) => <Screw key={`${u}${y}`} x={X(u, y)} y={y} />))}
      {[170, 3455, 1108, 2517].map((x) => <Screw key={x} x={x} y={80} />)}
    </g>
  )
})
