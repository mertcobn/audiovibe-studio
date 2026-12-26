// DM7 rear panel (OM p12-13), drawn in the rear photo's pixels (foto-arka.jpg crop x 166…1833,
// y 657…1342 = the canvas): places, sizes and tones are read off the photo. Audio jacks take cables (the
// panel owns them; this view draws the plugs and reports clicks); the rest is drawn only.

import type { JackState } from '@audiovibe/device-kit'
import { Defs, Ids, Plug } from '@audiovibe/device-kit/ui'
import { memo, useId } from 'react'
import { DM7_REAR_CANVAS as C, jackName } from '../layout'
import { REAR_DM7, REAR_YAMAHA } from './rearLogos'

export interface Dm7RearProps {
  label: string
  jacks?: Record<string, JackState>
  selected?: string | null
  onJack?: (id: string) => void
}

const W = C.width
const R = 19
const seq = (x: number) => Array.from({ length: 8 }, (_, i) => x + i * 49.62)
const OUT_X = seq(323.6) // OMNI OUT 8…1 and 16…9, left to right
const IN_A = seq(762.9) // INPUT 24…17 and 32…25
const IN_B = seq(1202.6) // INPUT 8…1 and 16…9
const ROWS = [369, 437.7]
const AES_Y = 520

type Kind = 'xlrf' | 'xlrm'
interface Jack { id: string; x: number; y: number; kind: Kind; num: string; end?: boolean }
const bank = (pre: 'OUT' | 'IN', xs: number[], tops: [number, number]): Jack[] =>
  ROWS.flatMap((y, r) => xs.map((x, i) => ({ id: `${pre}${tops[r] - i}`, x, y, kind: pre === 'OUT' ? 'xlrm' : 'xlrf', num: `${tops[r] - i}`, end: i === 7 })))
const JACKS: Jack[] = [
  ...bank('OUT', OUT_X, [8, 16]), ...bank('IN', IN_A, [24, 32]), ...bank('IN', IN_B, [8, 16]),
  { id: 'AESOUT34', x: 712.3, y: AES_Y, kind: 'xlrm', num: '3/4' },
  { id: 'AESIN34', x: 762, y: AES_Y, kind: 'xlrf', num: '3/4' },
  { id: 'AESOUT12', x: 811.6, y: AES_Y, kind: 'xlrm', num: '1/2' },
  { id: 'AESIN12', x: 861.3, y: AES_Y, kind: 'xlrf', num: '1/2', end: true },
]

/** Lettering on the panel; `m` stretches it to the width measured on the photo. */
function T({ x, y, s, k, m, a, w }: { x: number; y: number; s: string; k: number; m?: number; a?: 'start' | 'end'; w?: number }) {
  return <text x={x} y={y} fontSize={k} fontWeight={w} className="dm7-r-t" style={a && { textAnchor: a }} textLength={m} lengthAdjust={m ? 'spacingAndGlyphs' : undefined}>{s}</text>
}

function Cross({ x, y, r = 5.6, soft }: { x: number; y: number; r?: number; soft?: boolean }) {
  const k = r * 0.5
  return (
    <g transform={`translate(${x} ${y})`}>
      <circle cy={0.7} r={r + 0.5} className="dm7-r-shade" />
      <circle r={r} fill="url(#dm7r-screw)" />
      <path d={soft ? `M${-k} 0H${k}M0 ${-k}V${k}` : `M${-k} ${-k}L${k} ${k}M${k} ${-k}L${-k} ${k}`} className="dm7-r-slot" strokeWidth={r * 0.34} />
    </g>
  )
}

/** The number tab over a jack: filled over outputs, outlined over inputs, its right side running down. */
function Tab({ j }: { j: Jack }) {
  const aes = j.id.startsWith('AES')
  const x = j.x - (aes ? 22 : 23.4)
  const y = aes ? AES_Y - 37 : j.y - 42
  const x2 = j.x + (aes ? 24.4 : 23)
  const drop = y + (j.end ? 20.6 : 15.6)
  return (
    <g>
      <path d={`M${x + 1} ${y}H${x2 - 5}Q${x2} ${y} ${x2} ${y + 6}V${drop}`} className="dm7-r-line" />
      <path d={`M${x} ${y}H${x2 - 5}Q${x2} ${y} ${x2} ${y + 6}V${y + 13}Q${x2} ${y + 10} ${x2 - 4} ${y + 9.6}H${x}Z`} className={j.kind === 'xlrm' ? 'dm7-r-tab' : 'dm7-r-taboutline'} />
      <text x={x2 - 4.2} y={y + 8.3} className={j.kind === 'xlrm' ? 'dm7-r-num is-dark' : 'dm7-r-num'}>{j.num}</text>
    </g>
  )
}

