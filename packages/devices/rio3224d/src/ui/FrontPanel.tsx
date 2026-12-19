// Rio3224-D front panel, drawn at its natural size (CANVAS). Coordinates are photo pixels mapped with
// fx / fy / fs (see layout.ts).

import { useId, useState } from 'react'
import { AES_CELLS, CANVAS, FRONT_JACKS, INPUT_CELLS, OUTPUT_CELLS, PEAK_DBFS, SIG_DBFS, XLR_R, fs, fx, fy, jackName, type JackPlace } from '../layout'
import { Defs, Ids, useUrl, Led, Plug, Screw, XlrFemale, XlrMale } from './parts'
import { Ear, Foot, rect, SwitchIcon } from './shared'
import type { RioViewProps } from '../device'
import { createRio3224DState, highRange, phantomOn, switchPower, unitWithRange, type Rio3224DState } from '../state'

const sigOn = (db: number | undefined) => db !== undefined && db >= SIG_DBFS
const peakOn = (db: number | undefined) => db !== undefined && db >= PEAK_DBFS

/** UNIT ID switch: one click turns it one step, 1…F (0 is not a UNIT ID on the panel's network). */
/** One click of the UNIT ID rotary switch: 1…F in the low range, 10…1F (0 included) in the high one (DIP 1). */
export const nextUnitId = (unit: number, high = false) => (high ? 16 + ((unit % 16) + 1) % 16 : unit % 16 >= 15 ? 1 : (unit % 16) + 1)

export function FrontPanel({ label, jacks, selected = null, onJack, levels: rawLevels = {}, state, onStateChange }: RioViewProps) {
  const prefix = 'rio' + useId().replace(/[^a-zA-Z0-9]/g, '')
  const [hover, setHover] = useState<JackPlace | null>(null)
  // device state: controlled (props.state) or kept here
  const [inner, setInner] = useState<Rio3224DState>(() => state ?? createRio3224DState())
  const dev = state ?? inner
  const change = (next: Rio3224DState) => {
    if (!state) setInner(next)
    onStateChange?.(next)
  }
  const phantom = phantomOn(dev)
  const levels = dev.power ? rawLevels : {}

  return (
    <Ids.Provider value={prefix}>
      <svg
        className="rio-root rio-front"
        width={CANVAS.width}
        height={CANVAS.height}
        viewBox={`0 0 ${CANVAS.width} ${CANVAS.height}`}
        role="img"
        aria-label={`${label} · Rio3224-D`}
      >
        <Defs prefix={prefix} />
        {/* feet, under the chassis (TODO(verify) size: ≈ 15 mm high in the photo) */}
        <Foot x={fx(315)} w={fs(96)} />
        <Foot x={fx(1575)} w={fs(96)} />
        {/* face plate between the rack ears */}
        <rect x={fx(205)} y={0} width={fx(1795) - fx(205)} height={CANVAS.panelHeight} className="rio-face" />
        <Ear side="left" />
        <Ear side="right" />

        {/* YAMAHA: own drawing of the emblem (TODO(verify) shape) and plain text, no logo file */}
        <g className="rio-yamaha">
          <circle cx={fx(259)} cy={fy(150)} r={fs(11)} />
          <path d={tuningForks(fx(259), fy(150), fs(11))} />
          <text x={fx(278)} y={fy(161)}>YAMAHA</text>
        </g>

        <InputSection levels={levels} phantom={phantom} />
        <TopRight dev={dev} change={change} />
        <OutputSection levels={levels} />

        {/* plugs (cables) above the connectors */}
        {/* drawn right to left: each plug's cable runs behind its left neighbour's plug */}
        {FRONT_JACKS.filter((j) => j.kind !== 'aes' && jacks[j.ids[0]]?.plugged).reverse().map((j) => (
          <Plug key={j.ids[0]} x={j.x} y={j.y} r={j.r} />
        ))}

        {/* hit areas, selection, hover name */}
        {FRONT_JACKS.map((j) => {
          const sel = j.ids.includes(selected ?? '')
          return (
            <g key={j.ids[0]}>
              {sel && <circle cx={j.x} cy={j.y} r={j.r + 9} className="rio-selected" />}
              <circle
                cx={j.x}
                cy={j.y}
                r={j.r}
                className={`rio-hit${j.kind === 'aes' ? ' is-disabled' : ''}`}
                data-jack={j.ids[0]}
                data-jacks={j.ids.join(' ')}
                data-selected={sel ? 'true' : 'false'}
                aria-label={jackName(j.ids[0])}
                onMouseEnter={() => setHover(j)}
                onMouseLeave={() => setHover((h) => (h === j ? null : h))}
                onClick={() => j.kind !== 'aes' && onJack?.(j.ids[0])}
              />
            </g>
          )
        })}
        {hover && <HoverName j={hover} />}
      </svg>
    </Ids.Provider>
  )
}

