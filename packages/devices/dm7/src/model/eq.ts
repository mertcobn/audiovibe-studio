// The channel EQ's TYPE (SELECTED CHANNEL VIEW › EQ › Type, RM p.98): one place for the sound
// (audio/params.ts) and the graphs (ui/Screens.tsx), so what is drawn is what is heard.
//
// Yamaha does not publish the shapes; these are built on the CL5's EQ code (eqDsp.ts), TODO(verify)
// against a real DM7:
//   PRECISE    the whole curve hits each band's set gain at its frequency (the CL's TYPE II solver)
//   AGGRESSIVE bands narrow as they boost or cut (Q × (1 + |gain| / 9)): sharper, more audible moves
//   SMOOTH     bands widen as they boost or cut (Q ÷ (1 + |gain| / 12)): gentle, broad moves
//   LEGACY     the classic CL TYPE I: bands simply add up

import { designEq, eqResponseDb, type EqDesign, type EqParams } from '@audiovibe/cl5/dsp/eqDsp'
import type { Channel } from './state'

export const EQ_TYPES = ['PRECISE', 'AGGRESSIVE', 'SMOOTH', 'LEGACY'] as const
export type EqType = (typeof EQ_TYPES)[number]

export const eqTypeOf = (c: Channel): EqType => (EQ_TYPES.includes(c.eq.type as EqType) ? (c.eq.type as EqType) : 'PRECISE')

/** The next type in the list (the Type button steps through them). */
export const nextEqType = (t: string): EqType => EQ_TYPES[(EQ_TYPES.indexOf(t as EqType) + 1) % EQ_TYPES.length]

function bandQ(type: EqType, q: number, gain: number): number {
  const g = Math.abs(gain)
  if (type === 'AGGRESSIVE') return Math.min(16, q * (1 + g / 9))
  if (type === 'SMOOTH') return Math.max(0.1, q / (1 + g / 12))
  return q
}

/** A channel's HPF and EQ as the CL5's EQ code takes them. */
export function eqParams(c: Channel): EqParams {
  const type = eqTypeOf(c)
  return {
    hpf: { on: c.hpf.on, freq: c.hpf.freq, slope: -12 },
    eq: { on: c.eq.on, type: type === 'PRECISE' ? 'II' : 'I', att: 0, bands: c.eq.bands.map((b) => ({ type: 'peak', freq: b.freq, gain: b.gain, q: bandQ(type, b.q, b.gain) })) },
  }
}

export const designChannelEq = (fs: number, c: Channel): EqDesign => designEq(fs, eqParams(c))

/** The response in dB at each frequency (the EQ graphs): one design, many points. */
export function eqCurve(c: Channel, freqs: readonly number[], fs = 48000): number[] {
  const p = eqParams(c)
  const d = designEq(fs, p)
  return freqs.map((f) => eqResponseDb(p, f, fs, d))
}
