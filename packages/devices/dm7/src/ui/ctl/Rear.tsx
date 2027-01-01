// The DM7 Control's rear (RM p.44-45), in the pixels of Yamaha's rear photo (project files ekipman/yamaha-dm7-control/foto-arka.jpg,
// cut to the unit: 967 × 1668). Nothing here is patched on this site: it joins the DM7 over its network connector.

import { memo } from 'react'
import { REAR_YAMAHA } from '../rearLogos'
import { CTL_REAR_CANVAS as C } from '../../layout'
import { T } from '../panel/T'

const Screw = ({ x, y, r = 16 }: { x: number; y: number; r?: number }) => (
  <g transform={`translate(${x} ${y})`}>
    <circle r={r} fill="#0b0b0b" /><circle r={r - 1.5} fill="url(#dm7c-screw)" />
    <path d={`M${-r * 0.5} 0H${r * 0.5}M0 ${-r * 0.5}V${r * 0.5}`} stroke="#050505" strokeWidth={r * 0.28} strokeLinecap="round" transform="rotate(12)" />
  </g>
)
const Print = ({ x, y, s, k = 1.05, a, w, children }: { x: number; y: number; s: number; k?: number; a?: 'start'; w?: boolean; children: string }) => <T x={x} y={y} s={s} k={k} a={a} c={`dm7c-print${w ? ' is-thin' : ''}`}>{children}</T>

const RINGS = [200, 170, 139, 108, 77, 46]
const F = { x: 473.5, y: 892 }
/** The fan behind its wire guard. */
function Fan() {
  return (
    <g transform={`translate(${F.x} ${F.y})`}>
      <path d="M-105 -198H105L201 -104V104L105 203H-105L-201 104V-104Z" fill="#212121" stroke="#2c2c2c" />
      <circle r={198} fill="#010101" />
      <path d="M-45 -190L-20 -196L0 -95L-18 -92ZM95 30L182 46L178 68L92 48ZM-172 -60L-104 -40L-110 -28L-176 -44ZM-14 98L-22 190L-6 192L2 100Z" fill="#141414" />
      <circle r={88} fill="#171717" />
      {RINGS.map((r) => <g key={r}><circle r={r} className="dm7c-wire is-under" /><circle r={r} className="dm7c-wire" /></g>)}
      <path d="M-178 -152L-10 16M-152 -178L16 -10M178 152L10 -16M152 178L-16 10M178 -152L16 10M152 -178L-10 -16M-178 152L-16 -10M-152 178L10 16" className="dm7c-wire is-under" />
      <path d="M-178 -152L-10 16M-152 -178L16 -10M178 152L10 -16M152 178L-16 10M178 -152L16 10M152 -178L-10 -16M-178 152L-16 -10M-152 178L10 16" className="dm7c-wire" />
      {[[-185, -184], [185, -184], [-185, 186], [185, 186]].map(([x, y]) => (
        <g key={`${x}${y}`} transform={`translate(${x} ${y})`}><circle r={31} fill="#dcdcdc" /><circle r={24} fill="url(#dm7c-white)" /><path d="M-7 -7L7 7M7 -7L-7 7" stroke="#8c8c8c" strokeWidth={6} strokeLinecap="round" /></g>
      ))}
    </g>
  )
}

const Rj = ({ x }: { x: number }) => (
  <g transform={`translate(${x} 1469)`}>
    <rect width={87} height={75} fill="url(#dm7c-tin)" />
    <path d="M8 9H79V50H62V58H54V67H33V58H25V50H8Z" fill="#0a0a0a" />
    {[0, 1].map((k) => <rect key={k} x={k ? 64 : 9} y={-4} width={14} height={5} fill="#0a0a0a" />)}
    <path d="M13 14H74V22H13Z" fill="#1d1d1d" />
  </g>
)

