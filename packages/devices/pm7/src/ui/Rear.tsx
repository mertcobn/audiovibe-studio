// The PM7's (CSD-R7) rear panel, drawn in the rear photo's pixels (layout.ts). OMNI IN/OUT and AES/EBU take
// cables (the panel owns them; this view draws the plugs and reports clicks); the networks, MIDI, GPI, USB,
// WORD CLOCK, TC IN, video and power are drawn only.

import type { JackState } from '@audiovibe/device-kit'
import { Defs, Ids, Plug } from '@audiovibe/device-kit/ui'
import { memo, useId } from 'react'
import { jackName, PM7_JACKS, PM7_REAR_CANVAS as C, type Pm7Jack } from '../layout'
import { RIVAGE, YAMAHA } from './logos'
import { RearCards } from './RearCards'
import { Bnc, Box, EtherCon, Fan, FlatScrew, Inlet, Lamp, LampPrint, Led, NetMark, P, PowerSwitch, RearDefs, Rubber, Screw, Slot, Usb } from './rearParts'

export interface Pm7RearProps {
  label: string
  jacks?: Record<string, JackState>
  selected?: string | null
  onJack?: (id: string) => void
}

const series = (n: number, from: number, step: number) => Array.from({ length: n }, (_, i) => from + i * step)

const END = 'M81 1Q62 2 54 6Q45 11 42 24Q39 40 38.6 60L35 100L16 400L6 600L1 720Q-1 760 0.6 800Q1.6 850 12 868Q30 897 80 898.4Z'
const EDGE_SCREWS = [112, 357, 673, 989, 1200, 1515.5, 1727, 1938, 2149, 2359, 2676, 2991, 3307, 3514]

/** The two moulded side caps, mirrored; the light falls from the left, so the right one is darker. */
const End = ({ right }: { right?: boolean }) => (
  <g transform={right ? `translate(${C.width} 0) scale(-1 1)` : undefined}>
    <path d={END} fill={right ? 'url(#pm7r-end-r)' : 'url(#pm7r-end)'} />
    <path d="M58 312L62.5 322V654Q60 696 38 722Q20 744 1.4 761Q0 740 2 700L6 600L20.6 330Q40 318 58 312Z" fill="url(#pm7r-scoop)" />
    <path d="M81 312.5H64Q61.6 314 61.4 318V650" fill="none" stroke={right ? '#414b5c' : '#3f495a'} strokeWidth={1.3} />
    <path d="M81 306H54L60 311.4H81Z" fill="#4a5467" fillOpacity={right ? 0.3 : 0.8} />
    <path d="M79 316V890" stroke={right ? '#252b37' : '#363f4e'} strokeWidth={4} />
  </g>
)

/** Blank cover at the right: its edge steps around the screws of the panel. */
const COVER =
  'M2977 442.5H3003Q3004 460 3014.6 460.6Q3025 460 3026 442.5H3125.6Q3126.6 460 3137 460.6Q3147.6 460 3148.6 442.5H3266Q3267 460 3277.5 460.6Q3288 460 3289 442.5H3389Q3390 459 3402 460.6H3443' +
  'V557.6Q3425.6 558 3425 569Q3425.6 580 3443 580.6V733.6Q3425.6 734 3425 745Q3425.6 756 3443 757V871.6H3324Q3321 857.6 3307 857.4Q3293 857.6 3290 871.6H3008Q3005 857.6 2991 857.4H2972.6' +
  'V757Q2990 756 2990.6 745Q2990 734 2972.6 733.6V580.6Q2990 580 2990.6 569Q2990 558 2972.6 557.6V447Q2972.6 442.5 2977 442.5Z'