function HoverName({ j }: { j: JackPlace }) {
  const text = jackName(j.ids[0])
  const w = 26 + text.length * 14
  const y = j.y - j.r - 74
  return (
    <g className="rio-hover" pointerEvents="none">
      <rect x={j.x - w / 2} y={y} width={w} height={40} rx={6} />
      <text x={j.x} y={y + 28}>{text}</text>
    </g>
  )
}

/** The Yamaha emblem (three crossed tuning forks), drawn as simple strokes. */
function tuningForks(cx: number, cy: number, r: number): string {
  let d = ''
  for (let k = 0; k < 3; k++) {
    const a = (k * 2 * Math.PI) / 3 - Math.PI / 2
    const ux = Math.cos(a), uy = Math.sin(a)
    const px = -uy, py = ux
    const t = r * 0.78, s = r * 0.18
    d += `M${cx} ${cy}L${cx + ux * t * 0.45} ${cy + uy * t * 0.45}`
    d += `M${cx + ux * t * 0.45 + px * s} ${cy + uy * t * 0.45 + py * s}L${cx + ux * t * 0.45 - px * s} ${cy + uy * t * 0.45 - py * s}`
    d += `M${cx + ux * t * 0.45 + px * s} ${cy + uy * t * 0.45 + py * s}L${cx + ux * t + px * s} ${cy + uy * t + py * s}`
    d += `M${cx + ux * t * 0.45 - px * s} ${cy + uy * t * 0.45 - py * s}L${cx + ux * t - px * s} ${cy + uy * t - py * s}`
  }
  return d
}

function InputSection({ levels, phantom }: { levels: Record<string, number>; phantom: Record<string, boolean> }) {
  return (
    <g className="rio-input">
      <rect {...rect(262, 179, 975, 896)} rx={4} className="rio-input-area" />
      {/* INPUT tab */}
      <rect {...rect(563, 162, 681, 179)} className="rio-tab-outline" />
      <text x={fx(622)} y={fy(175)} className="rio-label rio-label-md">INPUT</text>
      {INPUT_CELLS.map(({ n, cx, dy }) => {
        const id = `IN${n}`
        const db = levels[id]
        return (
          <g key={n}>
            {/* number frame: box on top, right edge running down beside the latch */}
            <path d={`M${fx(cx - 38)} ${fy(201 + dy)}V${fy(186 + dy)}H${fx(cx + 38)}V${fy(248 + dy)}`} className="rio-frame" />
            <text x={fx(cx)} y={fy(199 + dy)} className="rio-label rio-num">{n}</text>
            <path d={`M${fx(cx - 38)} ${fy(201 + dy)}H${fx(cx + 38)}`} className="rio-frame" />
            {/* +48V box (white, its lower left corner running down beside the LED), SIG, PEAK, LEDs on a dark strip */}
            <rect {...rect(cx - 37, 220 + dy, cx + 33, 235 + dy)} className="rio-led-strip" />
            <path d={`M${fx(cx - 37)} ${fy(206 + dy)}H${fx(cx - 9)}V${fy(219.5 + dy)}H${fx(cx - 26)}V${fy(233 + dy)}H${fx(cx - 37)}Z`} className="rio-white-box" />
            <text x={fx(cx - 23)} y={fy(216.5 + dy)} className="rio-label rio-sm rio-dark">+48V</text>
            <text x={fx(cx + 1)} y={fy(216.5 + dy)} className="rio-label rio-sm">SIG</text>
            <text x={fx(cx + 21)} y={fy(216.5 + dy)} className="rio-label rio-sm">PEAK</text>
            {/* TODO(verify) +48V LED colour (drawn red) */}
            <Led id={`${id}-48V`} x={fx(cx - 17.5)} y={fy(227 + dy)} color="red" on={!!phantom[id]} />
            <Led id={`${id}-SIG`} x={fx(cx + 1)} y={fy(227 + dy)} color="green" on={sigOn(db)} />
            <Led id={`${id}-PEAK`} x={fx(cx + 20)} y={fy(227 + dy)} color="red" on={peakOn(db)} />
            <Screw x={fx(cx - 41)} y={fy(266 + dy)} />
            <Screw x={fx(cx + 41)} y={fy(331 + dy)} />
            <XlrFemale x={fx(cx)} y={fy(297 + dy)} r={XLR_R} />
            {n > 24 && <rect {...rect(cx - 21, 874, cx + 21, 880)} rx={2} className="rio-slot" />}
          </g>
        )
      })}
    </g>
  )
}

