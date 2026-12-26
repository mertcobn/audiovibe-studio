// Where everything sits on the Rio3224-D3 panels. Pure data, no React.
//
// Size: 480 × 220 mm, 5U. Canvas 2400 × 1100, one unit = 0.2 mm. Every place was measured on Yamaha's front photo
// laid on this canvas (CLAUDE.md, "Panelin çizimi").

import { rioJackName, rioJacks, type RioJackKind, type RioJackPlace, type RioPlaces } from '@audiovibe/device-kit/rio'

export const CANVAS = { width: 2400, height: 1100 } as const
/** The rear photo shows the unit a little deeper in its frame (and the D on its feet): its own height. */
export const REAR_CANVAS = { width: 2400, height: 1125 } as const

const torx = [[890, 191], [879, 284], [879, 433], [879, 581], [879, 730], [279, 345], [279, 493], [279, 642], [279, 791], [925, 347], [933, 493], [933, 642], [933, 791], [1556, 191], [1556, 347], [1532, 433], [1532, 581], [1532, 730]]

export const PLACES: RioPlaces = {
  in: { x: 269, y: 254, dx: 117.6, dy: 236 },
  out: { x: 1304, y: 725.5, dx: 117.4, dy: 235.5 },
  aes: { x: 1304, y: 490, dx: 117.5 },
  up: 2.4,
  inputBox: [194.5, 61, 1165, 1058],
  inputTab: [600, 40, 760, 51.5],
  aesBox: [1241.5, 319.5, 1719, 553],
  outBox: [1241.5, 553, 2189, 1058],
  field: [1221, 308.5, 1738, 494, 2208, 1076],
  tabs: [[1413, 298.5, 319.8], [1857, 533, 553.4]],
  slot: 44.7,
  inSlotsY: 75,
  torx: torx.map(([x, y]): [number, number] => [Math.round((x * 1.1 - 167) * 14.406) / 10, Math.round((y * 1.1 - 170) * 14.406) / 10]),
  holes: { y: [181, 245, 547, 849, 912], x: [42, 2357], w: 55, h: 37 },
  plate: [133, 2268, 0, 1100],
  ears: [0, 1100, 128, 2274],
}

export type JackKind = RioJackKind
export type JackPlace = RioJackPlace
export const FRONT_JACKS = rioJacks(PLACES)
export const jackName = (id: string) => rioJackName(FRONT_JACKS, id)

/** SIG lights at –40 dBFS, PEAK at –3 dBFS (Reference Manual p.9). */
export { PEAK_DBFS, SIG_DBFS } from '@audiovibe/device-kit'

/** The LCD's lit frame and its dots inside, and the colour bar indicator under it: x, y, width, height. */
export const LCD_FRAME = { x: 1684.6, y: 116.8, w: 108, h: 78.4 } as const
export const LCD = { x: 1690, y: 122, w: 97.4, h: 67.4 } as const
export const COLOR_BAR = { x: 1696.4, y: 213, w: 84.6, h: 14.2 } as const
