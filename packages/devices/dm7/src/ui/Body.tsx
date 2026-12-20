// The DM7's fixed parts, drawn from straight above like the CL5 and the X32 (Mert, 19 Dec 2026: the same
// structure as those two, the DM7's own colours, layout, printing, faders and knobs). Positions come from
// the front photo (foto-on.jpg at half scale, 1668 × 1050), with the perspective taken out: every strip
// lane runs straight down, knobs and fader caps are seen from above. Shell, top face with logos and USB
// ports, screen bezels, key-column printing, the deck (strip lanes, knobs, fader slots and scales,
// numbers), the centre sections' plates and USER DEFINED KEYS displays, the arm rest.
// The deck is stretched to the top-view photo's proportions (DM7-top: the deck is 0.345 of the width
// deep): dy() maps the front photo's y below the screens by DK. Knobs sit in their coloured light rings
// (white on the left, red, yellow and green groups in the centre, A to D white, blue, green, red).
// The moving parts (keys, caps) and the screens are drawn on top by Front.tsx.

import { DM7_LOGO, YAMAHA } from './logos'

/** x of a strip's centre line at height y on the deck: seen from above, the same at every height (xb). */
export const P = (xb: number, _y: number) => xb
/**
 * The deck seen from straight above is taller than on the front photo (which looks at it at a slant):
 * on the top photo (DM7-top-4000.jpg) the deck is 0.345 of the console's width, on the front photo 0.243.
 * Every deck height measured on the front photo goes through `dy` (the deck starts at y 510).
 */
export const DECK_Y0 = 510
export const DK = 1.43
export const dy = (y: number) => DECK_Y0 + (y - DECK_Y0) * DK
/** The deck's bottom edge and the arm rest under it (top photo: 75 / 1280 of the width). */
export const DECK_END = dy(886)
export const ARM_END = DECK_END + 92
export const LEFT = [161.0, 202.5, 244.0, 286.0, 327.5, 369.0, 411.0, 452.5, 494.0, 536.0, 577.5, 619.0]
export const CENTRE = [779.0, 821.0, 862.0, 904.0, 946.0, 987.0, 1029.0, 1070.5, 1112.0, 1154.0, 1195.5, 1237.0]
export const RIGHT = [1395.0, 1436.0, 1478.0, 1520.0]
const FRONT_Y = { lane: 512, knob: 532, ring: 556, sel: 581.5, cue: 606.5, on: 634, top: 689, bottom: 856, num: 877, edge: 886 }
export const Y = Object.fromEntries(Object.entries(FRONT_Y).map(([k, v]) => [k, dy(v)])) as typeof FRONT_Y
/** dB marks beside each slot (photo) and their print. */
export const MARKS: [number, string][] = ([
  [698.5, '10'], [715.5, '5'], [733.5, '0'], [751.5, '5'], [769, '10'], [785.5, '20'], [803, '30'], [820.5, '40'], [830, '50'], [838.5, '60'], [846.5, '∞'],
] as [number, string][]).map(([y, t]) => [dy(y), t])
const MINOR = [707, 724.5, 742.5, 760, 777.3, 794.3, 811.8].map(dy)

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
      {/* knob from above (top photo): the channel-colour light as a crescent under it, the knurled skirt, the cap */}
      <ellipse cx={k} cy={Y.knob + 19} rx={17} ry={8} fill={ring} className="dm7-ring-glow" />
      <path d={`M${k - 11} ${Y.knob + 14} Q${k} ${Y.knob + 19} ${k + 11} ${Y.knob + 14} L${k + 10} ${Y.knob + 20} Q${k} ${Y.knob + 24.5} ${k - 10} ${Y.knob + 20} Z`} fill={ring} className="dm7-ring" />
      <circle cx={k} cy={Y.knob} r={13} className="dm7-knob-skirt" />
      <circle cx={k} cy={Y.knob} r={11.2} className="dm7-knob-body" />
      <circle cx={k} cy={Y.knob} r={8.6} className="dm7-knob-top" />
      <rect x={k - 0.8} y={Y.knob - 11} width={1.6} height={5} className="dm7-knob-line" />
      {/* the ribbed band around SEL */}
      {[-17, -15.5, -14, 14, 15.5, 17].map((o) => <line key={o} x1={xb - half + 2} x2={xb + half - 1} y1={Y.sel + o} y2={Y.sel + o} className="dm7-rib" />)}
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

