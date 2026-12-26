// Where everything sits on the Rio1608-D, Ri8-D and Ro8-D. Pure data, no React.
//
// 480 mm wide = 2400 units, like the Rio3224s. Every place was measured on Yamaha's product photos (usa.yamaha.com,
// R Series AD/DA) laid on these canvases (CLAUDE.md, "Panelin çizimi").

import { rioJackName, rioJacks, type RioJackPlace, type RioPlaces } from '@audiovibe/device-kit/rio'

export type RioDType = 'rio1608d' | 'ri8d' | 'ro8d'
export const NAME: Record<RioDType, string> = { rio1608d: 'Rio1608-D', ri8d: 'Ri8-D', ro8d: 'Ro8-D' }

/** 3U with feet; the two 1U racks without. */
export const CANVAS: Record<RioDType, { width: number; height: number }> = {
  rio1608d: { width: 2400, height: 714 }, ri8d: { width: 2400, height: 220 }, ro8d: { width: 2400, height: 220 },
}
export const REAR_CANVAS: Record<RioDType, { width: number; height: number }> = {
  rio1608d: { width: 2400, height: 765 }, ri8d: { width: 2400, height: 234 }, ro8d: { width: 2400, height: 234 },
}

export const PLACES: RioPlaces = {
  count: { in: 16, out: 8, aes: 0 },
  in: { x: 271.3, y: 281, dx: 117.3, dy: 234 },
  out: { x: 1264.6, y: 508.5, dx: 125.3, dy: 0 },
  aes: { x: 0, y: 0, dx: 0 },
  up: 0,
  inputBox: [199.6, 108, 1167.5, 623],
  inputTab: [606, 85, 765.5, 96],
  aesBox: [0, 0, 0, 0],
  outBox: [1200, 337, 2204, 605],
  field: [1182, 276, 2196, 276, 2222, 625],
  tabs: [[0, 0, 0], [1561, 315.4, 337]],
  slot: 31,
  inSlotsY: 593,
  outSlotsY: 593,
  torx: [],
  holes: { y: [187, 473], x: [43, 2357], w: 60, h: 43 },
  plate: [122, 2278, 0, 657],
  ears: [0, 657, 118, 2282],
}

/** Connectors of the 1U racks: centre of the first, step, middle of the row. */
export const ROW = { ri8d: { x: 288, dx: 117.5, y: 99 }, ro8d: { x: 279, dx: 125.5, y: 98 } } as const

const row = (type: 'ri8d' | 'ro8d'): RioJackPlace[] => Array.from({ length: 8 }, (_, i) => ({
  ids: [`${type === 'ri8d' ? 'IN' : 'OUT'}${i + 1}`], kind: type === 'ri8d' ? 'in' : 'out', print: String(i + 1),
  x: ROW[type].x + ROW[type].dx * i, y: ROW[type].y, r: 55.8,
}))

export const RIOD_JACKS: Record<RioDType, RioJackPlace[]> = { rio1608d: rioJacks(PLACES), ri8d: row('ri8d'), ro8d: row('ro8d') }

export const jackName = (type: RioDType) => (id: string) => rioJackName(RIOD_JACKS[type], id)
export const inputsOf = (type: RioDType) => RIOD_JACKS[type].filter((j) => j.kind === 'in').length
