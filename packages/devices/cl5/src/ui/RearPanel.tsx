// The CL5 rear panel, drawn in the pixels of Yamaha's rear photo (usa.yamaha.com, CL Series; OM p16 names the parts):
// places, sizes and tones are read off the photo. Only the OMNI jacks and DIGITAL OUT take cables: audiovibe studio
// keeps the cables, this view draws the plugs and reports clicks; the rest is drawn only.

import { memo, useId, useState } from 'react'
import { Defs, Ids, Plug } from '@audiovibe/device-kit/ui'
import { CL5_REAR, DANTE, YAMAHA } from './panel/logos'
import { Box, Lamp, LampPrint, P, RearDefs, Screw } from './rearParts'
import { RearTypePlate } from './RearTypePlate'
import './rear.css'

/** Top left corner of the canvas in the photo. */
const X0 = 72, Y0 = 640
export const REAR_W = 2840
export const REAR_H = 812

export interface RearJack {
  plugged: boolean
}

export interface RearPanelProps {
  /** OMNIIN1-8, OMNIOUT1-8, DIGOUT. */
  jacks?: Record<string, RearJack>
  selected?: string | null
  onJack?: (id: string) => void
}

const R = 30
/** Seen from behind, 1 is on the right. */
const eight = (x1: number, step: number) => Array.from({ length: 8 }, (_, i) => ({ n: i + 1, x: x1 - i * step }))
const OMNI_IN = eight(1239.1, 63.27)
const OMNI_OUT = eight(1255.7, 67.95)
const IN_Y = 1118.4, OUT_Y = 1213.8
const CABLES = [
  ...OMNI_IN.map(({ n, x }) => ({ id: `OMNIIN${n}`, name: `OMNI IN ${n}`, x, y: IN_Y, male: false })),
  ...OMNI_OUT.map(({ n, x }) => ({ id: `OMNIOUT${n}`, name: `OMNI OUT ${n}`, x, y: OUT_Y, male: true })),
  { id: 'DIGOUT', name: 'DIGITAL OUT', x: 1183.5, y: 1021.5, male: true },
]
const Use = ({ id, x, y }: { id: string; x: number; y: number }) => <use href={`#cl5r-${id}`} x={x} y={y} />
const TOP_SCREWS = [182, 511, 839, 1167, 1494, 1822, 2150, 2474, 2802]
const SLOTS = [{ n: 3, x: 1335.5, w: 106 }, { n: 2, x: 1447, w: 105 }, { n: 1, x: 1556.5, w: 106 }]

