// X32 rear panel (rear photo, UM p17-18): measured on the 2000 px rear photo and mapped onto the canvas.
// Audio jacks take cables (the panel owns them; the view draws the plugs and reports clicks); the
// digital connectors (AES50, ULTRANET, AES/EBU, MIDI, remote, card) are drawn only.

import type { JackState } from '@audiovibe/device-kit'
import { Defs, Ids, Plug, Screw, XlrFemale, XlrMale } from '@audiovibe/device-kit/ui'
import { useId } from 'react'
import { X32_REAR_CANVAS as C, jackName } from '../layout'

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
        {/* the display hump and the body */}
        <rect x={px(355)} y={py(8)} width={px(620)} height={py(100)} rx={24} className="x32-rear-hump" />
        <rect x={px(40)} y={py(70)} width={px(1920)} height={py(410)} rx={40} className="x32-rear-body" />
        <rect x={px(60)} y={py(150)} width={px(1880)} height={py(300)} className="x32-rear-face" />
        <rect x={px(200)} y={py(80)} width={px(760)} height={18 * S} className="x32-grille" />
        <rect x={px(1115)} y={py(80)} width={px(760)} height={18 * S} className="x32-grille" />
        <text x={px(665)} y={py(70)} className="x32-rear-model">X32</text>
        {[160, 400, 640, 880, 1120, 1360, 1600, 1840].map((x) => <Screw key={x} x={px(x)} y={py(135)} r={6 * S} />)}

        {/* section frames */}
        <rect x={px(130)} y={py(163)} width={px(210)} height={py(252) - py(163)} className="x32-rear-frame" />
        <text x={px(235)} y={py(172)} className="x32-rear-sec">MONITOR / CONTROL ROOM OUT</text>
        <rect x={px(345)} y={py(163)} width={px(470)} height={py(333) - py(163)} className="x32-rear-frame" />
        <rect x={px(855)} y={py(163)} width={px(980)} height={py(333) - py(163)} className="x32-rear-frame" />
        <rect x={px(1355)} y={py(340)} width={px(480)} height={py(433) - py(340)} className="x32-rear-frame" />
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
        <text x={px(437)} y={py(270)} className="x32-rear-xs">(MAIN RIGHT)</text>
        <text x={px(379)} y={py(270)} className="x32-rear-xs">(MAIN LEFT)</text>
        {AUX_X.map((x, i) => <text key={x} x={px(x)} y={py(392)} className="x32-rear-xs">{6 - i}</text>)}

        {/* drawn only: power, card slot, remote, MIDI, AES/EBU, ULTRANET, AES50 */}
        <rect x={px(178)} y={py(305)} width={px(60)} height={py(405) - py(305)} rx={6} className="x32-rear-power" />
        <rect x={px(335)} y={py(362)} width={px(345)} height={py(428) - py(362)} rx={6} className="x32-rear-card" />
        <text x={px(508)} y={py(352)} className="x32-rear-sec">SLOT</text>
        <text x={px(508)} y={py(375)} className="x32-rear-xs">32-CHANNEL USB AUDIO INTERFACE</text>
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
        {[1105, 1165].map((x) => <rect key={x} x={px(x - 18)} y={py(375)} width={px(36)} height={px(34)} rx={4} className="x32-rear-rj" />)}
        <rect x={px(1033)} y={py(380)} width={px(34)} height={px(28)} rx={3} className="x32-rear-rj" />
        <rect x={px(775)} y={py(386)} width={px(32)} height={px(28)} rx={3} className="x32-rear-rj" />
        {[857, 913].map((x) => <circle key={x} cx={px(x)} cy={py(392)} r={R * 0.85} className="x32-rear-din" />)}
        <XlrMale x={px(984)} y={py(392)} r={R} />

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