/** The metal PUSH latch of a Neutrik socket, over a ring of radius 23. */
const Push = ({ low }: { low?: boolean }) => (
  <g transform={low ? 'translate(0 3.6)' : undefined}>
    {!low && <path d="M-15.5 -30.6q0 -1.8 1.8 -1.8H13.7q1.8 0 1.8 1.8t-1.8 1.8H-13.7q-1.8 0 -1.8 -1.8Z" className="dm7-r-black" />}
    {!low && <path d="M-10.3 -19.6Q0 -25 10.3 -19.6" className="dm7-r-latchedge" />}
    <path d="M-7.6 -36.4H7.6Q10.4 -36.4 10.4 -33.6V-29.6Q10.4 -26 7 -25Q5.2 -24.4 5.6 -21.6H-5.6Q-5.2 -24.4 -7 -25Q-10.4 -26 -10.4 -29.6V-33.6Q-10.4 -36.4 -7.6 -36.4Z" fill="url(#dm7r-latch)" />
    <text y={-28.3} className="dm7-r-push">PUSH</text>
  </g>
)

/** XLR socket; the AES and TC ones have a bright metal ring. */
function Female({ metal }: { metal?: boolean }) {
  return (
    <g>
      <circle r={23.6} className="dm7-r-shade" />
      <circle r={22.6} className={metal ? 'dm7-r-metalring' : 'dm7-r-ring'} />
      <circle r={20.6} className="dm7-r-black" />
      <circle cy={-1} r={16.8} fill="url(#dm7r-face)" />
      <path d="M-13 -11.4A17.2 17.2 0 0 1 13 -11.4" className="dm7-r-faceedge" />
      <Push low={metal} />
      {[[-8.2, 0], [8.2, 0], [0, 9.2]].map(([x, y]) => <ellipse key={x} cx={x} cy={y} rx={3} ry={2.8} className="dm7-r-hole" />)}
    </g>
  )
}

function Male({ slot = true }: { slot?: boolean }) {
  return (
    <g>
      {slot && <rect x={-14.8} y={-30.4} width={29.4} height={4.2} rx={2} className="dm7-r-black" />}
      <circle r={23.6} className="dm7-r-shade" />
      <circle r={22.8} fill="url(#dm7r-male)" />
      <circle r={17.4} className="dm7-r-black" />
      <circle cx={1} cy={2} r={14.8} className="dm7-r-malebed" />
      <path d="M-15 -6A16.4 16.4 0 0 1 13 -11.6" className="dm7-r-malelip" />
      <circle cx={0.8} cy={-8.8} r={2.9} className="dm7-r-seal" />
      <text y={-1.4} className="dm7-r-neutrik">NEUTRIK</text>
      {([[-8.4, 0, '1'], [8.4, 0, '2'], [0, 8, '3']] as const).map(([x, y, n]) => (
        <g key={n}>
          <rect x={x - 1.6} y={y} width={3.2} height={4.4} rx={1.5} className="dm7-r-pinside" />
          <ellipse cx={x} cy={y} rx={1.9} ry={1.7} className="dm7-r-pin" />
          <text x={n === '3' ? 0.4 : x * 0.94} y={n === '3' ? 5.6 : 8.8} className="dm7-r-pinno">{n}</text>
        </g>
      ))}
    </g>
  )
}

const JackArt = memo(function JackArt({ j }: { j: Jack }) {
  const metal = j.id.startsWith('AES')
  return (
    <g>
      <Tab j={j} />
      <g transform={`translate(${j.x} ${j.y})`}>
        {j.kind === 'xlrf' ? <Female metal={metal} /> : <Male slot={!metal} />}
        <Cross x={-21} y={-21} /><Cross x={20.8} y={20.6} />
      </g>
    </g>
  )
})