/** The USER DEFINED KEYS displays' rows (top of each display), and where their keys sit under them. */
export const UDK_ROWS = [632, 720, 811].map(dy)
export const UDK_KEY_DY = 49.5

/**
 * One centre section (top photo): TOUCH AND TURN on its light plate with the coloured light under the
 * chrome knob, SHIFT, USER DEFINED KEYS with the BANK key, and three displays of two keys each.
 * Left displays: a small top line and a big number; right ones (`small`): a dark header and three lines.
 */
function Section({ disp, plate, ring, labels, small }: {
  disp: { x0: number; x1: number; split: number; bars: [string, string] }[]
  plate: [number, number]; ring: string; labels: string[][][]; small: boolean
}) {
  const [px0, px1] = plate
  const cx = (px0 + px1) / 2
  const ky = dy(531)
  return (
    <g>
      <path d={`M${px0} ${ky - 22} H${px1} V${ky + 12} Q${cx} ${ky + 22} ${px0} ${ky + 12} Z`} className="dm7-tt-plate" />
      <path d={`M${cx - 10} ${ky + 9} Q${cx} ${ky + 14} ${cx + 10} ${ky + 9} L${cx + 9} ${ky + 15} Q${cx} ${ky + 19} ${cx - 9} ${ky + 15} Z`} fill={ring} className="dm7-ring" />
      <circle cx={cx} cy={ky} r={12} className="dm7-chrome" />
      <circle cx={cx} cy={ky} r={7.5} className="dm7-chrome-top" />
      <circle cx={cx} cy={ky} r={3.5} className="dm7-chrome" />
      <text x={cx} y={dy(562)} className="dm7-print">SHIFT</text>
      <text x={cx} y={dy(590)} className="dm7-print">USER DEFINED KEYS</text>
      <rect x={cx - 38} y={dy(594)} width={76} height={20} rx={2} className="dm7-bankbox" />
      <text x={cx - 25} y={dy(594) + 13} className="dm7-print">BANK</text>
      {disp.map((d, i) => {
        const y = UDK_ROWS[i]
        return (
          <g key={i}>
            <rect x={d.x0 - 3} y={y - 3} width={d.x1 - d.x0 + 6} height={36} rx={2} className="dm7-udk-frame" />
            {[0, 1].map((s) => {
              const lines = labels[i][s]
              const x0 = s ? d.split + 1 : d.x0
              const w = s ? d.x1 - d.split - 1 : d.split - d.x0 - 1
              const mx = x0 + w / 2
              const alt = lines[0] === '→'
              return (
                <g key={s}>
                  <rect x={x0} y={y} width={w} height={23} className={alt ? 'dm7-udk is-alt' : 'dm7-udk'} />
                  {small ? (<>
                    <rect x={x0} y={y} width={w} height={5.5} className="dm7-udk-head" />
                    <text x={mx} y={y + 4.6} className="dm7-udk-h">{lines[0]}</text>
                    {lines.slice(1).map((t, k) => <text key={k} x={mx} y={y + 10.3 + k * 5.4} className="dm7-udk-s">{t}</text>)}
                  </>) : (<>
                    <text x={mx} y={y + 7.5} className={alt ? 'dm7-udk-t is-alt' : 'dm7-udk-t'}>{lines[0]}</text>
                    <text x={mx} y={y + 19} className={alt ? 'dm7-udk-b is-alt' : 'dm7-udk-b'}>{lines[1]}</text>
                  </>)}
                </g>
              )
            })}
            <line x1={d.split} x2={d.split} y1={y} y2={y + 23} className="dm7-udk-split" />
            <rect x={d.x0} y={y + 27} width={d.split - d.x0 - 2} height={4} rx={1} fill={d.bars[0]} />
            <rect x={d.split + 2} y={y + 27} width={d.x1 - d.split - 2} height={4} rx={1} fill={d.bars[1]} />
            <text x={(d.x0 + d.split) / 2} y={y + 40} className="dm7-print">{i * 2 + 1}</text>
            <text x={(d.split + d.x1) / 2 + 2} y={y + 40} className="dm7-print">{i * 2 + 2}</text>
            <line x1={d.split + 1} x2={d.split + 1} y1={y + 37} y2={y + 64} className="dm7-sep" />
          </g>
        )
      })}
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
          <stop offset="0" stopColor="#5a5a5b" />
          <stop offset="0.05" stopColor="#3b3b3c" />
          <stop offset="0.3" stopColor="#2e2e2f" />
          <stop offset="0.8" stopColor="#202021" />
          <stop offset="0.93" stopColor="#141414" />
          <stop offset="1" stopColor="#050505" />
        </linearGradient>
        <radialGradient id="dm7-onglow">
          <stop offset="0" stopColor="#ff6a3a" stopOpacity="0.6" />
          <stop offset="1" stopColor="#ff6a3a" stopOpacity="0" />
        </radialGradient>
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
      {/* shell (top photo): the upper housing at full width, the deck's side walls a step in, the arm rest */}
      <path d={`M58 34 Q58 6 90 6 H1578 Q1610 6 1610 34 V500 L1636 ${DECK_END} H32 L58 500 Z`} fill="url(#dm7-shell)" className="dm7-shell" />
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
      <rect x={94} y={510} width={1480} height={DECK_END - 510} className="dm7-deck" />
      {/* the black side cheeks beside the outer lanes, with a lit inner edge (front photo) */}
      {[[94, LEFT[0] - 21.5], [RIGHT[3] + 21.5, 1574]].map(([a, b]) => (
        <g key={a}>
          <rect x={a} y={510} width={b - a} height={DECK_END - 510} className="dm7-cheek" />
          <line x1={a === 94 ? b - 0.5 : a + 0.5} x2={a === 94 ? b - 0.5 : a + 0.5} y1={510} y2={DECK_END} className="dm7-cheek-hi" />
        </g>
      ))}
      {LEFT.map((xb, i) => <StripPrint key={`l${i}`} xb={xb} n={`${i + 1}`} ring="#fefefe" dark={i % 2 === 1} />)}
      {CENTRE.map((xb, i) => <StripPrint key={`c${i}`} xb={xb} n={`${i + 1}`} ring={CENTRE_RING[i]} dark={i % 2 === 1} />)}
      {RIGHT.map((xb, i) => <StripPrint key={`r${i}`} xb={xb} n={'ABCD'[i]} ring={RIGHT_RING[i]} dark={i % 2 === 1} />)}
      <Section plate={[660, 718]} ring="#f2f2f2" small={false}
        disp={[
          { x0: 647.5, x1: 725, split: 685, bars: ['#22e6b2', '#22e6b2'] },
          { x0: 647.5, x1: 725, split: 685, bars: ['#22e6b2', '#22e6b2'] },
          { x0: 647.5, x1: 725, split: 685, bars: ['#22e6b2', '#bdbdbd'] },
        ]}
        labels={[[['IN', '1 -12'], ['IN', '13 -24']], [['IN', '25 -36'], ['IN', '37 -48']], [['IN', '49 -60'], ['→', '61-120']]]} />
      <Section plate={[1273, 1331]} ring="#ff4a3f" small
        disp={[
          { x0: 1270, x1: 1349, split: 1310, bars: ['#22e6b2', '#6aa4ff'] },
          { x0: 1270, x1: 1349, split: 1310, bars: ['#ff66d8', '#ff6a6a'] },
          { x0: 1270, x1: 1349, split: 1310, bars: ['#22e6b2', '#22e6b2'] },
        ]}
        labels={[[['SENDS ON', 'FADER', 'MIX 1', 'THIS BAY'], ['SENDS ON', 'FADER', 'MIX 2', 'THIS BAY']], [['TALKBACK', 'ON', 'LATCH', 'CURRENT'], ['MUTE', 'MUTE 1', 'ON']], [['SCENE', 'DEC RECALL'], ['SCENE', 'INC RECALL']]]} />

      {/* arm rest: the padded black bar wider than the deck, its ends rounded down (front photo) */}
      <rect x={94} y={DECK_END - 6} width={1480} height={8} className="dm7-deck-edge" />
      <path d={`M14 ${DECK_END + 14} Q14 ${DECK_END} 32 ${DECK_END} H1636 Q1654 ${DECK_END} 1654 ${DECK_END + 14} V${ARM_END - 34} Q1654 ${ARM_END - 2} 1620 ${ARM_END - 2} H48 Q14 ${ARM_END - 2} 14 ${ARM_END - 34} Z`} fill="url(#dm7-arm)" className="dm7-arm" />
      <path d={`M24 ${DECK_END + 3} H1644`} className="dm7-arm-hi" />
      <path d={`M40 ${ARM_END - 10} H1628`} className="dm7-arm-lo" />
    </g>
  )
}