function TopRight({ dev, change }: { dev: Rio3224DState; change: (next: Rio3224DState) => void }) {
  return (
    <g className="rio-top-right">
      {/* vents: 2 rows of 5 */}
      {[0, 1].map((row) =>
        [0, 1, 2, 3, 4].map((k) => <rect key={`${row}${k}`} {...rect(1082 + k * 61, 163 + row * 14, 1135 + k * 61, 169 + row * 14)} rx={3} className="rio-slot" />),
      )}

      {/* SECONDARY PORT legend */}
      <text x={fx(1003)} y={fy(222)} className="rio-label rio-xs rio-left">SECONDARY PORT</text>
      <path d={`M${fx(1003)} ${fy(225)}H${fx(1083)}`} className="rio-line" />
      <SwitchIcon x={fx(1004)} y={fy(228)} up />
      <text x={fx(1018)} y={fy(234)} className="rio-label rio-xs rio-left">DAISY CHAIN</text>
      <SwitchIcon x={fx(1004)} y={fy(237)} />
      <text x={fx(1018)} y={fy(243)} className="rio-label rio-xs rio-left">REDUNDANT</text>
      <path d={`M${fx(1003)} ${fy(246)}H${fx(1083)}`} className="rio-line" />
      <path d={`M${fx(1075)} ${fy(246)}V${fy(270)}H${fx(1193)}V${fy(255)}`} className="rio-line" />

      {/* UNIT ID: label box and hex rotary switch, pointing at the unit's id (its last hex digit); a click turns it */}
      <rect {...rect(1094, 201, 1149, 211)} rx={2} className="rio-frame" />
      <text x={fx(1121)} y={fy(209.5)} className="rio-label rio-xs">UNIT ID</text>
      <path d={`M${fx(1121)} ${fy(211)}V${fy(214)}`} className="rio-line" />
      <rect {...rect(1094, 214, 1149, 263)} rx={2} className="rio-unitid-frame" />
      <rect {...rect(1098, 218, 1145, 259)} className="rio-unitid-well" />
      <circle cx={fx(1121)} cy={fy(238)} r={fs(17)} className="rio-unitid-dial" />
      {'0123456789ABCDEF'.split('').map((c, k) => {
        const a = (k / 16) * 2 * Math.PI - Math.PI / 2
        return (
          <text key={c} x={fx(1121) + Math.cos(a) * fs(12.5)} y={fy(238) + Math.sin(a) * fs(12.5) + 4} className="rio-unitid-digit">
            {c}
          </text>
        )
      })}
      <g
        className="rio-control"
        data-control="unitId"
        data-value={dev.unitId}
        transform={`rotate(${((dev.unitId % 16) / 16) * 360} ${fx(1121)} ${fy(238)})`}
        onClick={() => change({ ...dev, unitId: nextUnitId(dev.unitId, highRange(dev)) })}
      >
        <circle cx={fx(1121)} cy={fy(238)} r={fs(9)} className="rio-unitid-hit" />
        <circle cx={fx(1121)} cy={fy(238)} r={fs(6.5)} className="rio-unitid-knob" />
        <path d={`M${fx(1121)} ${fy(238) + fs(5)}V${fy(238) - fs(6)}`} className="rio-unitid-arrow" />
      </g>

      {/* DIP switches 1-8 (state.ts): up at the factory, a click flips one */}
      <rect {...rect(1153, 221, 1232, 255)} rx={2} className="rio-dip-body" />
      {Array.from({ length: 8 }, (_, k) => (
        <g key={k} className="rio-control" data-control={`dip${k + 1}`} data-on={dev.dip[k] ? 'true' : 'false'} onClick={() => {
          const dip = dev.dip.map((d, i) => (i === k ? !d : d))
          change({ ...dev, dip, unitId: k === 0 ? unitWithRange(dev.unitId, dip[0]) : dev.unitId })
        }}>
          <rect {...rect(1166 + k * 8.4, 225, 1172 + k * 8.4, 240)} className="rio-dip-slot" />
          <rect {...(dev.dip[k] ? rect(1166 + k * 8.4, 234, 1172 + k * 8.4, 240) : rect(1166 + k * 8.4, 225, 1172 + k * 8.4, 231))} className="rio-dip-lever" />
          <text x={fx(1169 + k * 8.4)} y={fy(252)} className="rio-label rio-xs">{k + 1}</text>
        </g>
      ))}
      <text x={fx(1158)} y={fy(247)} className="rio-label rio-xxs" transform={`rotate(-90 ${fx(1158)} ${fy(247)})`}>ON⇠</text>
      <path d={`M${fx(1206)} ${fy(221)}V${fy(213)}M${fx(1206)} ${fy(216)}V${fy(206)}H${fx(1251)}V${fy(220)}`} className="rio-line" />
      <path d={`M${fx(1202)} ${fy(216)}H${fx(1210)}`} className="rio-line" />
      <path d={`M${fx(1221)} ${fy(255)}V${fy(260)}H${fx(1229)}V${fy(255)}M${fx(1225)} ${fy(260)}V${fy(270)}H${fx(1318)}V${fy(246)}`} className="rio-line" />

      {/* REMOTE legend */}
      <text x={fx(1250)} y={fy(222)} className="rio-label rio-xs rio-left">REMOTE</text>
      <path d={`M${fx(1250)} ${fy(225)}H${fx(1305)}`} className="rio-line" />
      <SwitchIcon x={fx(1251)} y={fy(228)} up />
      <text x={fx(1265)} y={fy(234)} className="rio-label rio-xs rio-left">NATIVE</text>
      <SwitchIcon x={fx(1251)} y={fy(237)} />
      <text x={fx(1265)} y={fy(243)} className="rio-label rio-xs rio-left">AD8HR</text>
      <path d={`M${fx(1250)} ${fy(246)}H${fx(1305)}`} className="rio-line" />

      {/* START UP MODE legend */}
      <text x={fx(1312)} y={fy(222)} className="rio-label rio-xs rio-left">START UP MODE</text>
      <path d={`M${fx(1312)} ${fy(225)}H${fx(1381)}`} className="rio-line" />
      <SwitchIcon x={fx(1313)} y={fy(228)} up />
      <text x={fx(1327)} y={fy(234)} className="rio-label rio-xs rio-left">REFRESH</text>
      <SwitchIcon x={fx(1313)} y={fy(237)} />
      <text x={fx(1327)} y={fy(243)} className="rio-label rio-xs rio-left">RESUME</text>
      <path d={`M${fx(1312)} ${fy(246)}H${fx(1381)}`} className="rio-line" />

      {/* SYSTEM / SYNC. Device on and synced to the Dante network (TODO(verify): the panel does not
          model the Dante network yet, spec §16, so the unit is drawn powered and synced). */}
      <text x={fx(1446)} y={fy(223)} className="rio-label rio-sm">SYSTEM</text>
      <path d={`M${fx(1438)} ${fy(235)}V${fy(228)}H${fx(1457)}V${fy(235)}`} className="rio-line" />
      <Led id="SYSTEM-GREEN" x={fx(1438)} y={fy(250)} color="green" on={dev.power} />
      <Led id="SYSTEM-RED" x={fx(1457)} y={fy(250)} color="red" on={false} />
      <text x={fx(1491)} y={fy(223)} className="rio-label rio-sm">SYNC</text>
      <path d={`M${fx(1481)} ${fy(235)}V${fy(228)}H${fx(1500)}V${fy(235)}`} className="rio-line" />
      <Led id="SYNC-GREEN" x={fx(1481)} y={fy(250)} color="green" on={dev.power} />
      <Led id="SYNC-ORANGE" x={fx(1500)} y={fy(250)} color="orange" on={false} />
      <DanteMark x={fx(1433)} y={fy(283)} size={fs(19)} />

      {/* +48V MASTER slide switch: off, no input gets the console's +48V */}
      <text x={fx(1548)} y={fy(223)} className="rio-label rio-sm">+48V MASTER</text>
      <g className="rio-control" data-control="master48v" data-on={dev.master48v ? 'true' : 'false'} onClick={() => change({ ...dev, master48v: !dev.master48v })}>
        <rect {...rect(1536, 234, 1561, 249)} rx={2} className="rio-slide" />
        <rect {...(dev.master48v ? rect(1549, 236, 1559, 247) : rect(1538, 236, 1548, 247))} rx={1} className="rio-slide-knob" />
      </g>
      <text x={fx(1535)} y={fy(264)} className="rio-label rio-sm">OFF</text>
      <text x={fx(1556)} y={fy(264)} className="rio-label rio-sm">ON</text>

      {/* power indicator and switch */}
      <Led id="POWER" x={fx(1617)} y={fy(248)} color="green" on={dev.power} />
      <path d={`M${fx(1625)} ${fy(248)}H${fx(1637)}`} className="rio-line" />
      <PowerSymbol x={fx(1683)} y={fy(216)} r={fs(7)} />
      <g className="rio-control" data-control="power" data-on={dev.power ? 'true' : 'false'} onClick={() => change(switchPower(dev))}>
        <rect {...rect(1648, 236, 1720, 320)} rx={5} className="rio-power-bezel" />
        <rect {...rect(1653, 242, 1715, 314)} rx={3} className="rio-power-well" />
        <rect {...(dev.power ? rect(1661, 262, 1708, 304) : rect(1661, 256, 1708, 298))} rx={3} className="rio-power-key" />
      </g>

      {/* model name */}
      <text x={fx(1515)} y={fy(402)} className="rio-label rio-iorack rio-end">I/O RACK</text>
      <text x={fx(1527)} y={fy(405)} className="rio-model" textLength={fx(1735) - fx(1527)} lengthAdjust="spacingAndGlyphs">Rio3224-D</text>
    </g>
  )
}

