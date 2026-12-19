// DM7 rear panel (OM p12-13). Mert (19 Dec 2026): exactly like the photo, so the panel is the rear photo
// itself (foto-arka.jpg crop x 166…1833, y 657…1342 = the canvas). Audio jacks take cables (the panel
// owns them; this view draws the plugs and reports clicks); everything else is the photo.

import type { JackState } from '@audiovibe/device-kit'
import { Defs, Ids, Plug } from '@audiovibe/device-kit/ui'
import { useId } from 'react'
import { DM7_REAR_CANVAS as C, jackName } from '../layout'
import rearUrl from './img/rear.webp'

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





export function Dm7Rear({ label, jacks = {}, selected = null, onJack }: Dm7RearProps) {
  const prefix = 'dm7r' + useId().replace(/[^a-zA-Z0-9]/g, '')
  return (
    <Ids.Provider value={prefix}>
      <svg className="rio-root dm7-rear" width={C.width} height={C.height} viewBox={`0 0 ${C.width} ${C.height}`} role="img" aria-label={`${label} · DM7 rear`}>
        <Defs prefix={prefix} />
        <image href={rearUrl} x={0} y={0} width={C.width} height={C.height} preserveAspectRatio="none" />
        {JACKS.map((j) => {
          const plugged = !!jacks[j.id]?.plugged
          return (
            <g key={j.id} data-jack={j.id} className={`dm7-jack${selected === j.id ? ' is-selected' : ''}`} role="button" aria-label={jackName(j.id)}
              onClick={() => onJack?.(j.id)}>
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