/** The case: screen box, lower panel with its side cheeks, tray and feet. */
const Case = () => (
  <g>
    <path d="M241 1374H2737V1404H241Z" fill="url(#cl5r-tray)" /><path d="M241.6 1376V1404M2736.4 1376V1404" stroke="#4c4c4c" strokeWidth={2.4} />
    <path d="M375 1406H452L445.6 1434Q444 1439 438 1439H388Q382 1439 380.6 1434ZM2521 1406H2598L2592.4 1434Q2591 1439 2585 1439H2535Q2529 1439 2527.4 1434Z" fill="url(#cl5r-foot)" />
    {[163, 462, 735, 1045, 1321, 1709, 2016, 2310, 2572, 2815].map((x) => <path key={x} d={`M${x - 10.6} 1375H${x + 10.6}V1378Q${x + 9} 1381 ${x} 1381Q${x - 9} 1381 ${x - 10.6} 1378Z`} fill="#3f3e3c" />)}

    <path d="M142 655H128Q101 658 101 708L111 912H150V726Z" fill="url(#cl5r-cheek-l)" /><path d="M2830 656H2843Q2871 662 2871 712L2858 914H2820V726Z" fill="url(#cl5r-cheek-r)" />
    <rect x={149} y={656} width={2676} height={74} fill="url(#cl5r-roll)" /><path d="M1088 656H2070Q2073 690 2073 726H1088Z" fill="url(#cl5r-roll-mid)" />
    <path d="M141 655H153Q149 670 149 726H139Q139 672 141 655ZM2831 656H2819Q2824 672 2824 728H2834Q2834.6 674 2831 656Z" fill="url(#cl5r-chrome)" />
    <path d="M140 730H2833L2825 912H147Z" fill="url(#cl5r-box)" /><path d="M140 730H2833L2825 912H147Z" fill="url(#cl5r-box-fall)" />
    <path d="M139 727.6H2833" stroke="#101010" strokeWidth={3.6} /><path d="M141 730.4H2832" stroke="#585656" strokeWidth={1} /><path d="M140 729L147.4 912M2833 729L2825 912" fill="none" stroke="#151515" strokeWidth={1.8} />
    {Array.from({ length: 11 }, (_, i) => <Use key={i} id="flat" x={210 + i * 255.4} y={743} />)}<Use id="flat" x={169} y={796} /><Use id="flat" x={2805} y={798} />

    <path d="M111 909.4H119V1373.6H108Q80 1368 80 1340L82 1250Q102 1214 102 1190V917Q103 910 111 909.4Z" fill="url(#cl5r-side-l)" />
    <path d="M2862 913H2872Q2879 913.6 2879 921V1184Q2881 1214 2902 1252V1340Q2902 1368 2874 1373.6H2862Z" fill="url(#cl5r-side-r)" />
    <path d="M119 912H2862V1374.6H119Z" fill="url(#cl5r-face)" /><rect x={119} y={908} width={2743} height={17} fill="url(#cl5r-ridge)" />
    <rect x={119} y={1344} width={2743} height={30.6} fill="url(#cl5r-low)" />
    <path d="M119.6 912V1374M2861.6 913V1374" stroke="#1d1d1d" strokeWidth={1.8} />
    <path d="M120 957.4H2861" stroke="#2c2b2b" strokeWidth={1.2} /><path d="M120 958.6H2861" stroke="#6a6868" strokeOpacity={0.7} strokeWidth={1} />
    {TOP_SCREWS.map((x) => <Screw key={x} x={x} y={946.4} r={10.6} />)}
    {[133.8, 2849].map((x) => [973, 1161, 1341].map((y) => <Screw key={`${x}${y}`} x={x} y={y} r={10.2} />))}
    {[198.5, 1282.5, 2789].map((x) => <g key={x}><Use id="rubber" x={x} y={985.5} /><Use id="rubber" x={x - 1.5} y={1324} /></g>)}
  </g>
)

/** The printed tab over one OMNI jack, with its number: outlined on the inputs, filled on the outputs. */
const InTab = ({ n, x }: { n: number; x: number }) => (
  <g><path className="rp-line" d={`M${x + 30} 1085V1070Q${x + 30} 1062.5 ${x + 22} 1062.5H${x - 27.8}V1075.5H${x + 21}Q${x + 29} 1076 ${x + 30} 1084`} /><P x={x + 1} y={1068.8} h={8}>{n}</P></g>
)
const OutTab = ({ n, x }: { n: number; x: number }) => (
  <g><path className="rp-print" d={`M${x - 28} 1169.5H${x + 23}Q${x + 31.5} 1169.5 ${x + 31.5} 1178V1196H${x + 30}V1189Q${x + 29.6} 1182.5 ${x + 22} 1182.5H${x - 28}Z`} /><P x={x + 1} y={1176} h={8} c="rp-neg">{n}</P></g>
)

