// The fader scale printed beside every slot: dB → height of its mark on the panel (measured on the photo).
import { OFF_DB } from '../../model/state'
import { MARKS } from './geo'

const DB = [10, 5, 0, -5, -10, -20, -30, -40, -50, -60, OFF_DB]
type Scale = readonly (readonly [db: number, y: number])[]
/** The scale whose marks stand at heights `ys`. */
export const scaleOf = (ys: readonly number[]): Scale => ys.map((y, i) => [DB[i], y] as const)
const DM7 = scaleOf(MARKS.map(([y]) => y))

export function faderY(db: number, SCALE: Scale = DM7): number {
  if (db >= 10) return SCALE[0][1]
  for (let i = 1; i < SCALE.length; i++) {
    const [d1, y1] = SCALE[i]
    const [d0, y0] = SCALE[i - 1]
    if (db >= d1) return y1 + ((db - d1) / (d0 - d1)) * (y0 - y1)
  }
  return SCALE[SCALE.length - 1][1]
}

export function faderDb(y: number, SCALE: Scale = DM7): number {
  if (y <= SCALE[0][1]) return 10
  for (let i = 1; i < SCALE.length; i++) {
    const [d1, y1] = SCALE[i]
    const [d0, y0] = SCALE[i - 1]
    if (y <= y1) return i === SCALE.length - 1 && y > (y0 + y1) / 2 ? OFF_DB : Math.round((d0 + ((y - y0) / (y1 - y0)) * (d1 - d0)) * 10) / 10
  }
  return OFF_DB
}
