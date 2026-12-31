// TWINLANe in SYSTEM CONFIG (OM p.111-112): an empty M1-M8 button opens I/O SELECT, where an I/O rack can be set
// before it is connected (on the CSD-R7 only M1-M8). The site's racks come from the panel; a rack set here offline
// is drawn in its place and makes no sound until one with that UNIT ID is on the network.

import type { Draft } from 'immer'
import type { Pm7State } from './state'

/** What I/O SELECT offers (OM p.124, online manual p.283). */
export const RACK_TYPES = ['BLANK', 'RPio622', 'RPio222'] as const

/** M1-M8 set offline with no rack of the network there. */
export const offlineRacks = (s: Pm7State): number[] => s.offRacks.filter((u) => !s.racks.some((r) => r.unit === u))

/** The model set offline at M`u`; BLANK where none is. */
export const rackModel = (s: Pm7State | Draft<Pm7State>, u: number): (typeof RACK_TYPES)[number] => (!s.offRacks.includes(u) ? 'BLANK' : s.off222.includes(u) ? 'RPio222' : 'RPio622')

export function pressTwin(d: Draft<Pm7State>, verb: string, a: string): boolean {
  switch (verb) {
    case 'tw-sel': {
      const u = Number(a)
      if (!(u >= 1 && u <= 8)) return true
      d.ui.sub = `tw-sel|${u}`
      d.ui.dt.pick = RACK_TYPES.indexOf(rackModel(d, u))
      return true
    }
    case 'tw-pick':
      d.ui.dt.pick = Math.max(0, Math.min(RACK_TYPES.length - 1, Number(a) || 0))
      return true
    case 'tw-ok': {
      const [v, b] = d.ui.sub.split('|')
      const u = Number(b)
      if (v !== 'tw-sel' || !(u >= 1 && u <= 8)) return true
      d.offRacks = d.offRacks.filter((x) => x !== u)
      d.off222 = d.off222.filter((x) => x !== u)
      if (RACK_TYPES[d.ui.dt.pick] === 'RPio222') d.off222 = [...d.off222, u].sort((x, y) => x - y)
      if (d.ui.dt.pick > 0) d.offRacks = [...d.offRacks, u].sort((x, y) => x - y)
      d.ui.sub = ''
      return true
    }
  }
  return false
}