const Connectors = () => (
  <g>
    <Box x0={736.5} y0={971.5} x1={895.5} y1={1055.5} g0={760} g1={841} /><path className="rp-line" d="M761 971.5H810" /><P x={826} y={971.5} h={8.6} w={24.5}>MIDI</P>
    <P x={791} y={980} h={8} w={23.5}>OUT</P><P x={860.5} y={980} h={8} w={11}>IN</P>
    <Box x0={899} y0={971.5} x1={1032} y1={1055.5} g0={921} g1={1006} /><P x={963.5} y={971.5} h={8.6} w={80}>WORD CLOCK</P><P x={933} y={985.6} h={8} w={23.5}>OUT</P><P x={994.5} y={985.6} h={8} w={11}>IN</P><P x={995.5} y={995} h={6} w={67}>75Ω TERMINATED</P>
    <Box x0={1034.5} y0={971.5} x1={1132.5} y1={1055.5} g0={1069} g1={1096} /><P x={1083} y={971.5} h={8.6} w={19}>GPI</P>
    <Box x0={1135} y0={971.5} x1={1233} y1={1055.5} /><rect x={1147} y={965.5} width={74} height={12} className="rp-print" /><P x={1184} y={971.6} h={8} w={66} c="rp-neg">DIGITAL OUT</P><P x={1186} y={984.5} h={6} w={36}>AES/EBU</P>
    {[[750, 976], [788, 995], [858, 995], [931, 1008.5], [992.5, 1009], [1157, 994], [1209.5, 1048.5]].map(([x, y]) => <Screw key={x} x={x} y={y} />)}
    <Use id="din" x={788.5} y={1028} /><Use id="din" x={858.5} y={1028} /><Use id="bnc" x={931} y={1035} /><Use id="bnc" x={992} y={1035} />
    <Use id="gpi" x={1081} y={1038.5} /><Use id="nut" x={1036.5} y={1038.5} /><Use id="nut" x={1126.5} y={1038.5} />

    <Box x0={736.5} y0={1059.5} x1={1328} y1={1151.5} r={7} /><path className="rp-line" d="M1258.5 1059.5V1049.5Q1258.5 1047.5 1260.5 1047.5H1319Q1321 1047.5 1321 1049.5V1059.5" /><P x={1290} y={1054} h={8.6} w={47.5}>OMNI IN</P>
    {OMNI_IN.map((j) => <g key={j.n}><InTab {...j} /><Screw x={j.x - 26.5} y={1091.2} /><Screw x={j.x + 26.5} y={1145.5} /></g>)}
    <Box x0={736.5} y0={1167.5} x1={1328.5} y1={1252} r={7} /><path className="rp-print" d="M1211 1167.5V1156Q1211 1154.5 1212.5 1154.5H1320.5Q1322 1154.5 1322 1156V1167.5Z" /><P x={1266.5} y={1161.4} h={8} w={99} c="rp-neg">OMNI OUT +4dBu</P>
    {OMNI_OUT.map((j) => <g key={j.n}><OutTab {...j} /><Screw x={j.x - 26.2} y={1186.3} /><Screw x={j.x + 26.3} y={1241.8} /></g>)}

    <Box x0={736.5} y0={1255.5} x1={1053.5} y1={1357} /><P x={838.5} y={1262.2} h={8} w={47}>PRIMARY</P><P x={911} y={1262.2} h={8} w={63}>SECONDARY</P>
    {[836.5, 910.3].map((x) => <g key={x}><Screw x={x - 25} y={1279.7} /><Screw x={x + 26.5} y={1344.7} /><Use id="ethercon" x={x} y={1313} /></g>)}<Screw x={766.5} y={1319.5} />
    <path transform="translate(952.4 1264.6) scale(.668 .64)" d={DANTE} fillRule="evenodd" className="rp-print" /><P x={1033.4} y={1268} h={2.2} w={4.6}>TM</P>
    <P x={972.3} y={1304.5} h={4.9} w={32.4}>PRIMARY</P><P x={1015} y={1304.5} h={4.9} w={43}>SECONDARY</P><path d="M970.6 1317V1310.6H984V1324M997.4 1317V1310.6H1010.8V1324" className="rp-hair" />
    {[0, 26.8].map((d) => <g key={d}><P x={971 + d} y={1321} h={5.6} w={17}>LINK/</P><P x={969.6 + d} y={1328.6} h={5.4} w={11.6}>ACT</P><P x={984 + d} y={1328.6} h={5.4} w={8}>1G</P>
      <ellipse cx={969 + d} cy={1339} rx={4.2} ry={3.6} className="rp-led is-green" /><ellipse cx={982.8 + d} cy={1339} rx={4.2} ry={3.6} className="rp-led is-orange" /></g>)}
    <Box x0={1056} y0={1255.5} x1={1142.5} y1={1357} g0={1085} g1={1113.5} /><path className="rp-print" d="M1095 1255H1104V1260H1095ZM1085 1265.6H1094V1270.6H1085ZM1104.5 1265.6H1113.6V1270.6H1104.5Z" /><path d="M1099.5 1260V1262.4M1085 1262.4H1113.6M1089.5 1262.4V1265.6M1109 1262.4V1265.6" className="rp-hair" />
    <Use id="rj45" x={1098} y={1327} />
    <Screw x={1309.5} y={1025} /><Screw x={1308.6} y={1286.6} />
  </g>
)

