// The channel EQ's TYPE (SELECTED CHANNEL VIEW › EQ › Type, RM p.98): one place for the sound
// (audio/params.ts) and the graphs (ui/Screens.tsx), so what is drawn is what is heard.
//
// Yamaha does not publish the shapes; these are built on the CL5's EQ code (eqDsp.ts), TODO(verify)
// against a real DM7:
//   PRECISE    the whole curve hits each band's set gain at its frequency (the CL's TYPE II solver)
//   AGGRESSIVE bands narrow as they boost or cut (Q × (1 + |gain| / 9)): sharper, more audible moves
//   SMOOTH     bands widen as they boost or cut (Q ÷ (1 + |gain| / 12)): gentle, broad moves
//   LEGACY     the classic CL TYPE I: bands simply add up

import { biquadMag, designEq, hpf1, pass2, type Biquad, type EqDesign, type EqParams } from '@audiovibe/cl5/dsp/eqDsp'
import type { Draft } from 'immer'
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

/** Second-order section with its own Q (a 4th-order Butterworth takes two). */
function pass2q(fs: number, f: number, q: number, high: boolean): Biquad {
  const w = (2 * Math.PI * Math.min(f, fs * 0.49)) / fs
  const c = Math.cos(w)
  const al = Math.sin(w) / (2 * q)
  const a0 = 1 + al
  const k = high ? 1 + c : 1 - c
  return [k / 2 / a0, ((high ? -1 : 1) * k) / a0, k / 2 / a0, (-2 * c) / a0, (1 - al) / a0]
}
function lpf1(fs: number, f: number): Biquad {
  const k = Math.tan((Math.PI * Math.min(f, fs * 0.49)) / fs)
  return [k / (1 + k), k / (1 + k), 0, (k - 1) / (k + 1), 0]
}
export const HPF_SLOPES = [-6, -12, -18, -24]
export const LPF_SLOPES = [-6, -12]
/** The channel's HPF and LPF, Butterworth at their slope (RM p.63). */
export function filterDesign(fs: number, c: Pick<Channel, 'hpf' | 'lpf'>): Biquad[] {
  const { hpf, lpf } = c
  const h = !hpf.on ? [] : hpf.slope === -6 ? [hpf1(fs, hpf.freq)] : hpf.slope === -18 ? [hpf1(fs, hpf.freq), pass2q(fs, hpf.freq, 1, true)] : hpf.slope === -24 ? [pass2q(fs, hpf.freq, 0.5412, true), pass2q(fs, hpf.freq, 1.3066, true)] : [pass2(fs, hpf.freq, true)]
  const l = !lpf.on ? [] : lpf.slope === -6 ? [lpf1(fs, lpf.freq)] : [pass2(fs, lpf.freq, false)]
  return [...h, ...l]
}

/** Bank A/B (RM p.62): the bank in use and the other one change places. */
export function swapEqBank(c: Draft<Channel>): void {
  const { type, bands, att, loShelf, hiShelf, alt } = c.eq
  Object.assign(c.eq, { ...alt, alt: { type, bands, att, loShelf, hiShelf }, bank: c.eq.bank === 'A' ? 'B' : 'A' })
}
/** What D.Gain does to the channel: its setting, and with GC on what A.Gain was turned since. */
export const digitalDb = (c: Pick<Channel, 'dgain' | 'gc' | 'gcRef' | 'gain'>): number => c.dgain + (c.gc ? c.gcRef - c.gain : 0)
export function toggleGc(c: Draft<Channel>): void {
  c.gc = !c.gc
  c.gcRef = c.gain
}
/** Flat: every band's gain to 0 dB. */
export function flatEq(c: Draft<Channel>): void {
  c.eq.bands.forEach((b) => { b.gain = 0 })
}

/** A channel's EQ as the CL5's EQ code takes it (the filters are `filterDesign`'s). */
export function eqParams(c: Channel): EqParams {
  const type = eqTypeOf(c)
  return {
    hpf: { on: false, freq: 20, slope: -12 },
    eq: { on: c.eq.on, type: type === 'PRECISE' ? 'II' : 'I', att: c.eq.att, bands: c.eq.bands.map((b, k) => ({ type: k === 0 && c.eq.loShelf ? 'lshelf' : k === 3 && c.eq.hiShelf ? 'hshelf' : 'peak', freq: b.freq, gain: b.bypass ? 0 : b.gain, q: bandQ(type, b.q, b.gain) })) },
  }
}

export const designChannelEq = (fs: number, c: Channel): EqDesign => ({ ...designEq(fs, eqParams(c)), hpf: filterDesign(fs, c) })

/** The response in dB at each frequency (the EQ graphs): one design, many points. */
export function eqCurve(c: Channel, freqs: readonly number[], fs = 48000): number[] {
  const d = designChannelEq(fs, c)
  return freqs.map((f) => 20 * Math.log10(Math.max(1e-12, [...d.hpf, ...d.bands].reduce((m, q) => m * biquadMag(q, f, fs), d.gain))))
}
