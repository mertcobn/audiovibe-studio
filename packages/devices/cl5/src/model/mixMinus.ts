// MIX MINUS (RM p84-85): a shortcut that sets up one MIX or MATRIX bus as a monitor feed
// without the selected input channels (a performer or announcer hearing everyone but themselves).
// It only sets parameters; they can be edited freely afterwards (RM p84 NOTE).

import type { ConsoleState } from './console'
import { editLinkedSends, isFixedDest } from './buses'
import { INPUT_IDS } from './ids'
import { dbToStep } from './fader'
import { safeUnitOf } from './recallSafe'

/** A destination can be any MIX or MATRIX bus except a FIXED one (RM p84 step 4). */
export function canMixMinus(c: ConsoleState, dest: number): boolean {
  return !isFixedDest(c.buses, dest)
}

/**
 * OK in the MIX MINUS window (RM p84 step 5), for every input channel's send to `dest`:
 * the channels picked with [SEL] go to -∞ dB, all others to nominal (0.0 dB); every send is
 * switched on and set to POST. An ST IN channel counts with both sides.
 * `removed` holds [SEL] units ("CH3", "STIN2").
 */
export function applyMixMinus(c: ConsoleState, removed: string[], dest: number): void {
  if (!canMixMinus(c, dest)) return
  for (const id of INPUT_IDS) {
    const off = removed.includes(safeUnitOf(id))
    editLinkedSends(c, id, dest, (s) => {
      s.level = dbToStep(off ? -Infinity : 0)
      s.on = true
      s.pre = false
    })
  }
}