const Slots = () => (
  <g>
    <rect x={1334.5} y={1012.5} width={329} height={322.5} fill="#2b2a2a" /><path d="M1334.5 1335V1012.5H1663.5" fill="none" stroke="#242323" strokeWidth={1.4} /><path d="M1336 1335H1663.5V1014" fill="none" stroke="#5b5959" strokeWidth={1.3} />
    {SLOTS.map(({ n, x, w }, i) => {
      const c = [1390, 1500, 1610][i]
      return (
        <g key={n}>
          <rect x={x} y={1014} width={w} height={319.5} rx={1} fill="#1e1e1e" stroke="#111" strokeWidth={0.8} />{i > 0 && <path d={`M${x - 3.6} 1014V1334M${x - 0.6} 1014V1334`} stroke="#5d5b5b" strokeWidth={1.1} />}
          <Screw x={c - 1} y={1025} r={10.6} /><Screw x={c + 0.6} y={1323.6} r={10.6} />
          <P x={c} y={981} h={9.6} w={33.6}>SLOT</P><rect x={c - 17} y={989.5} width={34} height={12.6} rx={1} className="rp-print" /><P x={c} y={996} h={9} c="rp-neg">{n}</P>
        </g>
      )
    })}
    {[1344, 1444.5, 1554.5, 1654.5].map((x) => <g key={x}><Screw x={x} y={1000.5} /><Screw x={x + 0.6} y={1348.4} /></g>)}
  </g>
)

const Power = () => (
  <g>
    <Lamp x={694.5} /><LampPrint x={680.5} y={1064} /><Lamp x={1701.6} /><LampPrint x={1686.6} y={1064.6} /><Lamp x={2350.6} /><LampPrint x={2316.5} y={1065} rx={2353.4} ry={1061} /><Screw x={2300.5} y={974} />
    <Use id="fan" x={1851.2} y={1076} />
    <path className="rp-line" d="M1763 1191.5H1749Q1742 1191.5 1742 1198V1256M1742 1273V1350Q1742 1357 1749 1357H1767.5M1853 1357H1871.5Q1878.5 1357 1878.5 1350V1198Q1878.5 1191.5 1871.5 1191.5H1859" />
    <P x={1811} y={1191.5} h={7.6} w={85}>DC POWER INPUT</P><P x={1715.6} y={1264.6} h={8} w={52.6} c="rp-cjk">直流电源输入</P><Use id="dc" x={1808.6} y={1267} />
    {[1726.4, 1892.6].map((x) => <g key={x}><Screw x={x} y={1229.5} r={10.6} /><Screw x={x} y={1302} r={10.6} /></g>)}
    <P x={1810.4} y={1338} h={5} w={72}>SEE OWNER'S MANUAL</P>
    <path className="rp-print" d="M1757 1337L1771.6 1339.8L1769 1343.2Q1785 1352 1806 1352.4V1359Q1781 1358.4 1765.4 1348.6L1763 1352ZM1864 1337L1849.4 1339.8L1852 1343.2Q1836 1352 1815 1352.4V1359Q1840 1358.4 1855.6 1348.6L1858 1352Z" />
    <path id="cl5r-connect" d="M1768.6 1348.4Q1786 1357 1805 1357.8" fill="none" /><path id="cl5r-disconnect" d="M1816.4 1357.8Q1836 1357 1853 1348" fill="none" />
    <text fontSize={5.2} dy={-0.6} className="rp-neg is-start"><textPath href="#cl5r-connect" textLength={30} lengthAdjust="spacingAndGlyphs">CONNECT</textPath></text>
    <text fontSize={5.2} dy={-0.6} className="rp-neg is-start"><textPath href="#cl5r-disconnect" textLength={36} lengthAdjust="spacingAndGlyphs">DISCONNECT</textPath></text>

    <path transform="translate(2019 1062.6)" d="M0 -7V-.6M-3.4 -3.8A5.3 5.3 0 1 0 3.4 -3.8" className="rp-line" /><Use id="switch" x={2019.2} y={1115.6} />
    <Use id="inlet" x={2018.6} y={1238} /><circle cx={2075.4} cy={1299} r={14} className="rp-line" /><Screw x={2075.4} y={1299} r={10} />
    {[[1985.5, 1042.5], [2050.5, 1042.5], [1985.5, 1184.5], [2051, 1184.5], [1954, 1268], [2083, 1268], [2102, 1336.5]].map(([x, y]) => <Screw key={`${x}:${y}`} x={x} y={y} r={8.6} />)}
    <g transform="translate(2120 1070) scale(.29412)"><RearTypePlate /></g>
  </g>
)