function EtherCon({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <circle r={23.6} className="dm7-r-shade" />
      <circle r={22.4} className="dm7-r-metalring" />
      <circle r={20.6} className="dm7-r-black" />
      <circle r={17.6} className="dm7-r-ethface" />
      <path d="M-12.4 -7.6H12.4V6.6H7.6V10H4.2V13H-4.2V10H-7.6V6.6H-12.4Z" className="dm7-r-black" />
      <path d="M-12.4 6.6H-7.6V10H-4.2V13H4.2V10H7.6V6.6H12.4" className="dm7-r-ethlip" />
      <Push low />
      <Cross x={-21} y={-21} /><Cross x={20.8} y={20.6} />
    </g>
  )
}

function Bnc({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <Cross x={0} y={-22.4} soft />
      <circle cy={0.8} r={14.6} className="dm7-r-shade" />
      <circle r={13.8} fill="url(#dm7r-brass)" />
      <circle r={11.4} className="dm7-r-bncline" />
      <circle r={9.4} fill="url(#dm7r-brass2)" />
      <circle r={8} className="dm7-r-black" />
      <circle r={6.5} className="dm7-r-bncwhite" />
      <circle cy={0.4} r={1.5} className="dm7-r-bncpin" />
    </g>
  )
}

/** Mains inlet, its panel screws; `side` is where the lower screw sits. */
function Inlet({ x, side }: { x: number; side: -1 | 1 }) {
  return (
    <g transform={`translate(${x} 523)`}>
      <Cross x={-42} y={-32} soft /><Cross x={42} y={-32} soft /><Cross x={42 * side} y={28} soft />
      <path d="M-27 -23.6H27Q31 -23.6 33 -20L47 -11Q53 -6 53 0T47 11L33 20Q31 23.6 27 23.6H-27Q-31 23.6 -33 20L-47 11Q-53 6 -53 0T-47 -11L-33 -20Q-31 -23.6 -27 -23.6Z" className="dm7-r-inlet" />
      <path d="M-33 -20L-47 -11Q-53 -6 -53 0M-30 -23H30" className="dm7-r-inlethi" />
      <rect x={-33} y={-21.6} width={66} height={43.4} rx={5} className="dm7-r-inletbox" />
      <path d="M-27.4 -18.4H27.4V4.6L15.6 19.4H-15.6L-27.4 4.6Z" className="dm7-r-iec" />
      <path d="M-14.6 19.4H14.6L27.4 3" className="dm7-r-iechi" />
      {[[-14.8, -4], [14.8, -4], [0, 4.6]].map(([px, py]) => <g key={px}><rect x={px - 2.6} y={py - 5} width={5.2} height={9} className="dm7-r-black" /><rect x={px - 1.3} y={py - 2.4} width={2.6} height={5.2} fill="#ece6cf" /></g>)}
      <Cross x={-42} y={0} r={5.8} /><Cross x={42} y={0} r={5.8} />
    </g>
  )
}

function Switch({ x }: { x: number }) {
  return (
    <g transform={`translate(${x} 485)`}>
      <rect width={45.2} height={73} rx={2.6} className="dm7-r-black" />
      <path d="M1.4 1.4H43.8L41 5.4H4.2Z" className="dm7-r-swtop" />
      <path d="M4.2 5.4H8L10 26Q11 34 8.6 41V56H1.8L4.2 40Z" fill="url(#dm7r-swside)" />
      <path d="M41 5.4H37.2L35.2 26Q34.2 34 36.6 41V56H43.4L41 40Z" fill="url(#dm7r-swside)" />
      <rect x={10.4} y={14} width={24.4} height={49} rx={1.6} fill="url(#dm7r-rocker)" />
      <path d="M1.6 64H43.6V71H1.6Z" className="dm7-r-swfoot" />
    </g>
  )
}

const POWER = 'M-2.3 -3A4.1 4.1 0 1 0 2.3 -3M0 -5V-0.6'
/** The wires of the fan guard: pairs from each corner boss, woven at the middle. */
const WIRES = 'M93 497.5L151 558.6M81 507L150.6 576.6M219 498L150 567.4M230 507.4L167.4 568M83 635L141.6 577.4M94.4 643.6L159.8 578M160.2 567L229.6 636.6M160.2 585.4L219.6 645'
const FAN = { x: 155.4, y: 571.1 }

