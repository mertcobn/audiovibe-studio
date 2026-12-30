// TWINLANe in SYSTEM CONFIG (OM p.111-112): an empty M1-M8 button opens RACK SELECT, where an I/O rack can be set
// before it is connected (on the CSD-R7 only M1-M8). The site's racks come from the panel; a rack set here offline
// is drawn in its place and makes no sound until one with that UNIT ID is on the network.

import type { Draft } from 'immer'
import type { Pm7State } from './state'

/** What RACK SELECT offers (the CSD-R7 takes the RPio622 on TWINLANe). */
export const RACK_TYPES = ['NONE', 'RPio622'] as const

/** M1-M8 set offline with no rack of the network there. */
export const offlineRacks = (s: Pm7State): number[] => s.offRacks.filter((u) => !s.racks.some((r) => r.unit === u))

export function pressTwin(d: Draft<Pm7State>, verb: string, a: string): boolean {
  switch (verb) {
    case 'tw-sel': {
      const u = Number(a)
      if (!(u >= 1 && u <= 8)) return true
      d.ui.sub = `tw-sel|${u}`
      d.ui.dt.pick = d.offRacks.includes(u) ? 1 : 0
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
      if (RACK_TYPES[d.ui.dt.pick] === 'RPio622') d.offRacks = [...d.offRacks, u].sort((x, y) => x - y)
      d.ui.sub = ''
      return true
    }
  }
  return false
}
