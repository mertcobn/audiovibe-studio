// DCA Roll-out (RM p68-69): the channels assigned to a DCA group come up on the faders of one
// block (A, B = Centralogic or C on CL5), from the left or the right. A DCA strip's [SEL] key
// rolls its group out; pressing it again ends Roll-out mode.

import type { ConsoleState } from './console'
import { ALL_CHANNEL_IDS } from './ids'
import { pairOf, type StripTarget } from './banks'

export type RollBlock = 'A' | 'B' | 'C'

export interface RollOutState {
  /** ROLL-OUT BLOCK and ALIGN in the DCA ROLL-OUT window. A and LEFT on the RM p69 screenshot. TODO(verify) factory values */
  block: RollBlock
  align: 'left' | 'right'
  /** DCA group rolled out (0-15), or null when Roll-out mode is off. */
  dca: number | null
}

export function createRollOut(): RollOutState {
  return { block: 'A', align: 'left', dca: null }
}

/** Faders per block on CL5 (OM p10-13). */
export const ROLL_BLOCK_SIZE: Record<RollBlock, number> = { A: 16, B: 8, C: 8 }

/** Strips of the channels assigned to a DCA group, in channel order; a stereo pair takes one strip. */
export function dcaMemberStrips(c: ConsoleState, dca: number): StripTarget[] {
  const out: StripTarget[] = []
  for (const id of ALL_CHANNEL_IDS) {
    if (!c.channels[id].dca[dca]) continue
    const t = pairOf(id) ?? id
    if (!out.includes(t)) out.push(t)
  }
  return out
}

/**
 * Strips of `block` while a group is rolled out to it, or null. Channels beyond the block's
 * fader count cannot be controlled (RM p68 NOTE); unused faders stay empty.
 */
export function rolledStrips(c: ConsoleState, r: RollOutState, block: RollBlock): StripTarget[] | null {
  if (r.dca === null || r.block !== block) return null
  const n = ROLL_BLOCK_SIZE[block]
  const members = dcaMemberStrips(c, r.dca).slice(0, n)
  const pad = Array<StripTarget>(n - members.length).fill('')
  return r.align === 'left' ? [...members, ...pad] : [...pad, ...members]
}

/** [SEL] of a DCA strip or a DCA button in the window: roll the group out, or end Roll-out mode (RM p68). */
export function pressRollOut(r: RollOutState, dca: number): void {
  r.dca = r.dca === dca ? null : dca
}
