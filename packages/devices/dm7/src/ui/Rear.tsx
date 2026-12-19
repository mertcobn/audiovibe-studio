// DM7 rear panel (OM p12-13), drawn 1:1 in the rear photo's pixels (foto-arka.jpg crop x 166…1833,
// y 657…1342 = the canvas). Audio jacks take cables (the panel owns them; this view draws the plugs and
// reports clicks); Dante, TC, word clock, GPI, USB, Ethernet and power are drawn only.

import type { JackState } from '@audiovibe/device-kit'
import { Defs, Ids, Plug, Screw, XlrFemale, XlrMale } from '@audiovibe/device-kit/ui'
import { useId } from 'react'
import { DM7_REAR_CANVAS as C, jackName } from '../layout'
import { REAR_DM7, REAR_YAMAHA } from './rearLogos'

export interface Dm7RearProps {
  label: string
  jacks?: Record<string, JackState>
  selected?: string | null
  onJack?: (id: string) => void
}

const R = 19
const OUT_X = [325, 375, 425, 475, 525, 575, 625, 675] // OMNI OUT 8…1 and 16…9, right to left
const IN_A = [762, 812, 861, 911, 961, 1010, 1060, 1110] // INPUT 24…17 and 32…25
const IN_B = [1202, 1252, 1302, 1352, 1402, 1452, 1501, 1550] // INPUT 8…1 and 16…9
const ROW1 = 368
const ROW2 = 436
const down = (top: number) => Array.from({ length: 8 }, (_, i) => top - i)

type Kind = 'xlrf' | 'xlrm'
const JACKS: { id: string; x: number; y: number; kind: Kind; num: string }[] = [
  ...down(8).map((n, i) => ({ id: `OUT${n}`, x: OUT_X[i], y: ROW1, kind: 'xlrm' as Kind, num: `${n}` })),
  ...down(16).map((n, i) => ({ id: `OUT${n}`, x: OUT_X[i], y: ROW2, kind: 'xlrm' as Kind, num: `${n}` })),
  ...down(24).map((n, i) => ({ id: `IN${n}`, x: IN_A[i], y: ROW1, kind: 'xlrf' as Kind, num: `${n}` })),
  ...down(32).map((n, i) => ({ id: `IN${n}`, x: IN_A[i], y: ROW2, kind: 'xlrf' as Kind, num: `${n}` })),
  ...down(8).map((n, i) => ({ id: `IN${n}`, x: IN_B[i], y: ROW1, kind: 'xlrf' as Kind, num: `${n}` })),
  ...down(16).map((n, i) => ({ id: `IN${n}`, x: IN_B[i], y: ROW2, kind: 'xlrf' as Kind, num: `${n}` })),
  { id: 'AESOUT34', x: 712, y: 521, kind: 'xlrm', num: '' },
  { id: 'AESIN34', x: 762, y: 521, kind: 'xlrf', num: '' },
  { id: 'AESOUT12', x: 812, y: 521, kind: 'xlrm', num: '' },
  { id: 'AESIN12', x: 861, y: 521, kind: 'xlrf', num: '' },
]

/** The square black flange of a panel XLR with its two screws. */
function Flange({ x, y }: { x: number; y: number }) {
  return (
    <g>
      <rect x={x - 23} y={y - 23} width={46} height={46} rx={3} className="dm7-flange" />
      <circle cx={x - 18} cy={y + 18} r={2.6} className="dm7-flange-screw" />
      <circle cx={x + 18} cy={y + 18} r={2.6} className="dm7-flange-screw" />
    </g>
  )
}

/** The white number tab over a jack (number at the left over inputs, at the right over outputs). */
function Tab({ x, y, num, kind }: { x: number; y: number; num: string; kind: Kind }) {
  return (
    <g>
      <rect x={x - 23} y={y - 40} width={46} height={9} rx={1.5} className="dm7-tab" />
      <text x={kind === 'xlrm' ? x + 15 : x - 15} y={y - 32.6} className="dm7-tab-num">{num}</text>
    </g>
  )
}

