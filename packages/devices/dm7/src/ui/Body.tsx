// The DM7's fixed parts, drawn (Mert, 19 Dec 2026: drawn like CL5 and X32, but exactly the photo) in the
// operator's view of the front photo (foto-on.jpg at half scale, 1668 × 1050): shell, top face with logos
// and USB ports, screen bezels, key-column printing, the deck in perspective (strip lanes, knobs, fader
// slots and scales, numbers), the centre sections' plates and USER DEFINED KEYS displays, the arm rest.
// The moving parts (keys, caps) and the screens are drawn on top by Front.tsx.

import { DM7_LOGO, YAMAHA } from './logos'

export const XV = 961.3
export const YV = -3115
/** x of a strip's centre line at height y on the deck; xb is its x on the CUE row (y 608). */
export const P = (xb: number, y: number) => XV + ((xb - XV) * (y - YV)) / (608 - YV)
export const LEFT = [161.0, 202.5, 244.0, 286.0, 327.5, 369.0, 411.0, 452.5, 494.0, 536.0, 577.5, 619.0]
export const CENTRE = [779.0, 821.0, 862.0, 904.0, 946.0, 987.0, 1029.0, 1070.5, 1112.0, 1154.0, 1195.5, 1237.0]
export const RIGHT = [1395.0, 1436.0, 1478.0, 1520.0]
export const Y = { lane: 512, knob: 532, ring: 556, sel: 581.5, cue: 606.5, on: 634, top: 689, bottom: 856, num: 877, edge: 886 }
/** dB marks beside each slot (photo) and their print. */
export const MARKS: [number, string][] = [
  [698.5, '10'], [715.5, '5'], [733.5, '0'], [751.5, '5'], [769, '10'], [785.5, '20'], [803, '30'], [820.5, '40'], [830, '50'], [838.5, '60'], [846.5, '∞'],
]
const MINOR = [707, 724.5, 742.5, 760, 777.3, 794.3, 811.8]

/** Knob ring colours of CH 13-24 and of A-D (as set on the photo's console). */
const CENTRE_RING = ['#ff6d67', '#ff6c72', '#ff6c6f', '#ff9692', '#ff9793', '#fb9c87', '#fcf259', '#fcf160', '#fcf05e', '#00eeae', '#07eaaf', '#01efae']
const RIGHT_RING = ['#fefefe', '#7eb1fb', '#00efaf', '#ff998f']

/** A quad between the deck lines xa…xb (CUE-row coordinates) from y0 to y1. */
const lane = (xa: number, xb: number, y0: number, y1: number) =>
  `M${P(xa, y0)} ${y0}L${P(xb, y0)} ${y0}L${P(xb, y1)} ${y1}L${P(xa, y1)} ${y1}Z`

function StripPrint({ xb, n, ring, dark }: { xb: number; n: string; ring: string; dark: boolean }) {
  const half = 20.8
  const k = P(xb, Y.knob)
  return (
    <g>
      <path d={lane(xb - half, xb + half, Y.lane, Y.edge)} className={dark ? 'dm7-lane is-dark' : 'dm7-lane'} />
      <path d={`M${P(xb + half, Y.lane)} ${Y.lane}L${P(xb + half, Y.edge)} ${Y.edge}`} className="dm7-lane-line" />
      <path d={`M${P(xb - half + 1, Y.lane)} ${Y.lane}L${P(xb - half + 1, Y.edge)} ${Y.edge}`} className="dm7-lane-hi" />
      {/* knob: ring light, skirt, ridged body, cap with its line */}
      <path d={`M${P(xb, Y.ring) - 11} ${Y.ring - 1} Q${P(xb, Y.ring)} ${Y.ring - 5} ${P(xb, Y.ring) + 11} ${Y.ring - 1} L${P(xb, Y.ring) + 10} ${Y.ring + 4} Q${P(xb, Y.ring)} ${Y.ring + 1} ${P(xb, Y.ring) - 10} ${Y.ring + 4} Z`} fill={ring} className="dm7-ring" />
      <ellipse cx={k} cy={Y.knob + 17} rx={15} ry={5} className="dm7-knob-shadow" />
      <ellipse cx={k} cy={Y.knob + 15} rx={13.5} ry={4} className="dm7-knob-base" />
      <rect x={k - 13} y={Y.knob - 13} width={26} height={28} rx={3} className="dm7-knob-body" />
      <rect x={k - 13} y={Y.knob - 13} width={26} height={28} rx={3} className="dm7-knob-sheen" />
      <ellipse cx={k} cy={Y.knob - 13} rx={12} ry={4.5} className="dm7-knob-top" />
      <rect x={k - 0.8} y={Y.knob - 17} width={1.6} height={4} className="dm7-knob-line" />
      {/* slot, scale, number */}
      {MINOR.map((y) => <line key={y} x1={P(xb, y) - 12} x2={P(xb, y) + 8} y1={y} y2={y} className="dm7-tick-minor" />)}
      {MARKS.map(([y, t]) => (
        <g key={y}>
          <line x1={P(xb, y) - 14} x2={P(xb, y) + 9} y1={y} y2={y} className="dm7-tick" />
          <text x={P(xb, y) + 16.5} y={y + 2} className="dm7-scale">{t}</text>
        </g>
      ))}
      <path d={`M${P(xb, Y.top) - 2.6} ${Y.top}L${P(xb, Y.top) + 2.6} ${Y.top}L${P(xb, Y.bottom) + 2.8} ${Y.bottom}L${P(xb, Y.bottom) - 2.8} ${Y.bottom}Z`} className="dm7-slot" />
      <text x={P(xb, Y.num)} y={Y.num + 2.5} className="dm7-num">{n}</text>
    </g>
  )
}

