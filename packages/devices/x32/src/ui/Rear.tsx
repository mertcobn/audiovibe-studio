// X32 rear panel (rear photo, UM p17-18): measured on the 2000 px rear photo and mapped onto the canvas.
// Audio jacks take cables (the panel owns them; the view draws the plugs and reports clicks); the
// digital connectors (AES50, ULTRANET, AES/EBU, MIDI, remote, card) are drawn only.

import type { JackState } from '@audiovibe/device-kit'
import { Defs, Ids, Plug, Screw, XlrFemale, XlrMale } from '@audiovibe/device-kit/ui'
import { useId } from 'react'
import { X32_REAR_CANVAS as C, jackName } from '../layout'
import { BEHRINGER_REAR, CARD_BEHRINGER, CARD_XUSB } from './logos'

const S = C.width / 2000
const px = (x: number) => x * S
const py = (y: number) => y * S
const R = 23 * S

export interface X32RearProps {
  label: string
  jacks?: Record<string, JackState>
  selected?: string | null
  onJack?: (id: string) => void
}

const range = (from: number, to: number) => Array.from({ length: Math.abs(to - from) + 1 }, (_, i) => (from < to ? from + i : from - i))
const ROW = [378, 436, 493, 551, 609, 667, 725, 783]
const IN_A = [887, 945, 1003, 1061, 1119, 1177, 1235, 1293]
const IN_B = [1396, 1454, 1512, 1570, 1628, 1686, 1744, 1802]
const AUX_X = [1428, 1571, 1628, 1686, 1744, 1802]

/** Every jack: id, centre, kind. */
const JACKS: { id: string; x: number; y: number; kind: 'xlrf' | 'xlrm' | 'trs' }[] = [
  { id: 'MONR', x: 193, y: 213, kind: 'xlrm' },
  { id: 'MONL', x: 250, y: 213, kind: 'xlrm' },
  ...range(8, 1).map((n, i) => ({ id: `OUT${n}`, x: ROW[i], y: 213, kind: 'xlrm' as const })),
  ...range(16, 9).map((n, i) => ({ id: `OUT${n}`, x: ROW[i], y: 300, kind: 'xlrm' as const })),
  ...range(16, 9).map((n, i) => ({ id: `IN${n}`, x: IN_A[i], y: 212, kind: 'xlrf' as const })),
  ...range(8, 1).map((n, i) => ({ id: `IN${n}`, x: IN_B[i], y: 212, kind: 'xlrf' as const })),
  ...range(32, 25).map((n, i) => ({ id: `IN${n}`, x: IN_A[i], y: 298, kind: 'xlrf' as const })),
  ...range(24, 17).map((n, i) => ({ id: `IN${n}`, x: IN_B[i], y: 298, kind: 'xlrf' as const })),
  ...range(6, 1).map((n, i) => ({ id: `AUXIN${n}`, x: AUX_X[i], y: 367, kind: 'trs' as const })),
  ...range(6, 1).map((n, i) => ({ id: `AUXOUT${n}`, x: AUX_X[i], y: 410, kind: 'trs' as const })),
]

function Trs({ x, y, r }: { x: number; y: number; r: number }) {
  return (
    <g className="x32-trs">
      <circle cx={x} cy={y} r={r} className="x32-trs-nut" />
      <circle cx={x} cy={y} r={r * 0.62} className="x32-trs-ring" />
      <circle cx={x} cy={y} r={r * 0.32} className="x32-trs-hole" />
    </g>
  )
}

function Tag({ x, y, text, w = 46 }: { x: number; y: number; text: string; w?: number }) {
  return (
    <g>
      <rect x={px(x - w / 2)} y={py(y) - 9 * S} width={px(w)} height={15 * S} rx={3} className="x32-rear-tag" />
      <text x={px(x)} y={py(y) + 2.5 * S} className="x32-rear-tagtext">{text}</text>
    </g>
  )
}

