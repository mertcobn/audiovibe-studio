// HPF, LPF and EQ of any strip: one place for the sound (audio/params.ts) and the graphs (ui/Screens.tsx).
//
// EQ TYPE (OM p.26): Yamaha describes the four in words only. Built on the CL5's EQ code as in the DM7
// (dm7/src/model/eq.ts), TODO(verify) against a real console:
//   PRECISE    the whole curve hits each band's gain at its frequency
//   AGGRESSIVE bands narrow as they boost or cut; SMOOTH: they widen; LEGACY: they simply add up

import { biquadMag, designEq, hpf1, pass2, type Biquad } from '@audiovibe/cl5/dsp/eqDsp'
import type { Eq, Filter, Strip } from './state'

/** 2nd-order pass filter with a Q of its own: the CL5's Butterworth one is the case Q = 1/√2. */
function passQ(fs: number, f: number, high: boolean, q: number): Biquad {
  const [b0, b1, b2, a1, a2] = pass2(fs, f, high)
  // undo the normalization: with cos w and sin w known, only alpha depends on Q
  const alpha0 = (1 - a2) / (1 + a2)
  const alpha = (alpha0 * Math.SQRT1_2) / q
  const k = (1 + alpha0) / (1 + alpha)
  return [b0 * k, b1 * k, b2 * k, a1 * k, (1 - alpha) / (1 + alpha)]
}
const first = (fs: number, f: number, high: boolean): Biquad => {
  const h = hpf1(fs, f)
  // low-pass = 1 − high-pass, over the same pole
  return high ? h : [1 - h[0], h[3] - h[1], 0, h[3], 0]
}
/** Butterworth of 6, 12, 18 or 24 dB/oct. */
export function passFilter(fs: number, f: Filter, high: boolean): Biquad[] {
  if (!f.on) return []
  switch (f.slope) {
    case 6: return [first(fs, f.freq, high)]
    case 18: return [first(fs, f.freq, high), passQ(fs, f.freq, high, 1)]
    case 24: return [passQ(fs, f.freq, high, 0.5412), passQ(fs, f.freq, high, 1.3066)]
    default: return [pass2(fs, f.freq, high)]
  }
}

function bandQ(type: string, q: number, gain: number): number {
  const g = Math.abs(gain)
  if (type === 'AGGRESSIVE') return Math.min(16, q * (1 + g / 9))
  if (type === 'SMOOTH') return Math.max(0.1, q / (1 + g / 12))
  return q
}
export function eqFilters(fs: number, eq: Eq): Biquad[] {
  const last = eq.bands.length - 1
  return designEq(fs, {
    hpf: null,
    eq: {
      on: eq.on, type: eq.type === 'PRECISE' ? 'II' : 'I', att: 0,
      bands: eq.bands.map((b, i) => {
        const gain = b.bypass ? 0 : b.gain
        return { type: i === 0 && eq.lowShelf ? 'lshelf' : i === last && eq.highShelf ? 'hshelf' : 'peak', freq: b.freq, gain, q: bandQ(eq.type, b.q, gain) }
      }),
    },
  }).bands
}

/** Response in dB at each frequency: filters and EQ. */
export function eqCurve(x: Strip, freqs: readonly number[], fs = 48000): number[] {
  const all = [...passFilter(fs, x.hpf, true), ...passFilter(fs, x.lpf, false), ...eqFilters(fs, x.eq)]
  return freqs.map((f) => 20 * Math.log10(Math.max(1e-6, all.reduce((m, q) => m * biquadMag(q, f, fs), 1))))
}