/** The key column beside a big screen: printing and the FADER BANK frame. */
function ColumnPrint({ x }: { x: number }) {
  const t = (s: string, y: number) => <text key={s + y} x={x} y={y} className="dm7-print">{s}</text>
  return (
    <g>
      <rect x={x - 21} y={186} width={42} height={140} rx={4} className="dm7-group" />
      {t('HOME', 141)}
      {t('FADER BANK', 182)}
      {t('IN', 197)}
      {t('OUT', 231)}
      {t('DCA/DAW', 265)}
      {t('CUSTOM', 299)}
      {t('SENDS ON', 341)}
      {t('FADER', 348)}
      {t('ENCODER', 392)}
      {t('MODE', 399)}
      {/* the SENDS ON FADER key's fader symbol */}
      {[355, 359.5, 364].map((y) => <circle key={y} cx={x + 18} cy={y} r={0.9} className="dm7-dot" />)}
      <path d={`M${x - 16} ${371}H${x + 14}L${x + 19} ${352}`} className="dm7-sof-line" />
    </g>
  )
}

/** One centre section: TOUCH AND TURN plate, SHIFT, USER DEFINED KEYS bank, three displays with key numbers. */
function Section({ disp, plate, ring, labels }: {
  disp: { x0: number; x1: number; split: number; y: number; bars: [string, string] }[]
  plate: [number, number]; ring: string; labels: [string, string][]
}) {
  const [px0, px1] = plate
  const cx = (px0 + px1) / 2
  return (
    <g>
      <path d={`M${px0 + 6} 519 H${px1 - 6} L${px1} 541 H${px0} Z`} className="dm7-tt-plate" />
      <ellipse cx={cx} cy={545} rx={13} ry={4} fill={ring} className="dm7-ring" />
      <ellipse cx={cx} cy={541} rx={11} ry={4} className="dm7-chrome-base" />
      <rect x={cx - 8.5} y={518} width={17} height={23} rx={4} className="dm7-chrome" />
      <ellipse cx={cx} cy={518} rx={8.5} ry={3.5} className="dm7-chrome-top" />
      <text x={cx} y={562} className="dm7-print">SHIFT</text>
      <text x={cx} y={590} className="dm7-print">USER DEFINED KEYS</text>
      <rect x={cx - 38} y={594} width={76} height={18} rx={2} className="dm7-bankbox" />
      <text x={cx - 25} y={605} className="dm7-print">BANK</text>
      {disp.map((d, i) => (
        <g key={i}>
          <rect x={d.x0 - 3} y={d.y - 3} width={d.x1 - d.x0 + 6} height={36} rx={2} className="dm7-udk-frame" />
          <rect x={d.x0} y={d.y} width={d.split - d.x0 - 1} height={23} className="dm7-udk" />
          <rect x={d.split + 1} y={d.y} width={d.x1 - d.split - 1} height={23} className={labels[i][1][0] === '→' ? 'dm7-udk is-alt' : 'dm7-udk'} />
          <line x1={d.split} x2={d.split} y1={d.y} y2={d.y + 23} className="dm7-udk-split" />
          {[0, 1].map((s) => {
            const [a, b] = labels[i][s].split('\n')
            const mx = s ? (d.split + d.x1) / 2 : (d.x0 + d.split) / 2
            const alt = labels[i][s][0] === '→'
            return (
              <g key={s}>
                <text x={mx} y={d.y + 8} className={alt ? 'dm7-udk-t is-alt' : 'dm7-udk-t'}>{a}</text>
                <text x={mx} y={d.y + 19} className={alt ? 'dm7-udk-b is-alt' : 'dm7-udk-b'}>{b}</text>
              </g>
            )
          })}
          <rect x={d.x0} y={d.y + 27} width={d.split - d.x0 - 2} height={4} rx={1} fill={d.bars[0]} />
          <rect x={d.split + 2} y={d.y + 27} width={d.x1 - d.split - 2} height={4} rx={1} fill={d.bars[1]} />
          <text x={(d.x0 + d.split) / 2} y={d.y + 40} className="dm7-print">{i * 2 + 1}</text>
          <text x={(d.split + d.x1) / 2 + 2} y={d.y + 40} className="dm7-print">{i * 2 + 2}</text>
          <line x1={d.split + 1} x2={d.split + 2} y1={d.y + 37} y2={d.y + 62} className="dm7-sep" />
          {i < 2 && <line x1={d.x0 - 2} x2={d.x1 + 4} y1={d.y + 73} y2={d.y + 73} className="dm7-sep" />}
        </g>
      ))}
    </g>
  )
}