function Bnc({ x, y }: { x: number; y: number }) {
  return (
    <g>
      <circle cx={x} cy={y} r={12} className="dm7-bnc" />
      <circle cx={x} cy={y} r={8} className="dm7-bnc-in" />
      <circle cx={x} cy={y} r={2.2} className="dm7-pin" />
    </g>
  )
}

function EtherCon({ x, y }: { x: number; y: number }) {
  return (
    <g>
      <circle cx={x} cy={y} r={21} className="dm7-ethercon" />
      <rect x={x - 11} y={y - 9} width={22} height={18} rx={2} className="dm7-rj" />
      <rect x={x - 5} y={y + 7} width={10} height={4} className="dm7-rj-clip" />
      <rect x={x - 4} y={y - 27} width={8} height={7} rx={1} className="dm7-latch" />
    </g>
  )
}

export function Dm7Rear({ label, jacks = {}, selected = null, onJack }: Dm7RearProps) {
  const prefix = 'dm7r' + useId().replace(/[^a-zA-Z0-9]/g, '')
  return (
    <Ids.Provider value={prefix}>
      <svg className="rio-root dm7-rear" width={C.width} height={C.height} viewBox={`0 0 ${C.width} ${C.height}`} role="img" aria-label={`${label} · DM7 rear`}>
        <Defs prefix={prefix} />
        <linearGradient id={`${prefix}-top`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#676767" />
          <stop offset="0.75" stopColor="#5a5a5a" />
          <stop offset="1" stopColor="#424242" />
        </linearGradient>
        <linearGradient id={`${prefix}-cap`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#1b1b1b" />
          <stop offset="0.5" stopColor="#4d4d4d" />
          <stop offset="1" stopColor="#2c2c2c" />
        </linearGradient>

        {/* feet, the body with its rounded end caps, the sloping top, the face and the lower deck */}
        {[[66, 104], [1564, 1601]].map(([a, b]) => <rect key={a} x={a} y={640} width={b - a} height={44} rx={5} className="dm7-foot" />)}
        <path d="M40 30 Q40 6 70 6 H1598 Q1628 6 1628 30 L1660 230 Q1666 260 1664 300 V620 Q1664 652 1634 652 H34 Q4 652 4 620 V300 Q2 260 8 230 Z" className="dm7-rear-body" />
        <path d={`M44 8 H1624 L1636 128 H32 Z`} fill={`url(#${prefix}-top)`} />
        <path d="M8 230 Q2 260 4 300 V620 Q4 650 32 651 H44 V128 H32 Z" fill={`url(#${prefix}-cap)`} />
        <path d="M1660 230 Q1666 260 1664 300 V620 Q1664 650 1636 651 H1624 V128 H1636 Z" fill={`url(#${prefix}-cap)`} />
        <rect x={44} y={128} width={1580} height={348} className="dm7-rear-face" />
        <rect x={44} y={476} width={1580} height={174} className="dm7-rear-deck" />
        <line x1={44} y1={128.5} x2={1624} y2={128.5} className="dm7-rear-edge" />
        {[86, 284, 481, 678, 876, 1108, 1337, 1568].map((x) => <Screw key={x} x={x} y={190} r={4} />)}
        {[56, 1612].map((x) => <Screw key={x} x={x} y={274} r={4} />)}
        <path d={REAR_YAMAHA} className="dm7-logo" fillRule="evenodd" />
        <path d={REAR_DM7} className="dm7-logo" fillRule="evenodd" />

        {/* OMNI OUT and INPUT frames */}
        <rect x={292} y={324} width={410} height={146} rx={4} className="dm7-frame" />
        <text x={697} y={319} className="dm7-sec" textAnchor="end">OMNI OUT +4dBu</text>
        <rect x={734} y={320} width={406} height={150} rx={4} className="dm7-frame" />
        <rect x={1172} y={320} width={410} height={150} rx={4} className="dm7-frame" />
        <path d="M1500 320 V310 H1582 V320" className="dm7-frame" />
        <text x={1541} y={318} className="dm7-sec">INPUT</text>

        {/* AES/EBU, TC IN, WORD CLOCK, GPI */}
        <rect x={680} y={480} width={210} height={74} rx={3} className="dm7-frame" />
        <text x={684} y={477} className="dm7-sec" textAnchor="start">AES/EBU</text>
        {[[712, 'OUT', '3/4'], [762, 'IN', '3/4'], [812, 'OUT', '1/2'], [861, 'IN', '1/2']].map(([x, t, n]) => (
          <g key={x}>
            {/* the photo: an outlined OUT / IN under each jack, a white number bar over OUT, a bracket over IN */}
            <rect x={(x as number) - 14} y={541} width={28} height={9} rx={1} className="dm7-tag-box" />
            <text x={x as number} y={548} className="dm7-tag-text" textAnchor="middle">{t}</text>
            {t === 'OUT'
              ? <rect x={(x as number) - 20} y={484} width={42} height={7} className="dm7-tab" />
              : <path d={`M${(x as number) - 20} 491 V484 H${(x as number) + 22}`} className="dm7-frame" />}
            <text x={(x as number) + 17} y={490} className={t === 'OUT' ? 'dm7-tab-num' : 'dm7-sec'} textAnchor="end">{n}</text>
          </g>
        ))}
        <rect x={893} y={480} width={72} height={74} rx={3} className="dm7-frame" />
        <text x={929} y={490} className="dm7-sec">TC IN</text>
        <Flange x={929} y={521} />
        <XlrFemale x={929} y={521} r={R} />
        <rect x={968} y={480} width={94} height={74} rx={3} className="dm7-frame" />
        <text x={1015} y={490} className="dm7-sec">WORD CLOCK</text>
        <text x={990} y={505} className="dm7-sec">OUT</text>
        <text x={1040} y={505} className="dm7-sec">IN</text>
        <Bnc x={990} y={528} />
        <Bnc x={1040} y={528} />
        <text x={1040} y={551} className="dm7-xs">75Ω TERMINATED</text>
        <rect x={1065} y={480} width={84} height={74} rx={3} className="dm7-frame" />
        <text x={1107} y={490} className="dm7-sec">GPI</text>
        <path d="M1081 519 H1133 L1128 541 H1086 Z" className="dm7-dsub" />
        {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => <circle key={`a${i}`} cx={1087 + i * 5.6} cy={526} r={1.3} className="dm7-pin" />)}
        {[0, 1, 2, 3, 4, 5, 6].map((i) => <circle key={`b${i}`} cx={1090 + i * 5.6} cy={534} r={1.3} className="dm7-pin" />)}
        <circle cx={1073} cy={530} r={3} className="dm7-flange-screw" />
        <circle cx={1141} cy={530} r={3} className="dm7-flange-screw" />

        {/* Dante, USB TO HOST, Ethernet */}
        <rect x={884} y={560} width={174} height={82} rx={3} className="dm7-frame" />
        <text x={917} y={571} className="dm7-sec">PRIMARY</text>
        <text x={972} y={571} className="dm7-sec">SECONDARY</text>
        <text x={1023} y={574} className="dm7-dante">⦾Dante</text>
        <EtherCon x={917} y={607} />
        <EtherCon x={972} y={607} />
        {[1005, 1017, 1033, 1045].map((x, i) => (
          <g key={x}>
            <text x={x} y={590} className="dm7-xs">{i % 2 ? '1G' : 'LINK/ACT'}</text>
            <circle cx={x} cy={608} r={2.4} className="dm7-rear-led" />
          </g>
        ))}
        <rect x={1061} y={560} width={38} height={82} rx={3} className="dm7-frame" />
        <text x={1080} y={572} className="dm7-sec">USB</text>
        <text x={1080} y={580} className="dm7-sec">TO</text>
        <text x={1080} y={588} className="dm7-sec">HOST</text>
        <rect x={1074} y={619} width={12} height={5} rx={2.5} className="dm7-usbc" />
        <rect x={1101} y={560} width={46} height={82} rx={3} className="dm7-frame" />
        <rect x={1110} y={565} width={28} height={10} className="dm7-tab" />
        <rect x={1108} y={606} width={30} height={28} rx={2} className="dm7-rj" />
        <rect x={1117} y={630} width={12} height={5} className="dm7-rj-clip" />

        {/* PY slot */}
        <rect x={607} y={556} width={270} height={90} rx={3} className="dm7-pyslot" />
        <text x={647} y={574} className="dm7-sec">PY</text>
        {[620, 864].map((x) => <Screw key={x} x={x} y={600} r={4} />)}

        {/* fan, power inlets and switches */}
        <rect x={56} y={484} width={188} height={168} rx={4} className="dm7-fan" />
        {[78, 66, 54, 42, 30, 18].map((r) => <circle key={r} cx={150} cy={568} r={r} className="dm7-fan-ring" />)}
        {[0, 45, 90, 135].map((a) => (
          <line key={a} x1={150 - 80 * Math.cos((a * Math.PI) / 180)} y1={568 - 80 * Math.sin((a * Math.PI) / 180)} x2={150 + 80 * Math.cos((a * Math.PI) / 180)} y2={568 + 80 * Math.sin((a * Math.PI) / 180)} className="dm7-fan-ring" />
        ))}
        {[[76, 504], [224, 504], [76, 632], [224, 632]].map(([x, y]) => (
          <g key={`${x}${y}`}><circle cx={x} cy={y} r={12} className="dm7-fan-boss" /><circle cx={x} cy={y} r={4} className="dm7-flange-screw" /></g>
        ))}
        {[[250, 'B'], [480, 'A']].map(([x, t]) => (
          <g key={t as string}>
            <rect x={x as number} y={497} width={92} height={54} rx={22} className="dm7-inlet-plate" />
            <path d={`M${(x as number) + 26} ${508} H${(x as number) + 66} V${532} L${(x as number) + 58} ${542} H${(x as number) + 34} L${(x as number) + 26} ${532} Z`} className="dm7-iec" />
            {[34, 46, 58].map((d, i) => <rect key={d} x={(x as number) + d - 2} y={i === 1 ? 516 : 524} width={4} height={10} className="dm7-pin" />)}
            <text x={(x as number) + 46} y={490} className="dm7-sec">{t}</text>
            {[[10, 524], [82, 524], [18, 503], [74, 503], [18, 545], [74, 545]].map(([dx, yy]) => (
              <circle key={`${dx}${yy}`} cx={(x as number) + dx} cy={yy} r={dx === 10 || dx === 82 ? 3.2 : 2.6} className="dm7-flange-screw" />
            ))}
          </g>
        ))}
        {[366, 428].map((x) => (
          <g key={x}>
            <rect x={x} y={480} width={45} height={76} rx={3} className="dm7-switch" />
            <rect x={x + 8} y={492} width={29} height={52} rx={2} className="dm7-rocker" />
            <text x={x - 6} y={490} className="dm7-sec">I</text>
            <text x={x - 6} y={555} className="dm7-sec">⏻</text>
          </g>
        ))}
        <circle cx={295} cy={570} r={9} className="dm7-ground" />
        <path d="M290 570 H300 M295 565 V575" className="dm7-ground-cross" />
        <text x={285} y={645} className="dm7-xs">⚠ INPUT : 240W</text>

        {/* audio jacks */}
        {JACKS.map((j) => (
          <g key={`f${j.id}`}>
            <Flange x={j.x} y={j.y} />
            {j.num && <Tab x={j.x} y={j.y} num={j.num} kind={j.kind} />}
          </g>
        ))}
        {JACKS.map((j) => {
          const plugged = !!jacks[j.id]?.plugged
          return (
            <g key={j.id} data-jack={j.id} className={`dm7-jack${selected === j.id ? ' is-selected' : ''}`} role="button" aria-label={jackName(j.id)}
              onClick={() => onJack?.(j.id)}>
              {j.kind === 'xlrf' ? <XlrFemale x={j.x} y={j.y} r={R} /> : <XlrMale x={j.x} y={j.y} r={R} />}
              {plugged && <Plug x={j.x} y={j.y} r={R} />}
              <circle cx={j.x} cy={j.y} r={R * 1.3} className="dm7-hit" />
              {selected === j.id && <circle cx={j.x} cy={j.y} r={R * 1.35} className="dm7-jack-ring" />}
            </g>
          )
        })}
      </svg>
    </Ids.Provider>
  )
}