const Shell = () => (
  <g>
    {[440, 1781, 3121].map((x) => <path key={x} d={`M${x} 940H${x + 66}L${x + 59} 973Q${x + 58} 977.4 ${x + 54} 977.4H${x + 12}Q${x + 8} 977.4 ${x + 7} 973Z`} fill="url(#pm7r-foot)" />)}
    <rect x={156} y={898} width={3312} height={43.6} rx={1.5} className="pm7r-base" />
    <path d="M158.8 902.4V938.6M3465.6 902.4V938.6" stroke="#c9ced6" strokeWidth={1.3} />
    <End /><End right />
    {/* top rail, with the dark part behind the screens' hinge */}
    <rect x={80} y={2.6} width={3465} height={63} fill="url(#pm7r-ledge)" />
    <rect x={241} y={2.6} width={1287} height={63} fill="url(#pm7r-rail)" />
    <rect x={80} y={2.6} width={3465} height={63} fill="url(#pm7r-rail-fall)" />
    <path d="M90 3.4H3536" stroke="#a9b2bf" strokeOpacity={0.55} strokeWidth={1.2} />
    {/* upper panel, lit ledge, lower panel */}
    <rect x={80} y={66.6} width={3465} height={238} fill="url(#pm7r-face)" />
    <rect x={80} y={66.6} width={3465} height={238} fill="url(#pm7r-fall)" />
    <path d="M90 65.8H3536" stroke="#141922" strokeWidth={1.8} /><path d="M90 67.8H3540" stroke="#7a8598" strokeOpacity={0.4} strokeWidth={1} />
    <rect x={80} y={303.6} width={3465} height={76} fill="url(#pm7r-ledge)" />
    <rect x={80} y={303.6} width={3465} height={76} fill="url(#pm7r-ledge-fall)" />
    <path d="M80 316H3545" stroke="#4a5364" strokeOpacity={0.55} strokeWidth={1} /><path d="M300 317H2100" stroke="#a2acbc" strokeOpacity={0.35} strokeWidth={0.8} />
    <rect x={80} y={380} width={3465} height={520} fill="url(#pm7r-face)" />
    <rect x={80} y={380} width={3465} height={520} fill="url(#pm7r-low-fall)" />
    <path d="M80 378.2H3545" stroke="#7a8598" strokeOpacity={0.35} strokeWidth={0.9} />
    <path d="M81 376.6L84 379.6H3541L3544 376.6" fill="none" stroke="#1d232e" strokeWidth={2.4} />
    <path d="M80 899.4H3546" stroke="#6c778a" strokeOpacity={0.55} strokeWidth={1.2} />
    {[85, 1572.4, 2556.5, 3541].map((x) => <rect key={x} x={x - 4.8} y={0} width={9.6} height={67} fill="url(#pm7r-trim)" />)}
    {[155, 372, 590, 807.6, 1025, 1242.6, 1460, 1635.6, 1850, 2064, 2278, 2492, 2619, 2833, 3047.5, 3262, 3476.5].map((x) => <FlatScrew key={x} x={x} y={78.6} />)}
    {[103, 1557.6, 2541.6, 3521.6].map((x) => <FlatScrew key={x} x={x} y={155} />)}
    {EDGE_SCREWS.flatMap((x) => [365, 871].map((y) => <Screw key={`${x} ${y}`} x={x} y={y} />))}
    {[93.5, 1553.5, 2537.7, 3532].flatMap((x) => [402.3, 613, 824].map((y) => <Screw key={`${x} ${y}`} x={x} y={y} />))}
    <path d="M3043 94H3097M3301 94H3355M3032.4 106V131" className="pm7r-line" />
    <path d={YAMAHA} fillRule="evenodd" className="pm7r-logo" />
    <path d={RIVAGE} fillRule="evenodd" className="pm7r-logo" />
    <P x={1847} y={112} h={12.6} w={246} c="pm7r-print is-wide">DIGITAL MIXING SYSTEM</P>
  </g>
)

