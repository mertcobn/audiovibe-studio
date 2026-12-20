// ASSIST (Yamaha DM7 Reference Manual, ASSIST screen; training video #8): HA Assist proposes each assigned
// channel's analog gain so its input reaches the Target Level (factory -18 dB), never above Max Gain (factory 40 dB);
// Apply sets it. Set by SEL adds or removes channels with their [SEL] keys. Fader and Comp Assist are not here.

import type { Draft } from 'immer'
import { GAIN_MIN, type Dm7State } from './state'

/** The proposed gain for a channel at `gain` whose input meters `levelDb` (dBFS, after its head amp); null in silence. */
export function haProposal(gain: number, levelDb: number, target: number, maxGain: number): number | null {
  if (!Number.isFinite(levelDb)) return null
  return Math.max(GAIN_MIN, Math.min(maxGain, Math.round(gain + target - levelDb)))
}

export function toggleHaChannel(d: Draft<Dm7State>, ch: number): void {
  if (ch >= 0 && ch < d.assist.ha.length) d.assist.ha[ch] = !d.assist.ha[ch]
}

/** Apply: the assigned channels whose proposal is known take it. */
export function applyHa(d: Draft<Dm7State>, levels: readonly number[], only?: number): void {
  d.assist.ha.forEach((on, ch) => {
    if (!on || (only !== undefined && only !== ch)) return
    const p = haProposal(d.channels[ch].gain, levels[ch] ?? -Infinity, d.assist.target, d.assist.maxGain)
    if (p !== null) d.channels[ch].gain = p
  })
}
