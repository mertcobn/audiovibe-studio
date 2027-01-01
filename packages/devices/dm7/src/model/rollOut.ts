// DCA Roll-out (RM p.101: "Roll-out to: sets the Bay used for DCA Roll-out"). Its use is not in the DM7's manuals; it is taken
// from the RIVAGE PM's (OM p.234): [SEL] of a DCA strip puts the DCA's member channels on the bay's faders, one DCA at a time;
// the same [SEL] again or another bank ends it, and the DCA strip's encoder scrolls more than 12 members.

import type { Draft } from 'immer'
import type { Dm7State } from './state'

/** Roll-out to. TODO(verify) only 'Next Bay' is in the manual (figure, p.100); the list's other names are not printed. */
export const ROLL_TO = ['Next Bay', 'This Bay']

/** The channels assigned to DCA `k`. */
export const membersOf = (s: Dm7State, k: number): number[] => s.channels.flatMap((c, i) => (c.dca[k] ? [i] : []))

/** The channels on a bay's 12 faders while a DCA is rolled out there, null when none is; fewer than 12 leave faders empty. */
export function rolledOn(s: Dm7State, bay: 0 | 1): number[] | null {
  const { dca, bay: at, first } = s.ui.roll
  return dca < 0 || at !== bay ? null : membersOf(s, dca).slice(first, first + 12)
}

export function closeRoll(d: Draft<Dm7State>): void {
  d.ui.roll.dca = -1
}

/** [SEL] of DCA `k` on `bay`. */
export function pressRoll(d: Draft<Dm7State>, bay: 0 | 1, k: number): void {
  if (d.ui.roll.dca === k) return closeRoll(d)
  d.ui.roll = { dca: k, bay: d.pref.rollTo === 'This Bay' ? bay : ((1 - bay) as 0 | 1), first: 0 }
}

/** The encoder of the rolled-out DCA's strip. */
export function scrollRoll(d: Draft<Dm7State>, k: number, n: number): void {
  const r = d.ui.roll
  if (r.dca === k) r.first = Math.max(0, Math.min(membersOf(d as Dm7State, k).length - 12, r.first + n))
}
