// ASSIST (Yamaha DM7 Reference Manual, ASSIST screen; training video #8): HA Assist proposes each assigned
// channel's analog gain so its input reaches the Target Level (factory -18 dB), never above Max Gain (factory 40 dB);
// Apply sets it. Set by SEL adds or removes channels with their [SEL] keys.
// Comp Assist (RM p.405) suggests Dyn2 compressor settings from the channel's level; Fader Assist (p.405-408) balances
// up to four groups of channels on their faders, by hand with Apply or by itself in Auto mode. Yamaha does not publish
// either algorithm: here Comp puts the threshold 6 dB under the input level (ratio 4:1, attack 30 ms, release 250 ms), and
// Fader brings every member of a group to the group's average level after the fader.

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

/** Comp Assist's proposal for a channel whose input meters `levelDb`; null in silence. */
export function compProposal(levelDb: number): { threshold: number; ratio: number; attack: number; release: number } | null {
  if (!Number.isFinite(levelDb)) return null
  return { threshold: Math.max(-54, Math.min(0, Math.round(levelDb - 6))), ratio: 4, attack: 30, release: 250 }
}

/** Comp Assist Apply: the assigned channels' Dyn2 takes the proposal and turns on. */
export function applyComp(d: Draft<Dm7State>, levels: readonly number[]): void {
  d.assist.comp.forEach((on, ch) => {
    const p = on ? compProposal(levels[ch] ?? -Infinity) : null
    if (p) Object.assign(d.channels[ch].dyn2, p, { on: true })
  })
}

/** Fader Assist group button: none → 1 → 2 → 3 → 4 → none. */
export function cycleFaderGroup(d: Draft<Dm7State>, ch: number): void {
  if (ch >= 0 && ch < d.assist.fader.length) d.assist.fader[ch] = (d.assist.fader[ch] + 1) % 5
}

/** Fader Assist's proposed fader per channel (null: not in a group, silent, or alone in its group). */
export function faderProposals(s: Dm7State, levels: readonly number[]): (number | null)[] {
  const post = (ch: number) => (levels[ch] ?? -Infinity) + s.channels[ch].fader
  const avg = [0, 1, 2, 3, 4].map((g) => {
    const m = s.assist.fader.flatMap((x, ch) => (x === g && g > 0 && Number.isFinite(post(ch)) ? [post(ch)] : []))
    return m.length > 1 ? m.reduce((a, b) => a + b, 0) / m.length : null
  })
  return s.assist.fader.map((g, ch) => {
    const a = avg[g]
    if (a === null || !Number.isFinite(levels[ch] ?? -Infinity)) return null
    return Math.max(-60, Math.min(10, Math.round(a - (levels[ch] as number))))
  })
}

/** Fader Assist Apply (or Auto): the grouped channels take their proposal; true if any fader moved. */
export function applyFader(d: Draft<Dm7State>, levels: readonly number[]): boolean {
  let moved = false
  faderProposals(d as Dm7State, levels).forEach((p, ch) => {
    if (p === null || Math.abs(d.channels[ch].fader - p) < 1) return
    d.channels[ch].fader = p
    moved = true
  })
  return moved
}

/** A channel button (or [SEL] with Set by SEL) on the ASSIST screen's current Assist Type. */
export function assignAssist(d: Draft<Dm7State>, ch: number): void {
  if (d.assist.tab === 'Comp') d.assist.comp[ch] = !d.assist.comp[ch]
  else if (d.assist.tab === 'Fader') cycleFaderGroup(d, ch)
  else toggleHaChannel(d, ch)
}