const JackPrint = ({ j }: { j: Pm7Jack }) => {
  const { x } = j
  const out = j.direction === 'out'
  const top = j.kind === 'aes' ? 739.4 : out ? 643.4 : 547.4
  const tab = `M${x - 25.6} ${top}H${x + 21.6}Q${x + 26.3} ${top} ${x + 26.3} ${top + 5}V${top + 24.4}`
  return (
    <g>
      {out
        ? <><path d={`M${x - 25.8} ${top - 0.6}H${x + 22}Q${x + 27} ${top - 0.6} ${x + 27} ${top + 5}V${top + 24.4}H${x + 25.6}V${top + 14}Q${x + 25} ${top + 12.4} ${x + 23} ${top + 12.4}H${x - 25.8}Z`} className="pm7r-white is-bright" /></>
        : <><path d={tab} className="pm7r-line" /><path d={`M${x - 25.6} ${top}V${top + 11.6}H${x + 22}Q${x + 25.4} ${top + 11.8} ${x + 26} ${top + 15}`} className="pm7r-line" /></>}
      <P x={x} y={top + 5.9} h={7.4} w={j.kind === 'aes' ? 16 : undefined} c={out ? 'pm7r-neg' : 'pm7r-print is-bold'}>{j.label.replace(/^.* /, '')}</P>
      {j.kind === 'aes' && (
        <>
          <rect x={x - 12.3} y={823} width={24.6} height={9.6} rx={0.8} className={out ? 'pm7r-white' : 'pm7r-line'} />
          <P x={x} y={827.8} h={6.6} w={out ? 15.6 : 7.6} c={out ? 'pm7r-neg' : 'pm7r-print is-bold'}>{out ? 'OUT' : 'IN'}</P>
        </>
      )}
    </g>
  )
}
/** The connector sits a little under the jack's nominal centre in the photo's OMNI IN row. */
const dy = (j: Pm7Jack) => (j.kind === 'aes' ? 0.7 : j.direction === 'in' ? 1.7 : 0.7)

const Omni = () => (
  <g>
    {series(16, 515.4, 16.36).map((y) => <Slot key={y} x0={161.6} x1={202.4} y={y} c="#04060a" />)}
    <Box x0={216.8} y0={545.2} x1={740.6} y1={626} />
    <Box x0={216.8} y0={641} x1={740.6} y1={722.4} />
    <Box x0={216.8} y0={737.4} x1={740.6} y1={838} />
    <path d="M676.6 545V534.4H734.6V545M676.6 737.4V726.4H734.6V737.4" className="pm7r-line" />
    <path d="M638 641V630.6Q638 629.6 639 629.6H734.4Q735.4 629.6 735.4 630.6V641Z" className="pm7r-white" />
    <P x={705.4} y={539.8} h={7.4} w={41.4}>OMNI IN</P>
    <P x={686.8} y={635.4} h={7.2} w={86.6} c="pm7r-neg">OMNI OUT +4dBu</P>
    <P x={705} y={731.8} h={7.6} w={45.4}>AES/EBU</P>
    {series(7, 266.3, 55.1).map((x) => <g key={x}><Slot x0={x - 20.5} x1={x + 20.4} y={634} /><Slot x0={x - 20.5} x1={x + 20.4} y={730} c="#1d2432" /></g>)}
    {[656, 672.4, 688.8, 705.2].map((y) => <Slot key={y} x0={689.6} x1={730.6} y={y} c="#161d2b" />)}
    {[752, 768.5, 785, 801.4].map((y) => <Slot key={y} x0={690.4} x1={730.6} y={y} c="#141a26" />)}
    {PM7_JACKS.map((j) => <JackPrint key={j.id} j={j} />)}
    {PM7_JACKS.map((j) => {
      const y = j.y + dy(j)
      return (
        <g key={j.id}>
          <Screw x={j.x - 23} y={y - 23.4} r={6.6} ring />
          <Screw x={j.x + 23.3} y={y + 23} r={6.6} ring={j.kind !== 'aes'} />
        </g>
      )
    })}
  </g>
)

const Slots = () => (
  <g>
    {([[798.4, '2', 751.4, 845.4], [894.4, '1', 848, 941]] as const).map(([x, n, a, b]) => (
      <g key={n}>
        <P x={x + 0.8} y={545.9} h={8.4} w={18.4}>MY</P>
        <rect x={x - 14.9} y={552.8} width={29.8} height={11.4} className="pm7r-white" />
        <P x={x} y={558.6} h={8} c="pm7r-neg is-dark">{n}</P>
        <rect x={a} y={579} width={b - a} height={280.6} fill="url(#pm7r-slot)" />
        <ellipse cx={x + 4} cy={606} rx={9} ry={14} fill="#05070a" />
        <ellipse cx={x + 3} cy={868} rx={13} ry={15} fill="url(#pm7r-drop)" />
        {[588.8, 848.8].map((y) => <Screw key={y} x={x} y={y} r={9.3} />)}
      </g>
    ))}
    <path d="M846.7 579V859.6" stroke="#5a6475" strokeWidth={2.4} /><path d="M751.4 578.6H941" stroke="#1b212c" strokeWidth={1} />
    <Screw x={757.4} y={566} r={7} /><Screw x={935.3} y={566} r={7} />
  </g>
)