const SCREEN_NUMS = {
  l: Array.from({ length: 12 }, (_, i) => 177 + i * 40.45),
  c: Array.from({ length: 12 }, (_, i) => 780 + i * 40.9),
  r: [1374, 1417, 1460, 1503],
}

export function Body() {
  return (
    <g className="dm7-body">
      <defs>
        <linearGradient id="dm7-face" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2a2a2b" />
          <stop offset="0.015" stopColor="#6f6f70" />
          <stop offset="0.2" stopColor="#4d4d4e" />
          <stop offset="1" stopColor="#3a3a3b" />
        </linearGradient>
        <linearGradient id="dm7-arm" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3a3a3a" />
          <stop offset="0.08" stopColor="#262626" />
          <stop offset="0.85" stopColor="#1c1c1c" />
          <stop offset="1" stopColor="#0e0e0e" />
        </linearGradient>
        <linearGradient id="dm7-shell" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#050505" />
          <stop offset="0.025" stopColor="#1e1e1f" />
          <stop offset="0.5" stopColor="#111112" />
          <stop offset="0.975" stopColor="#1e1e1f" />
          <stop offset="1" stopColor="#050505" />
        </linearGradient>
        <linearGradient id="dm7-chromeg" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#6f6f72" />
          <stop offset="0.35" stopColor="#f4f4f6" />
          <stop offset="0.6" stopColor="#bdbdc0" />
          <stop offset="1" stopColor="#5a5a5d" />
        </linearGradient>
        <linearGradient id="dm7-knobg" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#000" stopOpacity="0.4" />
          <stop offset="0.3" stopColor="#fff" stopOpacity="0.16" />
          <stop offset="0.45" stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity="0.45" />
        </linearGradient>
      </defs>
      {/* shell: upright top part, flaring sides along the deck, arm rest */}
      <path d="M58 34 Q58 6 90 6 H1578 Q1610 6 1610 34 V508 L1660 884 V1010 Q1660 1046 1624 1046 H44 Q8 1046 8 1010 V884 L58 508 Z" fill="url(#dm7-shell)" className="dm7-shell" />
      <rect x={94} y={62} width={1480} height={442} fill="url(#dm7-face)" />
      <g transform="scale(0.5)">
        <path d={YAMAHA} className="dm7-logo" fillRule="evenodd" />
        <path d={DM7_LOGO} className="dm7-logo" fillRule="evenodd" />
      </g>
      {[1405, 1493].map((x) => (
        <g key={x}>
          <text x={x - 5} y={84} className="dm7-print">USB</text>
          <path d={`M${x + 4} ${82}h9m-9 0l3 -2m-3 2l3 2m3 -2v-2.5h3`} className="dm7-usb-sym" />
          <rect x={x - 16} y={89} width={32} height={14} rx={2} className="dm7-usb" />
          <rect x={x - 11} y={93} width={22} height={5} className="dm7-usb-tongue" />
        </g>
      ))}

      {/* screen bezels and the number row under them */}
      <rect x={136} y={126} width={496} height={333} rx={3} className="dm7-bezel" />
      <rect x={743} y={126} width={506} height={333} rx={3} className="dm7-bezel" />
      <rect x={1351} y={150} width={180} height={308} rx={3} className="dm7-bezel" />
      <rect x={94} y={461} width={1480} height={37} className="dm7-numrow" />
      {(['l', 'c', 'r'] as const).flatMap((b) => SCREEN_NUMS[b].map((x, i) => (
        <g key={b + i}>
          <rect x={x - 18.5} y={463} width={37} height={33} rx={1.5} className="dm7-numbox" />
          <text x={x} y={483} className="dm7-num">{b === 'r' ? 'ABCD'[i] : i + 1}</text>
        </g>
      )))}
      <text x={690} y={484} className="dm7-print">TOUCH AND TURN</text>
      <text x={1296} y={484} className="dm7-print">TOUCH AND TURN</text>
      <ColumnPrint x={692.5} />
      <ColumnPrint x={1299} />

      {/* deck: the rail, the deck plane between the flaring sides, strip lanes */}
      <rect x={58} y={498} width={1552} height={12} className="dm7-rail" />
      <line x1={58} x2={1610} y1={498.5} y2={498.5} className="dm7-rail-hi" />
      <path d={`M${P(120, 510)} 510 H${P(1562, 510)} L${P(1562, 886)} 886 H${P(120, 886)} Z`} className="dm7-deck" />
      <path d="M58 510 L102 512 L44 886 L10 888 Z" className="dm7-side" />
      <path d="M1610 510 L1566 512 L1624 886 L1658 888 Z" className="dm7-side" />
      {LEFT.map((xb, i) => <StripPrint key={`l${i}`} xb={xb} n={`${i + 1}`} ring="#fefefe" dark={i % 2 === 1} />)}
      {CENTRE.map((xb, i) => <StripPrint key={`c${i}`} xb={xb} n={`${i + 1}`} ring={CENTRE_RING[i]} dark={i % 2 === 1} />)}
      {RIGHT.map((xb, i) => <StripPrint key={`r${i}`} xb={xb} n={'ABCD'[i]} ring={RIGHT_RING[i]} dark={i % 2 === 1} />)}
      <Section plate={[657, 721]} ring="#e8e8e8"
        disp={[
          { x0: 647.5, x1: 725, split: 685, y: 632, bars: ['#22e6b2', '#22e6b2'] },
          { x0: 642.5, x1: 722.5, split: 682, y: 720, bars: ['#22e6b2', '#22e6b2'] },
          { x0: 638.5, x1: 720, split: 679, y: 811, bars: ['#22e6b2', '#bdbdbd'] },
        ]}
        labels={[['IN\n1  -12', 'IN\n13 -24'], ['IN\n25 -36', 'IN\n37 -48'], ['IN\n49 -60', '→\n61-120']]} />
      <Section plate={[1276, 1328]} ring="#ff4a3f"
        disp={[
          { x0: 1270, x1: 1349, split: 1310, y: 632, bars: ['#22e6b2', '#6aa4ff'] },
          { x0: 1276, x1: 1356, split: 1316, y: 720, bars: ['#ff66d8', '#ff6a6a'] },
          { x0: 1285, x1: 1367.5, split: 1326, y: 811, bars: ['#22e6b2', '#22e6b2'] },
        ]}
        labels={[['SENDS ON FADER\nMIX 1', 'SENDS ON FADER\nMIX 2'], ['TALKBACK\nON LATCH', 'MUTE\n1 ON'], ['SCENE\nDEC RECALL', 'SCENE\nINC RECALL']]} />

      {/* arm rest */}
      <path d="M10 888 H1658 V1008 Q1658 1044 1622 1044 H46 Q10 1044 10 1008 Z" fill="url(#dm7-arm)" />
      <line x1={12} x2={1656} y1={888.5} y2={888.5} className="dm7-arm-hi" />
    </g>
  )
}
