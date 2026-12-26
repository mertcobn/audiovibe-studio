// Where everything sits on the Rio3224-D front panel. Pure data, no React.
//
// Size: 480 × 220 mm, 5U; the feet are extra (`panelHeight` is the unit without them). Canvas 2400 wide, one unit =
// 0.2 mm. Every place was measured on Yamaha's front photo laid on this canvas (CLAUDE.md, "Panelin çizimi").

import { rioJackName, rioJacks, type RioJackKind, type RioJackPlace, type RioPlaces } from '@audiovibe/device-kit/rio'

export const CANVAS = { width: 2400, height: 1155, panelHeight: 1100 } as const
/** The rear photo shows the unit a little deeper in its frame (and the D on its feet): its own height. */
export const REAR_CANVAS = { width: 2400, height: 1242 } as const

export const PLACES: RioPlaces = {
  in: { x: 270.8, y: 250, dx: 117.7, dy: 233.7 },
  out: { x: 1264, y: 716, dx: 125.7, dy: 235 },
  aes: { x: 1264, y: 483.5, dx: 125.7 },
  up: 0,
  inputBox: [197, 78, 1169.5, 1064],
  inputTab: [605, 59, 765, 69.4],
  aesBox: [1201.5, 314, 1703.5, 545],
  outBox: [1201.5, 545, 2205, 1047],
  field: [1183, 250.5, 1723, 482, 2224, 1066],
  tabs: [[1372, 294, 314.4], [1874.5, 525, 545.4]],
  slot: 31,
  inSlotsY: 1035,
  outSlotsY: 1035,
  torx: [],
  holes: { y: [186, 250, 552, 853, 917], x: [43.5, 2357], w: 56, h: 36 },
  plate: [128, 2271, 0, 1100],
  ears: [0, 1100, 118, 2282],
}

export type JackKind = RioJackKind
export type JackPlace = RioJackPlace
export const FRONT_JACKS = rioJacks(PLACES)

/** The jack's name as the panel prints it: 'INPUT 5', 'OUTPUT 12', 'AES/EBU 17-18'. */
export const jackName = (id: string) => rioJackName(FRONT_JACKS, id)

export { PEAK_DBFS } from '@audiovibe/device-kit'
/** [SIG] lights green at −34 dBFS on this model (Rio3224-D owner's manual, front panel [SIG]); D2/D3 use −40. */
export const SIG_DBFS = -34