const Middle = () => (
  <g>
    <Box x0={922.4} y0={391} x1={1067} y1={492} g0={980.7} g1={1008.8} />
    <P x={994.8} y={391.2} h={7.6} w={21.6}>MIDI</P><P x={964.7} y={418} h={7.8} w={20.8}>OUT</P><P x={1025.4} y={418} h={7.8} w={9.8}>IN</P>
    {[964.2, 1025].map((x) => <g key={x}><Screw x={x} y={432} r={7.2} /><use href="#pm7r-din" x={x} y={461} /></g>)}
    <Box x0={1163.4} y0={391} x1={1307.6} y1={492} g0={1222.8} g1={1246} />
    <P x={1234.4} y={391.2} h={7.8} w={17.4}>GPI</P>
    <path d="M1188 458H1282L1279.6 481H1190.6Z" fill="#6f7a8c" stroke="#8b95a6" strokeWidth={0.9} />
    <rect x={1188} y={480} width={96} height={9} fill="url(#pm7r-drop-down)" />
    <path d="M1195.6 460.8H1275.6Q1278.4 461 1278 464L1275.8 475.4Q1275 478 1272.4 478H1198.6Q1196 478 1195.2 475.4L1193 464Q1192.8 461 1195.6 460.8Z" fill="#0a0d13" stroke="#bfc6d1" strokeWidth={0.9} />
    <path d="M1196.6 466.4H1276" stroke="#aeb5c1" strokeWidth={1.7} strokeDasharray="1.7 4.8" /><path d="M1199.8 473H1274" stroke="#aeb5c1" strokeWidth={1.7} strokeDasharray="1.7 4.8" />
    {[1180.3, 1290.7].map((x) => <g key={x} transform={`translate(${x} 470)`}><path d="M-5.6 -3.4L0 -6.6L5.6 -3.4V3.4L0 6.6L-5.6 3.4Z" fill="#8791a2" stroke="#a9b2c0" strokeWidth={0.8} /><circle r={2.6} fill="#5b6576" /></g>)}

    <Box x0={947.8} y0={545.2} x1={1025} y1={837.6} g0={972.4} g1={1000} />
    <P x={986.4} y={545.6} h={7.6} w={20.6}>USB</P>
    {[571.3, 820.3].map((y) => <Screw key={y} x={986.8} y={y} r={7.2} />)}
    {[613.5, 695.7, 777.8].map((y) => <g key={y}><Usb x={985.6} y={y} /><Screw x={1010.8} y={y + 0.4} r={7.2} /></g>)}

    <Box x0={1057.6} y0={678.2} x1={1189.4} y1={837.6} g0={1068} g1={1178.6} />
    <P x={1123.2} y={678.6} h={7.8} w={103.6}>CONSOLE NETWORK</P>
    {[1070.7, 1133.8].flatMap((x) => (['ERR', 'LINK', 'TX', 'RX'] as const).map((t, i) => (
      <g key={`${x}${t}`}>
        <P x={x + i * 14.2 + 0.4} y={728} h={6.6} w={[16.8, 18.4, 11.6, 12][i]} a="start" v>{t}</P>
        <Led x={x + i * 14.2} y={734} c={i ? 'green' : 'red'} />
      </g>
    )))}
    <P x={1092.8} y={748} h={7.6} w={20.4}>OUT</P><P x={1155} y={748} h={7.6} w={9.8}>IN</P>
    <Box x0={1191.4} y0={678.2} x1={1262.4} y1={837.6} g0={1221} g1={1256} />
    <path d="M1123.4 838.4V848.4Q1123.6 851.4 1127 851.4H1217Q1220.6 851.4 1220.8 848.4V838.4" className="pm7r-line" />
    <NetMark x={1238.4} y={681} />
    <rect x={1226.4} y={692.6} width={24.4} height={9.6} rx={1} className="pm7r-line" /><P x={1238.6} y={697.4} h={6.4} w={11}>PC</P>
    <P x={1214} y={728} h={6.6} w={40} a="start" v>LINK/ACT</P><Led x={1213.6} y={734} c="off" />
    {[1092, 1155, 1220.8].map((x) => (
      <g key={x}><Screw x={x - 23.4} y={769.4} r={7} ring={x > 1200} /><Screw x={x + 23.2} y={816.2} r={7} /><EtherCon x={x} y={793} /></g>
    ))}

    <Fan x={1408.4} y={626.4} /><Fan x={2061.6} y={511.6} />
    <Box x0={1581} y0={472.8} x1={1725.8} y1={542.6} g0={1640} g1={1667.4} />
    <P x={1653.6} y={473} h={7.8} w={19}>FAN</P><P x={1629} y={507.4} h={7.8} w={24.2}>HIGH</P><P x={1676.6} y={507.4} h={7.8} w={22.2}>LOW</P>
    <rect x={1645.8} y={502.8} width={15.2} height={9.4} fill="#10141c" /><rect x={1653} y={503.4} width={7.4} height={8.2} fill="#1b212c" />
    <Box x0={1778.8} y0={472.8} x1={1923.8} y1={542.6} g0={1820} g1={1882.6} />
    <P x={1850.8} y={473} h={7.8} w={55.6}>VIDEO OUT</P>
    <rect x={1822} y={516} width={62} height={9} fill="url(#pm7r-drop-down)" />
    <rect x={1821.4} y={497.2} width={61.6} height={22} rx={5} fill="#5a6476" stroke="#97a1b1" strokeWidth={1} />
    <path d="M1826 501H1878.6V512Q1878 516 1874.6 516H1830Q1826.4 516 1826 512Z" fill="#06080b" stroke="#a9b1be" strokeWidth={0.8} />
    {[[1597.4, 508.8], [1710, 508.8], [1813, 507.4], [1887.8, 507.4], [1627, 652.3], [1892.7, 652.3], [1385, 812], [2221.5, 652.3], [2488, 652.3], [1943.5, 708], [2177.6, 708], [2060.8, 749.2], [2060.8, 806], [2218.8, 429.4], [2288.8, 429.4]].map(([x, y]) => <Screw key={`${x} ${y}`} x={x} y={y} r={7.2} />)}
    <path d="M1677.3 729.4H1731.2M1817.3 729.4H1871.4M1665.8 741.6V767.4" className="pm7r-line" />

    <Box x0={2181} y0={391} x1={2325.6} y1={460.4} g0={2233.4} g1={2273.2} />
    <P x={2253.8} y={391.2} h={7.8} w={32.2}>RESET</P>
    <rect x={2235.4} y={400.6} width={36.6} height={50.6} fill="#12161e" />
    <path d="M2238.6 409H2268.6V448.4H2238.6ZM2242 414V444M2265.6 414V444M2235.8 446.8L2240 443.6H2267L2271.6 446.8" fill="none" stroke="#596375" strokeWidth={1.1} />
    <path d="M2247 404.4H2261M2259.6 401V415" stroke="#b7bfcc" strokeWidth={2} strokeDasharray="4 1.6" />
    <circle cx={2254} cy={429.4} r={10} fill="#a4abb8" stroke="#6b7485" strokeWidth={1} />

    <Inlet x={1948.4} y={779} open /><Inlet x={2173.6} y={779} />
    <PowerSwitch x={2020.8} y={776.4} name="B" /><PowerSwitch x={2100.4} y={776.4} name="A" />
    {[1983, 2138].map((x) => <g key={x}><circle cx={x} cy={830} r={12} className="pm7r-line" /><Screw x={x} y={830} r={9} /></g>)}
  </g>
)