export function X32Rear({ label, jacks = {}, selected = null, onJack }: X32RearProps) {
  const prefix = 'x32r' + useId().replace(/[^a-zA-Z0-9]/g, '')
  return (
    <Ids.Provider value={prefix}>
      <svg className="rio-root x32-rear" width={C.width} height={C.height} viewBox={`0 0 ${C.width} ${C.height}`} role="img" aria-label={`${label} · X32 rear`}>
        <Defs prefix={prefix} />
        {/* the display hump, the body with its rounded end caps, vents and feet (rear photo) */}
        <path d={`M${px(355)} ${py(72)} V${py(30)} Q${px(355)} ${py(2)} ${px(385)} ${py(2)} H${px(945)} Q${px(975)} ${py(2)} ${px(975)} ${py(30)} V${py(72)} Z`} className="x32-rear-hump" />
        {[210, 1000, 1790].map((x) => <rect key={x} x={px(x - 45)} y={py(430)} width={px(90)} height={py(66)} rx={6} className="x32-rear-foot" />)}
        <path d={`M${px(120)} ${py(70)} H${px(1880)} Q${px(1960)} ${py(70)} ${px(1975)} ${py(150)} L${px(1985)} ${py(380)} Q${px(1985)} ${py(445)} ${px(1920)} ${py(445)} H${px(80)} Q${px(15)} ${py(445)} ${px(15)} ${py(380)} L${px(25)} ${py(150)} Q${px(40)} ${py(70)} ${px(120)} ${py(70)} Z`} className="x32-rear-body" />
        <path d={`M${px(120)} ${py(70)} Q${px(40)} ${py(70)} ${px(25)} ${py(150)} L${px(15)} ${py(380)} Q${px(15)} ${py(445)} ${px(80)} ${py(445)} H${px(118)} V${py(70)} Z`} className="x32-rear-cap" />
        <path d={`M${px(1880)} ${py(70)} Q${px(1960)} ${py(70)} ${px(1975)} ${py(150)} L${px(1985)} ${py(380)} Q${px(1985)} ${py(445)} ${px(1920)} ${py(445)} H${px(1882)} V${py(70)} Z`} className="x32-rear-cap" />
        <rect x={px(122)} y={py(150)} width={px(1756)} height={py(292) - 0} className="x32-rear-face" />
        <pattern id={`${prefix}-vent`} width={px(9)} height={py(9)} patternUnits="userSpaceOnUse">
          <circle cx={px(4.5)} cy={py(4.5)} r={px(2.2)} className="x32-grille" />
        </pattern>
        <rect x={px(200)} y={py(76)} width={px(665)} height={py(34)} fill={`url(#${prefix}-vent)`} />
        <rect x={px(1115)} y={py(76)} width={px(740)} height={py(34)} fill={`url(#${prefix}-vent)`} />
        <linearGradient id={`${prefix}-chrome`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f6f6f8" />
          <stop offset="0.5" stopColor="#d9dadd" />
          <stop offset="0.56" stopColor="#8e8f93" />
          <stop offset="1" stopColor="#c4c5c8" />
        </linearGradient>
        <g transform={`scale(${S})`}><path d={BEHRINGER_REAR} fill={`url(#${prefix}-chrome)`} /></g>
        {[160, 400, 640, 880, 1120, 1360, 1600, 1840].map((x) => <Screw key={x} x={px(x)} y={py(135)} r={6 * S} />)}

        {/* section frames */}
        <rect x={px(130)} y={py(163)} width={px(210)} height={py(252) - py(163)} className="x32-rear-frame" />
        <text x={px(235)} y={py(172)} className="x32-rear-sec">MONITOR / CONTROL ROOM OUT</text>
        <rect x={px(345)} y={py(163)} width={px(470)} height={py(333) - py(163)} className="x32-rear-frame" />
        <rect x={px(855)} y={py(163)} width={px(980)} height={py(333) - py(163)} className="x32-rear-frame" />
        <rect x={px(1355)} y={py(340)} width={px(480)} height={py(433) - py(340)} className="x32-rear-frame" />
        <rect x={px(1356)} y={py(341)} width={px(50)} height={py(92)} className="x32-rear-auxlabel" />
        <text x={px(1380)} y={py(368)} className="x32-rear-sec">AUX IN</text>
        <text x={px(1380)} y={py(411)} className="x32-rear-sec">AUX OUT</text>
        <text x={px(305)} y={py(183)} className="x32-rear-sm">L</text>
        <text x={px(305)} y={py(250)} className="x32-rear-sm">R</text>
        <Trs x={px(305)} y={py(203)} r={R * 0.62} />
        <Trs x={px(305)} y={py(230)} r={R * 0.62} />
        <text x={px(193)} y={py(189)} className="x32-rear-sm">R</text>
        <text x={px(250)} y={py(189)} className="x32-rear-sm">L</text>

        {/* labels over the jacks */}
        {JACKS.filter((j) => j.kind !== 'trs' && !j.id.startsWith('MON')).map((j) => (
          <Tag key={`t${j.id}`} x={j.x} y={j.y - 43} text={jackName(j.id)} />
        ))}
        <text x={px(379)} y={py(270)} className="x32-rear-xs">(MAIN RIGHT)</text>
        <text x={px(437)} y={py(270)} className="x32-rear-xs">(MAIN LEFT)</text>
        <text x={px(580)} y={py(184)} className="x32-rear-xs">PIN 2 = HOT / PIN 3 = COLD</text>
        <text x={px(580)} y={py(271)} className="x32-rear-xs">PIN 2 = HOT / PIN 3 = COLD</text>
        <text x={px(305)} y={py(219)} className="x32-rear-xxs">BAL / UNBAL</text>
        {[...AUX_X, 1482, 1513].map((x, i) => {
          const n = i < 6 ? 6 - i : i === 6 ? 6 : 5
          return (
            <g key={`n${i}`}>
              <rect x={px(x) - 6 * S} y={py(343)} width={12 * S} height={12 * S} className="x32-rear-numbox" />
              <text x={px(x)} y={py(353)} className="x32-rear-numtext">{n}</text>
              <rect x={px(x) - 6 * S} y={py(420)} width={12 * S} height={12 * S} className="x32-rear-numbox" />
              <text x={px(x)} y={py(430)} className="x32-rear-numtext">{n}</text>
            </g>
          )
        })}
        {/* the RCA pairs of AUX 5/6 (drawn) */}
        {[371, 405].map((y) => (
          <g key={y}>
            <text x={px(1470)} y={py(y + 4)} className="x32-rear-xs">R</text>
            <circle cx={px(1490)} cy={py(y)} r={9 * S} className="x32-rca-red" />
            <circle cx={px(1490)} cy={py(y)} r={3.5 * S} className="x32-trs-hole" />
            <circle cx={px(1513)} cy={py(y)} r={9 * S} className="x32-rca-white" />
            <circle cx={px(1513)} cy={py(y)} r={3.5 * S} className="x32-trs-hole" />
            <text x={px(1533)} y={py(y + 4)} className="x32-rear-xs">L</text>
          </g>
        ))}
        {/* +48V LEDs under the inputs */}
        {JACKS.filter((j) => j.kind === 'xlrf').map((j) => <circle key={`l${j.id}`} cx={px(j.x - 25)} cy={py(j.y + 25)} r={2.6 * S} className="x32-rear-led" />)}

        {/* drawn only: power, card slot, remote, MIDI, AES/EBU, ULTRANET, AES50 */}
        <rect x={px(176)} y={py(296)} width={px(64)} height={py(132)} rx={4} className="x32-rear-power" />
        <rect x={px(190)} y={py(312)} width={px(36)} height={py(44)} rx={3} className="x32-rear-rocker" />
        <circle cx={px(208)} cy={py(322)} r={2 * S} className="x32-rear-mark" />
        <rect x={px(205)} y={py(338)} width={px(6)} height={py(10)} className="x32-rear-mark" />
        <path d={`M${px(186)} ${py(370)} H${px(230)} V${py(398)} L${px(222)} ${py(412)} H${px(194)} L${px(186)} ${py(398)} Z`} className="x32-rear-iec" />
        {[196, 208, 220].map((x, i) => <rect key={x} x={px(x - 2)} y={py(i === 1 ? 378 : 388)} width={px(4)} height={py(10)} className="x32-rear-pin" />)}
        <rect x={px(335)} y={py(362)} width={px(345)} height={py(66)} rx={6} className="x32-rear-card" />
        {[380, 650].map((x) => <Screw key={x} x={px(x)} y={py(395)} r={6 * S} />)}
        <text x={px(508)} y={py(352)} className="x32-rear-sec">SLOT</text>
        <text x={px(508)} y={py(375)} className="x32-rear-xs">32-CHANNEL  USB AUDIO INTERFACE</text>
        <g transform={`scale(${S})`}>
          <path d={CARD_BEHRINGER} className="x32-rear-cardlogo" />
          <path d={CARD_XUSB} className="x32-rear-cardlogo" />
        </g>
        <circle cx={px(540)} cy={py(408)} r={3 * S} className="x32-rear-led is-on" />
        <text x={px(578)} y={py(385)} className="x32-rear-xs">USB 2.0</text>
        <rect x={px(566)} y={py(390)} width={px(24)} height={py(22)} rx={2} className="x32-rear-usbb" />
        {[
          [715, 'REMOTE CONTROL', 110],
          [830, 'MIDI', 115],
          [950, 'AES/EBU OUT', 72],
          [1027, 'ULTRANET', 46],
          [1078, 'B — AES50 — A', 117],
        ].map(([x, t, w]) => (
          <g key={t as string}>
            <rect x={px(x as number)} y={py(340)} width={px(w as number)} height={py(433) - py(340)} className="x32-rear-frame" />
            <text x={px((x as number) + (w as number) / 2)} y={py(350)} className="x32-rear-xs">{t}</text>
          </g>
        ))}
        <text x={px(738)} y={py(370)} className="x32-rear-xs">USB</text>
        <rect x={px(727)} y={py(388)} width={px(22)} height={py(24)} rx={2} className="x32-rear-usbb" />
        <text x={px(788)} y={py(370)} className="x32-rear-xs">ETHERNET</text>
        <rect x={px(770)} y={py(386)} width={px(36)} height={py(30)} rx={2} className="x32-rear-rj" />
        <rect x={px(780)} y={py(389)} width={px(16)} height={py(5)} className="x32-rear-rjclip" />
        <text x={px(857)} y={py(370)} className="x32-rear-xs">IN</text>
        <text x={px(913)} y={py(370)} className="x32-rear-xs">OUT</text>
        {[857, 913].map((x) => (
          <g key={x}>
            <circle cx={px(x)} cy={py(394)} r={R * 0.85} className="x32-rear-din" />
            {[-60, -30, 0, 30, 60].map((a) => <circle key={a} cx={px(x) + Math.sin((a * Math.PI) / 180) * R * 0.5} cy={py(394) - Math.cos((a * Math.PI) / 180) * R * 0.5} r={1.4 * S} className="x32-rear-mark" />)}
          </g>
        ))}
        <XlrMale x={px(984)} y={py(392)} r={R} />
        <text x={px(1050)} y={py(368)} className="x32-rear-xxs">PERSONAL</text>
        <text x={px(1050)} y={py(376)} className="x32-rear-xxs">MONITORING</text>
        <rect x={px(1033)} y={py(384)} width={px(34)} height={py(28)} rx={2} className="x32-rear-rj" />
        <rect x={px(1042)} y={py(387)} width={px(16)} height={py(5)} className="x32-rear-rjclip" />
        {[1105, 1165].map((x) => (
          <g key={x}>
            <rect x={px(x - 20)} y={py(372)} width={px(40)} height={py(40)} rx={6} className="x32-rear-ethercon" />
            <rect x={px(x - 13)} y={py(382)} width={px(26)} height={py(22)} rx={2} className="x32-rear-rj" />
            <rect x={px(x - 6)} y={py(374)} width={px(12)} height={py(5)} rx={1} className="x32-rear-rjclip" />
          </g>
        ))}

        {/* audio jacks */}
        {JACKS.map((j) => {
          const plugged = !!jacks[j.id]?.plugged
          const x = px(j.x)
          const y = py(j.y)
          const r = j.kind === 'trs' ? R * 0.7 : R
          return (
            <g key={j.id} data-jack={j.id} className={`x32-jack${selected === j.id ? ' is-selected' : ''}`} role="button" aria-label={jackName(j.id)}
              onClick={() => onJack?.(j.id)}>
              {j.kind === 'xlrf' ? <XlrFemale x={x} y={y} r={r} /> : j.kind === 'xlrm' ? <XlrMale x={x} y={y} r={r} /> : <Trs x={x} y={y} r={r} />}
              {plugged && <Plug x={x} y={y} r={r} />}
              <circle cx={x} cy={y} r={r * 1.5} className="x32-hit" />
              {selected === j.id && <circle cx={x} cy={y} r={r * 1.35} className="x32-jack-ring" />}
            </g>
          )
        })}
      </svg>
    </Ids.Provider>
  )
}