function Fan() {
  return (
    <g>
      <path d="M113 488H198L238 528V614L198 653H113L73 614V528Z" className="dm7-r-fanplate" />
      <circle cx={FAN.x} cy={FAN.y} r={82} className="dm7-r-black" />
      {[0, 60, 120, 180, 240, 300].map((a) => <path key={a} d="M20 -6Q52 -16 78 2L76 26Q48 6 22 8Z" transform={`translate(${FAN.x} ${FAN.y}) rotate(${a + 42})`} className="dm7-r-blade" />)}
      <circle cx={FAN.x} cy={FAN.y} r={22} className="dm7-r-hub" />
      {[['dm7-r-wireshade', 1], ['dm7-r-wire', 0], ['dm7-r-wirehi', -0.5]].map(([c, d]) => (
        <g key={c} className={c as string} transform={`translate(${(d as number) * 0.6} ${d})`}>
          {[82.2, 70, 57.6, 45.2, 32.8, 20].map((r) => <circle key={r} cx={FAN.x} cy={FAN.y} r={r} />)}
          <path d={WIRES} />
        </g>
      ))}
      {[[80, 495.7], [230.9, 495.7], [80.4, 646], [231.4, 646]].map(([x, y]) => (
        <g key={`${x}${y}`} transform={`translate(${x} ${y})`}>
          <circle cx={0.8} cy={1.4} r={13} className="dm7-r-shade" />
          <circle r={12.6} fill="url(#dm7r-boss)" />
          <circle cy={0.8} r={7.8} fill="url(#dm7r-bossin)" />
          <path d="M-3.4 -2.4L3.4 4.4M3.4 -2.4L-3.4 4.4" className="dm7-r-bossslot" />
        </g>
      ))}
    </g>
  )
}

/** One end cheek (the left one; the right one is its mirror). */
function Cheek() {
  return (
    <g>
      <path d="M50 0.4H40Q22 4 21 24L7.4 126Q2 180 1.2 246L0.4 270L4 362L7.6 414L3.2 520L2.6 570L5 606Q7.6 632 17 654Q24 662.6 40 663.4V110Z" className="dm7-r-black" />
      {/* the lid's end */}
      <path d="M49 0.8H40Q23 4.4 21.8 24L9.4 116Q16 110 39 110L48.4 4Z" fill="url(#dm7r-lidend)" />
      <path d="M22 26Q23 6 40 2H48" className="dm7-r-cheekhi is-dim" />
      {/* the front cheek with its bevel, and the grip sunk in it */}
      <path d="M38 110.6Q9.4 107 7.6 137Q3 190 1.6 250L1.4 270L28 272Q19 276 17.4 300L6.8 405V430L3.8 520V570Q4 640 22 656Q29 662.6 38 662.6Z" fill="url(#dm7r-cheek)" />
      <path d="M38 110.6Q9.4 107 7.6 137Q3 190 1.6 250L1.4 270L28 272Q19 276 17.4 300L6.8 405V430L3.8 520V570Q4 640 22 656Q29 662.6 38 662.6Z" fill="url(#dm7r-cheekx)" />
      <path d="M38.4 111.8H30Q11 111 9.4 139Q4.6 192 3 262" className="dm7-r-cheekhi" />
      <path d="M1 271.4H28Q19.6 276 18 300Q14.6 336 6.6 402L4.4 362Z" className="dm7-r-grip" />
      <path d="M27 273Q21 278 19.4 300L8 405V430L5 520V570Q5 604 10.6 630" className="dm7-r-cheekhi is-grip" />
      <path d="M49.4 3L39.4 104V663" className="dm7-r-gap" />
      {[189, 478, 640].map((y) => <rect key={y} x={37.6} y={y} width={4} height={y === 478 ? 8 : 5} className="dm7-r-black" />)}
    </g>
  )
}