const Clock = () => (
  <g>
    <Box x0={2655} y0={386.4} x1={2745.6} y1={461} g0={2663.4} g1={2737.6} />
    <P x={2700.6} y={386.8} h={7.6} w={69.6}>WORD CLOCK</P><P x={2682.6} y={399} h={7.6} w={20.6}>OUT</P><P x={2724.2} y={399} h={7.6} w={9.8}>IN</P>
    <P x={2722.6} y={407.4} h={5} w={39.6}>75Ω TRMTD</P>
    <Screw x={2703.8} y={421} r={7} /><Bnc x={2682.6} y={440} /><Bnc x={2725} y={440} />
    <Box x0={2747.4} y0={386.4} x1={2806.8} y1={461} g0={2757.6} g1={2795} />
    <P x={2776} y={386.8} h={7.6} w={27.4}>TC IN</P>
    <Box x0={2808.6} y0={386.4} x1={2891.8} y1={461} g0={2850} g1={2886} />
    <NetMark x={2867.6} y={388} />
    <P x={2876.2} y={446} h={6.6} w={40} a="start" v>LINK/ACT</P><Led x={2876} y={452.6} r={3.8} c="off" />
    <path d="M2892 423.6H2896Q2900 424 2900 428V467" className="pm7r-line" />
    {[2776.8, 2837.6].map((x) => <g key={x}><Screw x={x - 23} y={406} r={6.6} ring /><Screw x={x + 23.4} y={453} r={6.6} ring /></g>)}
    <use href="#pm7r-xlrf" x={2776.8} y={429.8} /><circle cx={2776.8} cy={429.8} r={24.2} fill="none" stroke="url(#pm7r-con)" strokeWidth={2.6} /><EtherCon x={2837.6} y={429.8} />
    {([[2679.8, '3'], [2785.2, '2'], [2890.6, '1']] as const).map(([x, n]) => (
      <g key={n}>
        <P x={x - 48.4} y={473.3} h={8.4} w={14.6} a="start">HY</P><P x={x - 33.4} y={474.8} h={5.6} w={15.4} a="start">256</P>
        <rect x={x - 15} y={467.2} width={30} height={10.8} className="pm7r-white" /><P x={x - 0.4} y={472.8} h={7.8} c="pm7r-neg is-dark">{n}</P>
      </g>
    ))}
  </g>
)