const CtlRearArt = memo(function CtlRearArt({ on }: { on: boolean }) {
  return (
    <g>
      <defs>
        <linearGradient id="dm7c-rtop" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#3c3c3c" /><stop offset=".5" stopColor="#474747" /><stop offset="1" stopColor="#575757" /></linearGradient>
        <linearGradient id="dm7c-rlip" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#474747" /><stop offset="1" stopColor="#383838" /></linearGradient>
        <linearGradient id="dm7c-rback" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#3a3a3a" /><stop offset="1" stopColor="#2f2f2f" /></linearGradient>
        <radialGradient id="dm7c-screw" cx=".4" cy=".35"><stop offset="0" stopColor="#3b3b3b" /><stop offset="1" stopColor="#151515" /></radialGradient>
        <radialGradient id="dm7c-white" cx=".45" cy=".35"><stop offset="0" stopColor="#fff" /><stop offset=".75" stopColor="#f0f0f0" /><stop offset="1" stopColor="#c9c9c9" /></radialGradient>
        <linearGradient id="dm7c-tin" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#a79f94" /><stop offset="1" stopColor="#c9c2b6" /></linearGradient>
        <linearGradient id="dm7c-rocker" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#101010" /><stop offset=".25" stopColor="#4a4a4a" /><stop offset=".34" stopColor="#1b1b1b" /><stop offset=".85" stopColor="#262626" /><stop offset=".95" stopColor="#4d4d4d" /><stop offset="1" stopColor="#111" /></linearGradient>
      </defs>
      {/* screws on the sides, feet */}
      {[[8, 530], [5, 865], [5, 1341], [939, 530], [940, 864]].map(([x, y]) => <rect key={`${x}${y}`} x={x - 7} y={y - 15} width={14} height={30} rx={5} fill="#0c0c0c" />)}
      {[[950, 1131, 34, 52], [940, 1317, 22, 48], [946, 1377, 24, 44]].map(([x, y, w, h]) => <rect key={y} x={x - w / 2} y={y - h / 2} width={w} height={h} rx={8} fill="#080808" />)}
      <path d="M72 1612H210L204 1654Q202 1667 190 1667H92Q80 1667 78 1654ZM738 1612H876L870 1654Q868 1667 856 1667H758Q746 1667 744 1654Z" fill="#050505" />
      <path d="M10 430H937V1615H14Z" fill="#111" />
      <path d="M18 446H930V1612H16Z" fill="url(#dm7c-rback)" />
      <path d="M17 1150H931V1612H16Z" fill="#232323" />
      <path d="M10 447H18V610H10ZM930 447H938V606H930ZM16 1139H29V1159H16ZM918 1139H931V1159H918ZM14 1545H20V1612H14ZM928 1545H934V1612H928Z" fill="#050505" />
      <path d="M22 1H925L931 120L935 265H11L16 120Z" fill="url(#dm7c-rtop)" />
      <path d="M11 265H935L938 432H8Z" fill="url(#dm7c-rlip)" />
      <path d="M11 265.5H935" stroke="#6b6b6b" strokeWidth={3} /><path d="M8 433H938" stroke="#101010" strokeWidth={4} />
      <Screw x={195} y={467} /><Screw x={752} y={467} />
      <circle cx={73} cy={673} r={12} fill="#030303" /><circle cx={873} cy={673} r={12} fill="#030303" />
      <Fan />

      {/* power */}
      <rect x={41} y={1170} width={268} height={418} rx={9} className="dm7c-box" />
      {[[63, 1196], [285, 1196], [63, 1344], [285, 1344], [63, 1530], [285, 1530]].map(([x, y]) => <Screw key={`${x}${y}`} x={x} y={y} />)}
      <path d="M99.5 1186V1206" className="dm7c-mark" /><path d="M94 1332A9.5 9.5 0 1 0 105 1332M99.5 1327V1339" className="dm7c-mark" />
      <rect x={118} y={1177} width={111} height={178} rx={7} fill="#0a0a0a" />
      <path d="M126 1186H221V1342H126Z" fill="#161616" /><path d="M134 1204H213V1240L221 1330H126L134 1240Z" fill="#0c0c0c" />
      <rect x={146} y={1206} width={55} height={126} rx={3} fill="url(#dm7c-rocker)" transform={on ? undefined : 'rotate(180 173.5 1269)'} />
      <path d="M103 1417H246Q258 1417 262 1428L301 1456Q306 1468 301 1480L262 1510Q258 1524 246 1524H103Q91 1524 87 1510L49 1480Q43 1468 49 1456L87 1428Q91 1417 103 1417Z" fill="#131313" stroke="#050505" strokeWidth={3} />
      <path d="M107 1424H243V1494L225 1514H125L107 1494Z" fill="#0a0a0a" stroke="#2c2c2c" strokeWidth={3} />
      <Screw x={71} y={1468} r={15} /><Screw x={278} y={1468} r={15} />
      {[[133, 1438], [170, 1459], [206, 1438]].map(([x, y]) => <rect key={x} x={x} y={y} width={8} height={23} rx={1.5} fill="#c9a76a" />)}

      <circle cx={402} cy={1245} r={26} fill="#1a1a1a" stroke="#dedede" strokeWidth={3} /><Screw x={402} y={1245} r={21} />
      <g className="dm7c-sign"><path d="M371 1284L402 1334H341ZM372 1293L363 1311H374L368 1327M365 1321L368 1329L375 1323" /><path d="M416 1298V1336M430 1299L457 1303M427 1288H463M454 1282L463 1288L454 1293M428 1299V1318L436 1323M431 1322L448 1326L455 1306M424 1329H443L449 1327M434 1304L450 1308M434 1311L448 1314" /></g>
      <Print x={399} y={1349} s={16} k={1.1}>INPUT : 20W</Print>

      <path d="M352 1384H328Q320 1384 320 1392V1580Q320 1588 328 1588H477Q485 1588 485 1580V1392Q485 1384 477 1384H451" className="dm7c-box" />
      <Print x={402} y={1383} s={21}>EXT DC</Print><Print x={402} y={1405} s={21}>INPUT</Print>
      <Screw x={350} y={1427} /><Screw x={452} y={1528} />
      <circle cx={402} cy={1478} r={57} fill="#101010" stroke="#2e2e2e" strokeWidth={3} /><circle cx={402} cy={1478} r={43} fill="#060606" stroke="#1f1f1f" strokeWidth={3} /><path d="M394 1519H410V1526H394Z" fill="#2a2a2a" />
      {[[379, 1472], [423, 1469], [390, 1493], [414, 1490]].map(([x, y]) => <circle key={x} cx={x} cy={y} r={5} fill="#cdb78a" />)}
      <Print x={402} y={1555} s={17}>1P:GND</Print><Print x={391} y={1575} s={17}>4P:+24V</Print><path d="M430 1571H450M430 1577H435M437.5 1577H442.500M445 1577H450" className="dm7c-mark" strokeWidth={2} />

      <g transform="translate(506 1180) scale(.735) translate(-82.6 -211.7)"><path d={REAR_YAMAHA} className="dm7-logo" fillRule="evenodd" /></g>
      <Print x={711} y={1190} s={18.5} k={1.03} a="start" w>MIXER  ACCESSORY</Print><Print x={711} y={1213} s={18.5} k={1.03} a="start" w>MODEL  CTL-DM7</Print>

      <path d="M665 1426H517Q508 1426 508 1435V1579Q508 1588 517 1588H880Q889 1588 889 1579V1435Q889 1426 880 1426H731" className="dm7c-box" />
      <path d="M689 1421H708V1431H689ZM671 1441H689V1451H671ZM708 1441H726V1451H708Z" fill="#e4e4e4" /><path d="M698 1431V1436M680 1441V1436H717V1441M671 1436H726" className="dm7c-mark" strokeWidth={2} />
      <Rj x={590} /><Rj x={720} /><Screw x={531} y={1519} /><Screw x={866} y={1519} />
    </g>
  )
})

/** The power switch [ I ] / [ O ] turns the unit on and off (OM p.7). */
export function CtlRear({ label, on = true, onPower }: { label: string; on?: boolean; onPower?: (on: boolean) => void }) {
  return (
    <svg className="dm7-rear" width={C.width} height={C.height} viewBox="0 0 967 1668" role="img" aria-label={`${label} · DM7 Control rear`}>
      <CtlRearArt on={on} />
      {onPower && <rect data-key="ctl-power" role="switch" aria-checked={on} aria-label="POWER" x={118} y={1177} width={111} height={178} className="dm7-s-hitbox dm7c-power" onClick={() => onPower(!on)} />}
    </svg>
  )
}
