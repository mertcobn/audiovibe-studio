// A screen meter fed by the engine's levels (meters.ts), shared by the touch screens and the METER screen.

import { useSyncExternalStore } from 'react'
import { dm7Meters, type Dm7Meters } from '../../meters'

/** A meter value from the engine, quantized to 1.5 dB so a meter redraws only when it visibly moves. */
export function useLevel(pick: (m: Dm7Meters) => number | undefined): number {
  const q = useSyncExternalStore(dm7Meters.subscribe, () => {
    const v = pick(dm7Meters.getState()) ?? -Infinity
    return v > -Infinity ? Math.round(v / 1.5) * 1.5 : -100
  })
  return q
}
export const frac = (db: number) => Math.max(0, Math.min(1, (db + 60) / 60))

/** A vertical meter: green, yellow above −18 dB, red over 0 dB. */
export function Meter({ x, y, w, h, pick }: { x: number; y: number; w: number; h: number; pick: (m: Dm7Meters) => number | undefined }) {
  const db = useLevel(pick)
  const f = frac(db)
  const g = Math.min(f, 0.7)
  return (
    <g pointerEvents="none">
      <rect x={x} y={y} width={w} height={h} className="dm7-s-meter" />
      {f > 0 && <rect x={x} y={y + h * (1 - g)} width={w} height={h * g} className="dm7-s-meterlit" />}
      {f > 0.7 && <rect x={x} y={y + h * (1 - f)} width={w} height={h * (f - 0.7)} className={db >= 0 ? 'dm7-s-mred' : 'dm7-s-myel'} />}
    </g>
  )
}