/** Everything that never changes. */
const Panel = memo(function Panel() {
  return (
    <g>
      <path d="M68.6 660H125L122 682Q121 686 116 686H77Q72 686 71 681Z" className="dm7-r-black" />
      <path d="M68.6 660H125L122 682Q121 686 116 686H77Q72 686 71 681Z" className="dm7-r-black" transform={`matrix(-1 0 0 1 ${W + 0.6} 0)`} />
      <path d={`M48.6 2.6H${W - 48.6}L${W - 39} 112V663.4H39V112Z`} fill="#0a0a0a" />
      <path d={`M50.2 3.6H${W - 50.2}L${W - 40.6} 112H40.6Z`} fill="url(#dm7r-lid)" />
      <rect x={40.4} y={110.6} width={W - 80.8} height={69.6} fill="url(#dm7r-band)" />
      <rect x={40.4} y={110.8} width={W - 80.8} height={2.8} fill="url(#dm7r-crease)" />
      <rect x={40.4} y={182} width={W - 80.8} height={480.6} fill="url(#dm7r-face1)" />
      <rect x={40.4} y={182} width={W - 80.8} height={480.6} fill="url(#dm7r-ends)" />
      <rect x={40.4} y={3.6} width={W - 80.8} height={659} filter="url(#dm7r-grain)" opacity={0.5} clipPath="url(#dm7r-clip)" />
      <Cheek /><g transform={`matrix(-1 0 0 1 ${W} 0)`}><Cheek /></g>

      {[84.5, 282, 481, 678.8, 876.6, 1108.4, 1340.4, 1573].map((x) => <Cross key={x} x={x} y={195} r={5.4} />)}
      {[63.6, W - 63.6].map((x) => <circle key={x} cx={x} cy={279} r={6.8} className="dm7-r-black" />)}
      <path d={REAR_YAMAHA} className="dm7-logo" fillRule="evenodd" />
      <path d={REAR_DM7} className="dm7-logo" fillRule="evenodd" />

      {/* OMNI OUT and INPUT */}
      <path d="M698 319H298Q294 319 294 323V465Q294 469.2 298 469.2H696.6Q700.6 469.2 700.6 465V315" className="dm7-r-line" />
      <path d="M618.4 319.6V312Q618.4 309 621.4 309H698.4Q701.4 309 701.4 312V319.6Z" className="dm7-r-tab" />
      <text x={660} y={317.6} fontSize={8.6} textLength={75} lengthAdjust="spacingAndGlyphs" className="dm7-r-num is-dark is-mid">OMNI OUT +4dBu</text>
      <path d="M1495.6 319V312.4Q1495.6 309.6 1498.6 309.6H1577Q1580 309.6 1580 312.4V465Q1580 469.2 1576 469.2H737Q733 469.2 733 465V323Q733 319 737 319H1580" className="dm7-r-line" />
      <T x={1537.4} y={317.6} s="INPUT" k={8.4} m={28} />

      {/* AES/EBU, TC IN, WORD CLOCK, GPI */}
      <path d="M677.6 490.6H629.6Q627.8 490.6 627.8 488.6V482Q627.8 480.2 629.6 480.2H895Q899 480.2 899 484V554Q899 558 895 558H681.6Q677.6 558 677.6 554V480.2" className="dm7-r-line" />
      <T x={652.8} y={488.4} s="AES/EBU" k={8.4} m={41} />
      {[[712.3, 'OUT'], [762.6, 'IN'], [811.6, 'OUT'], [861.6, 'IN']].map(([x, t]) => (
        <g key={x}>
          <rect x={(x as number) - 13} y={546.4} width={26} height={9.6} rx={1.8} className={t === 'OUT' ? 'dm7-r-tab' : 'dm7-r-line'} />
          <text x={x as number} y={554} className={t === 'OUT' ? 'dm7-r-num is-dark is-mid' : 'dm7-r-num is-mid'}>{t}</text>
        </g>
      ))}
      <path d="M918 483.4H905.6Q901.6 483.4 901.6 487V554Q901.6 558 905.6 558H959Q963 558 963 554V487Q963 483.4 959 483.4H946" className="dm7-r-line" />
      <T x={932} y={485.8} s="TC IN" k={8.4} m={25} />
      <g transform={`translate(932.4 ${AES_Y})`}><Female metal /><Cross x={-21.4} y={-20.6} r={4.8} soft /><Cross x={20.4} y={21} r={4.8} soft /></g>
      <path d="M977 483.4H970Q966 483.4 966 487V554Q966 558 970 558H1054Q1058 558 1058 554V487Q1058 483.4 1054 483.4H1046" className="dm7-r-line" />
      <T x={1011.6} y={485.8} s="WORD CLOCK" k={8.4} m={63} />
      <T x={984.6} y={499} s="OUT" k={8.4} m={19} /><T x={1033.4} y={499} s="IN" k={8.4} m={9} />
      <Bnc x={984.6} y={532} /><Bnc x={1033.4} y={532} />
      <T x={1029.6} y={553} s="75Ω TERMINATED" k={5.4} m={51} />
      <path d="M1093 483.4H1065Q1061 483.4 1061 487V554Q1061 558 1065 558H1143.6Q1147.6 558 1147.6 554V487Q1147.6 483.4 1143.6 483.4H1115" className="dm7-r-line" />
      <T x={1104} y={485.8} s="GPI" k={8.4} m={16} />
      {[1067.6, 1138].map((x) => <g key={x} transform={`translate(${x} 534.8)`}><path d="M0 -6.4L5.4 -3.2V3.2L0 6.4L-5.4 3.2V-3.2Z" fill="#dcd6bd" /><circle r={2.9} className="dm7-r-black" /></g>)}
      <rect x={1073} y={522} width={60} height={24.4} rx={7} fill="url(#dm7r-dsub)" />
      <path d="M1078 527.4H1128Q1131 527.4 1130.4 530L1128 539Q1127.4 542 1124 542H1082Q1078.6 542 1078 539L1075.6 530Q1075 527.4 1078 527.4Z" className="dm7-r-dsub" />
      {Array.from({ length: 8 }, (_, i) => <circle key={i} cx={1082 + i * 6} cy={531.6} r={1.2} className="dm7-r-hole" />)}
      {Array.from({ length: 7 }, (_, i) => <circle key={i} cx={1085 + i * 6} cy={537.8} r={1.2} className="dm7-r-hole" />)}

      {/* Dante, USB TO HOST, network */}
      <rect x={886} y={564.2} width={172} height={80} rx={4} className="dm7-r-line" />
      <T x={915.4} y={572.4} s="PRIMARY" k={7.4} m={33} /><T x={973} y={572.4} s="SECONDARY" k={7.4} m={44.6} />
      <EtherCon x={916} y={608.2} /><EtherCon x={972.8} y={608.2} />
      <path d="M1003.6 577.8V572Q1003.6 568 1008 568H1013V577.8ZM1006 577.8V573.6Q1006 570.6 1009 570.6H1013M1008.6 577.8V574.6Q1008.6 573 1010 573H1013" className="dm7-r-dante" />
      <T x={1033} y={578.4} s="Dante" k={12.4} m={35} w={500} />
      <T x={1015} y={586.8} s="PRI" k={5.6} m={9} /><T x={1043.4} y={586.8} s="SEC" k={5.6} m={11} />
      <path d="M1007.6 593V589.4H1022V599M1036.2 593V589.4H1050.6V599" className="dm7-r-thin" />
      {[[1007.6, 0], [1036.2, 0], [1022, 1], [1050.6, 1]].map(([x, g]) => (
        <g key={x}>
          {!g && <T x={x} y={600} s="LINK/" k={5.8} m={16} />}
          <T x={x} y={605.8} s={g ? '1G' : 'ACT'} k={5.8} m={g ? 6.4 : 11.4} />
          <circle cx={x} cy={610} r={4.4} fill="#06c36f" opacity={0.16} /><circle cx={x} cy={610} r={2.7} className="dm7-r-led" />
        </g>
      ))}
      <path d="M1069 564.2H1065Q1061 564.2 1061 568V640Q1061 644 1065 644H1098Q1102 644 1102 640V568Q1102 564.2 1098 564.2H1093" className="dm7-r-line" />
      <T x={1081} y={568.4} s="USB" k={8.6} m={18.6} /><T x={1081} y={577.8} s="TO" k={8.6} m={12} /><T x={1081} y={587.4} s="HOST" k={8.6} m={24} />
      <Cross x={1081.2} y={615.4} soft />
      <rect x={1071.4} y={626.4} width={19.6} height={8} rx={4} className="dm7-r-usbc" />
      <path d="M1112 564.2H1109Q1105 564.2 1105 568V640Q1105 644 1109 644H1143.6Q1147.6 644 1147.6 640V568Q1147.6 564.2 1143.6 564.2H1140" className="dm7-r-line" />
      <path d="M1122.6 562.4H1129.4V566.6H1122.6ZM1114.6 570.6H1122.2V575H1114.6ZM1129.6 570.6H1137.4V575H1129.6Z" className="dm7-r-tab" />
      <path d="M1114.6 568.6H1137.4" className="dm7-r-thin" />
      <path d="M1108.6 600.6V606H1142.8V600.6" className="dm7-r-rjtop" />
      <rect x={1109.2} y={607} width={33.4} height={30} fill="url(#dm7r-rj)" />
      <path d="M1112.4 611H1139.4V629H1134.4V632H1130.6V635H1121.2V632H1117.4V629H1112.4Z" className="dm7-r-black" />
      <path d="M1115 614H1137V627H1115Z" fill="#1d1c1a" />

      {/* PY slot */}
      <T x={652.6} y={577.4} s="PY" k={9.2} m={11.6} />
      <rect x={664} y={566} width={211} height={85} rx={2} className="dm7-r-py" />
      {[672, 864].map((x) => <Cross key={x} x={x} y={608.8} r={6} soft />)}

      {/* fan, mains inlets and switches, earth, marks */}
      <Fan />
      <Inlet x={301} side={-1} /><Inlet x={533.2} side={1} />
      <T x={301} y={495.4} s="B" k={10.6} w={700} /><T x={533.2} y={495.4} s="A" k={10.6} w={700} />
      <Switch x={362.8} /><Switch x={426.2} />
      {[355, 479.8].map((x) => <g key={x} className="dm7-r-mark"><path d={`M${x} 487V495.6`} /><path d={POWER} transform={`translate(${x} 552)`} /></g>)}
      <circle cx={301.4} cy={575} r={11} className="dm7-r-earth" /><Cross x={301.4} y={575} r={7.4} />
      <g className="dm7-r-sign">
        <path d="M289.2 616.8L301.4 637.4H277Z" /><path d="M289.8 621.6L286.8 628.6H291L288.8 634.4M287.4 632.4L288.6 635L291 633.4" />
        <path d="M306.4 623V637M309 630.4V637.4M313 624.6L326 628.4M311.4 619H324M321 616.4L325.4 619L321 621.4M313.4 626L311.6 634L316 637.4H322L325.4 628.4M316 620.4L313.6 624.4M320 620.4L317.4 625.6M324 622L321.4 627M309 631H312.4M309 634H312" />
      </g>
      <T x={302} y={645.6} s="INPUT : 240W" k={6.8} m={49.6} />
    </g>
  )
})