function OutputSection({ levels }: { levels: Record<string, number> }) {
  const url = useUrl()
  const sig = (id: string) => sigOn(levels[id])
  return (
    <g className="rio-output">
      <path
        d={`M${fx(985)} ${fy(306)}H${fx(1380)}V${fy(476)}H${fx(1748)}V${fy(896)}H${fx(985)}Z`}
        className="rio-output-area"
      />
      {/* AES/EBU OUT */}
      <rect {...rect(996, 345, 1367, 492)} rx={4} className="rio-frame-light" />
      <rect {...rect(1081, 333, 1244, 352)} rx={3} className="rio-tab-light" />
      <text x={fx(1162)} y={fy(347)} className="rio-label rio-label-md rio-dark">AES/EBU OUT</text>
      {AES_CELLS.map(({ n, cx, print }) => {
        const a = `OUT${16 + 2 * n - 1}`, b = `OUT${16 + 2 * n}`
        return (
          <g key={n}>
            <rect {...rect(cx - 38, 362, cx + 38, 434)} fill={url('ribs')} className="rio-ribs" />
            <path d={`M${fx(cx - 40)} ${fy(375)}V${fy(366)}Q${fx(cx - 40)} ${fy(360)} ${fx(cx - 34)} ${fy(360)}H${fx(cx + 31)}Q${fx(cx + 37)} ${fy(360)} ${fx(cx + 37)} ${fy(366)}V${fy(432)}`} className="rio-frame-light" />
            <rect {...rect(cx - 40, 361, cx + 36, 375)} rx={2} className="rio-num-box-light" />
            <text x={fx(cx - 2)} y={fy(373)} className="rio-label rio-num rio-dark">{print}</text>
            <text x={fx(cx - 15)} y={fy(390)} className="rio-label rio-sm">SIG</text>
            <text x={fx(cx + 15)} y={fy(390)} className="rio-label rio-sm">SIG</text>
            <Led id={`${a}-SIG`} x={fx(cx - 15)} y={fy(400)} color="green" on={sig(a)} />
            <Led id={`${b}-SIG`} x={fx(cx + 15)} y={fy(400)} color="green" on={sig(b)} />
            <rect {...rect(cx - 25, 418, cx + 25, 424)} rx={3} className="rio-slot" />
            <Screw x={fx(cx - 41)} y={fy(437)} />
            <Screw x={fx(cx + 41)} y={fy(505)} />
            <XlrMale x={fx(cx)} y={fy(470)} r={XLR_R} />
          </g>
        )
      })}

      {/* OUTPUT +4dBu */}
      <rect {...rect(996, 513, 1735, 884)} rx={4} className="rio-frame-light" />
      <rect {...rect(1490, 504, 1610, 519)} rx={3} className="rio-tab-light" />
      <text x={fx(1550)} y={fy(516)} className="rio-label rio-sm rio-dark">OUTPUT +4dBu</text>
      {OUTPUT_CELLS.map(({ n, cx, dy }) => {
        const id = `OUT${n}`
        return (
          <g key={n}>
            <rect {...rect(cx - 41, 525 + dy, cx + 41, 600 + dy)} className="rio-out-cell" />
            <path d={`M${fx(cx + 37)} ${fy(540 + dy)}V${fy(598 + dy)}`} className="rio-frame-light" />
            <rect {...rect(cx - 40, 526 + dy, cx + 37, 541 + dy)} rx={2} className="rio-num-box-light" />
            <text x={fx(cx - 2)} y={fy(538 + dy)} className="rio-label rio-num rio-dark">{n}</text>
            <text x={fx(cx)} y={fy(557 + dy)} className="rio-label rio-sm">SIG</text>
            <Led id={`${id}-SIG`} x={fx(cx)} y={fy(568 + dy)} color="green" on={sig(id)} />
            <rect {...rect(cx - 25, 589 + dy, cx + 25, 595 + dy)} rx={3} className="rio-slot" />
            <Screw x={fx(cx - 41)} y={fy(609 + dy)} />
            <Screw x={fx(cx + 41)} y={fy(677 + dy)} />
            <XlrMale x={fx(cx)} y={fy(642 + dy)} r={XLR_R} />
            {n > 8 && <rect {...rect(cx - 25, 869, cx + 25, 875)} rx={3} className="rio-slot" />}
          </g>
        )
      })}
    </g>
  )
}