/** Everything that never changes, drawn once. */
const Static = memo(function Static() {
  return (
    <g>
      <RearDefs />
      <Case />
      <path transform="translate(9.6 676.3) scale(.781 .7555)" d={YAMAHA} fillRule="evenodd" className="rp-logo" />
      <path transform="translate(1444.3 761.6) scale(.5405)" d={CL5_REAR} className="rp-logo" /><P x={1579.6} y={810.6} h={6} w={121} c="rp-logo">DIGITAL MIXING CONSOLE</P>
      <Connectors /><Slots /><Power />
    </g>
  )
})

export function RearPanel({ jacks = {}, selected = null, onJack }: RearPanelProps) {
  const prefix = 'cl5r' + useId().replace(/[^a-zA-Z0-9]/g, '')
  const [hover, setHover] = useState<(typeof CABLES)[number] | null>(null)
  return (
    <Ids.Provider value={prefix}>
      <div className="cl5-rear">
        <svg viewBox={`${X0} ${Y0} ${REAR_W} ${REAR_H}`} width={REAR_W} height={REAR_H} role="img" aria-label="CL5 rear panel">
          <Defs prefix={prefix} />
          <Static />
          {CABLES.map((j) => <Use key={j.id} id={j.male ? 'xlrm' : 'xlrf'} x={j.x} y={j.y} />)}
          {/* plugs over every jack: a cable leans over its neighbour */}
          {CABLES.map((j) => jacks[j.id]?.plugged && <Plug key={j.id} x={j.x} y={j.y} r={27} />)}
          {CABLES.map((j) => (
            <g key={j.id}>
              {selected === j.id && <circle cx={j.x} cy={j.y} r={R + 3} className="rp-selected" />}
              <circle cx={j.x} cy={j.y} r={R + 1} className="rp-hit" data-jack={j.id} aria-label={j.name} data-selected={selected === j.id ? 'true' : 'false'}
                onMouseEnter={() => setHover(j)} onMouseLeave={() => setHover(null)} onClick={() => onJack?.(j.id)} />
            </g>
          ))}
          {hover && (
            <g className="rp-hover" pointerEvents="none">
              <rect x={hover.x - 90} y={hover.y + R + 10} width={180} height={40} rx={6} />
              <text x={hover.x} y={hover.y + R + 38}>{hover.name}</text>
            </g>
          )}
        </svg>
      </div>
    </Ids.Provider>
  )
}
