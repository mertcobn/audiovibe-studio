// What PREFERENCES change in the keys of the panel (OM p.354-355).

import type { Draft } from 'immer'
import { cueIndex, cueLamp, pressCue } from './cue'
import { selectByKey } from './selLink'
import type { Pm7State } from './state'
import { kindOf } from './strips'

const TAGS = ['L', 'C', 'R'] as const
/** The bays whose layers BAY LINK recalls together, `bay` among them. */
export function linkedBays(s: Pm7State | Draft<Pm7State>, bay: number): number[] {
  const list = s.prefs.bayLink.split('+').map((t) => TAGS.indexOf(t as 'L'))
  return list.includes(bay) ? list : [bay]
}
/** A strip's [CUE]: in CUE BAY mode the bay says which bus it goes to; [CUE]-[SEL] LINK selects the strip. */
export function bayCue(d: Draft<Pm7State>, id: string, bay: number, shift: boolean): void {
  const at = cueIndex(id)
  // the master faders follow bay R beside them
  const tag = TAGS[bay < 0 ? 2 : bay]
  if (d.prefs.cueMode === 'BAY' && at >= 0) {
    const to = { A: 1, B: 2 }[d.prefs[`cue${tag}`] as 'A'] ?? 3
    // cued on another bus: it moves there instead of going off
    if (d.cue.dest[at] !== to && cueLamp(d, id) === 'on') d.cue.on[at] = false
    d.cue.dest[at] = to
    pressCue(d, id)
  } else pressCue(d, id, shift)
  const kind = kindOf(id) === 'ch' ? 'INPUT' : 'OUTPUT'
  if (d.prefs[`cueSel${tag}`] && d.prefs.cueSelTo.includes(kind) && at >= 0 && d.cue.on[at]) selectByKey(d, bay, id)
}