const stop = (o: number, c: string, a?: number) => <stop offset={o} stopColor={c} stopOpacity={a} />

function Paints() {
  return (
    <defs>
      <linearGradient id="dm7r-lid" x1="0" y1="0" x2="0" y2="1">{stop(0, '#646464')}{stop(0.3, '#686868')}{stop(1, '#6c6c6c')}</linearGradient>
      <linearGradient id="dm7r-band" x1="0" y1="0" x2="0" y2="1">{stop(0, '#444')}{stop(0.15, '#474747')}{stop(1, '#424242')}</linearGradient>
      <linearGradient id="dm7r-crease" x1="0" y1="0" x2="0" y2="1">{stop(0, '#6e6e6e')}{stop(0.5, '#a0a0a0')}{stop(1, '#5a5a5a')}</linearGradient>
      <linearGradient id="dm7r-face1" x1="0" y1="0" x2="0" y2="1">{stop(0, '#2e2e2e')}{stop(0.01, '#373737')}{stop(0.04, '#3d3d3d')}{stop(0.607, '#3c3c3c')}{stop(0.609, '#353535')}{stop(0.8, '#2d2d2d')}{stop(0.9, '#2b2b2b')}{stop(1, '#2a2a2a')}</linearGradient>
      <linearGradient id="dm7r-ends" x1="0" y1="0" x2="1" y2="0">{stop(0, '#000', 0.22)}{stop(0.006, '#000', 0)}{stop(0.994, '#000', 0)}{stop(1, '#000', 0.22)}</linearGradient>
      <linearGradient id="dm7r-lidend" x1="0" y1="0" x2="1" y2="0">{stop(0, '#2c2c2c')}{stop(0.4, '#454545')}{stop(0.75, '#555')}{stop(1, '#5e5e5e')}</linearGradient>
      <linearGradient id="dm7r-cheek" gradientUnits="userSpaceOnUse" x1="0" y1="110" x2="0" y2="663">{stop(0, '#454545')}{stop(0.3, '#3f3f3f')}{stop(0.52, '#3a3a3a')}{stop(0.68, '#333')}{stop(0.82, '#292929')}{stop(0.95, '#1e1e1e')}{stop(1, '#1a1a1a')}</linearGradient>
      <linearGradient id="dm7r-cheekx" gradientUnits="userSpaceOnUse" x1="33" y1="0" x2="39" y2="0">{stop(0, '#000', 0)}{stop(1, '#000', 0.6)}</linearGradient>
      <linearGradient id="dm7r-latch" x1="0" y1="0" x2="0" y2="1">{stop(0, '#e4dfcc')}{stop(0.5, '#cdc8b3')}{stop(0.75, '#b9b49e')}{stop(1, '#e8e3d0')}</linearGradient>
      <linearGradient id="dm7r-swside" x1="0" y1="0" x2="0" y2="1">{stop(0, '#2c2c2c')}{stop(0.5, '#3c3c3c')}{stop(0.9, '#787878')}{stop(1, '#5a5a5a')}</linearGradient>
      <linearGradient id="dm7r-rocker" x1="0" y1="0" x2="0" y2="1">{stop(0, '#2c2c2c')}{stop(0.03, '#565656')}{stop(0.2, '#444')}{stop(0.24, '#0a0a0a')}{stop(0.55, '#0c0c0c')}{stop(0.8, '#262626')}{stop(1, '#121212')}</linearGradient>
      <linearGradient id="dm7r-dsub" x1="0" y1="0" x2="0" y2="1">{stop(0, '#a49e88')}{stop(0.14, '#f1ead4')}{stop(0.8, '#cfc9b2')}{stop(1, '#8f8a76')}</linearGradient>
      <linearGradient id="dm7r-rj" x1="0" y1="0" x2="0" y2="1">{stop(0, '#cfcab8')}{stop(0.5, '#a9a594')}{stop(1, '#c4bfac')}</linearGradient>
      <linearGradient id="dm7r-brass" x1="0" y1="0" x2="0.6" y2="1">{stop(0, '#d8d5bd')}{stop(0.5, '#a19d88')}{stop(1, '#6d6a5a')}</linearGradient>
      <linearGradient id="dm7r-brass2" x1="0" y1="0" x2="0.6" y2="1">{stop(0, '#8d8a76')}{stop(1, '#e0ddc8')}</linearGradient>
      <radialGradient id="dm7r-screw" cx="0.4" cy="0.3" r="0.75">{stop(0, '#5c5c5c')}{stop(0.6, '#454545')}{stop(1, '#262626')}</radialGradient>
      <linearGradient id="dm7r-face" x1="0" y1="0" x2="0" y2="1">{stop(0, '#262626')}{stop(0.4, '#313131')}{stop(1, '#393939')}</linearGradient>
      <linearGradient id="dm7r-male" x1="0" y1="0" x2="0" y2="1">{stop(0, '#1c1c1c')}{stop(0.5, '#292929')}{stop(1, '#353535')}</linearGradient>
      <radialGradient id="dm7r-boss" cx="0.4" cy="0.3" r="0.8">{stop(0, '#fff')}{stop(0.6, '#ececec')}{stop(1, '#a8a8a8')}</radialGradient>
      <radialGradient id="dm7r-bossin" cx="0.5" cy="0.35" r="0.7">{stop(0, '#f6f6f6')}{stop(0.7, '#d6d6d6')}{stop(1, '#999')}</radialGradient>
      <filter id="dm7r-grain" x="0" y="0" width="1" height="1"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves={2} seed={7} /><feColorMatrix values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0.22 0 0 0 -0.09" /></filter>
      <clipPath id="dm7r-clip"><path d={`M50.2 3.6H${W - 50.2}L${W - 40.6} 112V662.6H40.6V112Z`} /></clipPath>
    </defs>
  )
}

export function Dm7Rear({ label, jacks = {}, selected = null, onJack }: Dm7RearProps) {
  const prefix = 'dm7r' + useId().replace(/[^a-zA-Z0-9]/g, '')
  return (
    <Ids.Provider value={prefix}>
      <svg className="rio-root dm7-rear" width={C.width} height={C.height} viewBox={`0 0 ${C.width} ${C.height}`} role="img" aria-label={`${label} · DM7 rear`}>
        <Defs prefix={prefix} />
        <Paints />
        <Panel />
        {JACKS.map((j) => <JackArt key={j.id} j={j} />)}
        {JACKS.map((j) => (
          <g key={j.id} data-jack={j.id} className={`dm7-jack${selected === j.id ? ' is-selected' : ''}`} role="button" aria-label={jackName(j.id)}
            onClick={() => onJack?.(j.id)}>
            {jacks[j.id]?.plugged && <Plug x={j.x} y={j.y} r={R} />}
            <circle cx={j.x} cy={j.y} r={R * 1.3} className="dm7-hit" />
            {selected === j.id && <circle cx={j.x} cy={j.y} r={R * 1.35} className="dm7-jack-ring" />}
          </g>
        ))}
      </svg>
    </Ids.Provider>
  )
}