export function DanteMark({ x, y, size }: { x: number; y: number; size: number }) {
  return (
    <g className="rio-dante">
      <path
        d={`M${x} ${y}A${size * 0.62} ${size * 0.62} 0 0 1 ${x + size * 0.62} ${y - size * 0.62}M${x + size * 0.22} ${y}A${size * 0.4} ${size * 0.4} 0 0 1 ${x + size * 0.62} ${y - size * 0.4}M${x + size * 0.42} ${y}V${y - size * 0.2}H${x + size * 0.62}`}
        className="rio-dante-arc"
      />
      <text x={x + size * 0.7} y={y} style={{ fontSize: size * 1.05 }}>Dante</text>
      <text x={x + size * 3.55} y={y - size * 0.55} style={{ fontSize: size * 0.32 }}>™</text>
    </g>
  )
}

function PowerSymbol({ x, y, r }: { x: number; y: number; r: number }) {
  const a = Math.PI / 4
  return (
    <path
      d={`M${x - Math.sin(a) * r} ${y - Math.cos(a) * r}A${r} ${r} 0 1 0 ${x + Math.sin(a) * r} ${y - Math.cos(a) * r}M${x} ${y - r * 1.25}V${y - r * 0.1}`}
      className="rio-power-symbol"
    />
  )
}
