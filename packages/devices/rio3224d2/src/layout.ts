// Where everything sits on the Rio3224-D2 panels. Pure data, no React.
//
// Size: 480 × 220 mm, 5U (Owner's Manual p.33, Dimensions). Canvas 2400 × 1100, one unit = 0.2 mm. Every place was
// measured on Yamaha's front photo laid on this canvas (docs in CLAUDE.md, "Panelin çizimi").

import { rioJackName, rioJacks, type RioJackKind, type RioJackPlace, type RioPlaces } from '@audiovibe/device-kit/rio'

export const CANVAS = { width: 2400, height: 1100 } as const
/** The rear photo shows the unit a little deeper in its frame (and the D on its feet): its own height. */
export const REAR_CANVAS = { width: 2400, height: 1182 } as const

const torx = [[957, 47], [959, 182], [959, 375], [959, 569], [959, 764], [170, 262], [170, 456], [170, 650], [170, 844], [1859, 47], [1859, 246], [1859, 480], [1833, 569], [1833, 763], [1009, 286], [992, 449], [992, 642], [992, 836]]

export const PLACES: RioPlaces = {
  in: { x: 269, y: 264, dx: 117.5, dy: 233.2 },
  out: { x: 1262, y: 729.5, dx: 125.8, dy: 233 },
  aes: { x: 1261.5, y: 496.5, dx: 125.8 },
  up: 0,
  inputBox: [194.5, 73, 1164.5, 1062],
  inputTab: [600, 52, 760, 63.4],
  aesBox: [1198.5, 328.3, 1702, 558.5],
  outBox: [1198.5, 558.5, 2205, 1042.5],
  field: [1179, 318, 1720.5, 549, 2223, 1063],
  tabs: [[1370.5, 311, 328.4], [1874, 541, 558.6]],
  slot: 44.7,
  inSlotsY: 88,
  torx: torx.map(([p, q]): [number, number] => [Math.round((p - 1.5) * 12.027) / 10, Math.round((q - 4.5) * 12.027) / 10]),
  holes: { y: [184, 248, 550, 852, 915], x: [43, 2356], w: 53, h: 34.5 },
  plate: [133, 2268, 0, 1100],
  ears: [0, 1100, 128, 2274],
}

export type JackKind = RioJackKind
export type JackPlace = RioJackPlace
export const FRONT_JACKS = rioJacks(PLACES)
export const jackName = (id: string) => rioJackName(FRONT_JACKS, id)

/** SIG lights at –40 dBFS, PEAK at –3 dBFS (Owner's Manual p.9). */
export { PEAK_DBFS, SIG_DBFS } from '@audiovibe/device-kit'

/** The organic EL display window: x, y, width, height. */
export const DISPLAY = { x: 1220, y: 98, w: 829, h: 73 } as const