const Cover = () => (
  <g>
    <path d={COVER} transform="translate(.8 1)" className="pm7r-cover-lo" /><path d={COVER} className="pm7r-cover" />
    {[[3014.6, 450], [3066.7, 455], [3137, 450], [3207.5, 455], [3277.5, 450], [3348, 455], [3400.4, 450], [3048, 860], [3207.5, 860], [3366, 860]].map(([x, y]) => <Screw key={`${x} ${y}`} x={x} y={y} r={7} />)}
    {[516.3, 569, 657, 745, 798].flatMap((y, i) => [i % 2 ? 2980.4 : 2986.3, i % 2 ? 3434 : 3428].map((x) => <Screw key={`${x} ${y}`} x={x} y={y} r={7} />))}
  </g>
)

const Panel = memo(function Panel() {
  return (
    <g>
      <RearDefs />
      <Shell /><Cover />
      {[[131, 424.4], [131, 804], [1518.4, 424.4], [1518.4, 804], [2571.6, 424.4], [2562.6, 774], [3497, 483], [3497, 804]].map(([x, y]) => <Rubber key={`${x} ${y}`} x={x} y={y} />)}
      {[868.3, 1604.6, 2497.4, 3442.6].map((x) => <Lamp key={x} x={x} y={417.6} />)}
      {[797.6, 1647.4, 2425.8, 3371.6].map((x) => <LampPrint key={x} x={x} y={409.6} />)}
      <Omni /><Slots /><Middle /><Clock /><RearCards />
    </g>
  )
})

export function Rear({ label, jacks = {}, selected = null, onJack }: Pm7RearProps) {
  const prefix = 'pm7r' + useId().replace(/[^a-zA-Z0-9]/g, '')
  return (
    <Ids.Provider value={prefix}>
      <svg className="rio-root pm7-rear" width={C.width} height={C.height} viewBox={`0 0 ${C.width} ${C.height}`} role="img" aria-label={`${label} · RIVAGE PM7 rear`}>
        <Defs prefix={prefix} />
        <Panel />
        {PM7_JACKS.map((j) => {
          const y = j.y + dy(j)
          return (
            <g key={j.id} data-jack={j.id} className={`pm7r-jack${selected === j.id ? ' is-selected' : ''}`} role="button" aria-label={jackName(j.id)} onClick={() => onJack?.(j.id)}>
              <use href={j.direction === 'in' ? '#pm7r-xlrf' : '#pm7r-xlrm'} x={j.x} y={y} />
              {jacks[j.id]?.plugged && <Plug x={j.x} y={y} r={24} />}
              <circle cx={j.x} cy={y} r={27} className="pm7r-hit" />
              {selected === j.id && <circle cx={j.x} cy={y} r={29} className="pm7r-jack-ring" />}
            </g>
          )
        })}
      </svg>
    </Ids.Provider>
  )
}
