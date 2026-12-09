// Real time analyzer: 1/6 octave bands, 61 bands from 20 Hz to 20 kHz (RM p121), from a block of
// samples of the analysed signal (mixWorklet.ts collects it). A full-scale sine reads 0 dB in its band.

import { RTA_BANDS } from '../model/meter'

export const RTA_SIZE = 4096

/** In-place radix-2 FFT of re/im (length a power of two). */
function fft(re: Float64Array, im: Float64Array): void {
  const n = re.length
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1
    for (; j & bit; bit >>= 1) j ^= bit
    j ^= bit
    if (i < j) {
      ;[re[i], re[j]] = [re[j], re[i]]
      ;[im[i], im[j]] = [im[j], im[i]]
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const a = (-2 * Math.PI) / len
    const wr = Math.cos(a)
    const wi = Math.sin(a)
    for (let i = 0; i < n; i += len) {
      let cr = 1
      let ci = 0
      for (let k = 0; k < len / 2; k++) {
        const u = i + k
        const v = u + len / 2
        const tr = re[v] * cr - im[v] * ci
        const ti = re[v] * ci + im[v] * cr
        re[v] = re[u] - tr
        im[v] = im[u] - ti
        re[u] += tr
        im[u] += ti
        const nr = cr * wr - ci * wi
        ci = cr * wi + ci * wr
        cr = nr
      }
    }
  }
}

const hann = (n: number) => Float64Array.from({ length: n }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (n - 1)))
let window: Float64Array | null = null

/** Band levels in dB (full-scale sine = 0 dB), -Infinity for silence. */
export function bandLevels(samples: Float32Array, sampleRate: number): number[] {
  const n = RTA_SIZE
  if (!window) window = hann(n)
  const re = new Float64Array(n)
  const im = new Float64Array(n)
  for (let i = 0; i < n; i++) re[i] = (samples[i] ?? 0) * window[i]
  fft(re, im)
  // a full-scale sine of amplitude 1 gives |X| = n/4 under the Hann window; the window spreads it
  // over about 1.5 bins of power, so the power is normalized by sum(w^2) instead
  let wsum = 0
  for (let i = 0; i < n; i++) wsum += window[i] * window[i]
  const power = (k: number) => (2 * (re[k] * re[k] + im[k] * im[k])) / (wsum * n) // mean-square per bin
  const hz = sampleRate / n
  const edge = Math.pow(2, 1 / 12)
  return RTA_BANDS.map((f) => {
    const lo = f / edge
    const hi = f * edge
    let k0 = Math.ceil(lo / hz)
    let k1 = Math.floor(hi / hz)
    if (k1 < k0) k0 = k1 = Math.round(f / hz) // a band narrower than a bin: the nearest bin
    let p = 0
    for (let k = Math.max(1, k0); k <= Math.min(n / 2 - 1, k1); k++) p += power(k)
    // a sine's mean square is 1/2: scale so it reads 0 dB
    return p > 1e-14 ? 10 * Math.log10(p * 2) : -Infinity
  })
}

/**
 * Ballistics (RM p122 6): with BALLISTICS on the bars fall at a rate (FAST/SLOW) instead of
 * following each block; they always rise at once.
 */
export function rtaBallistics(prev: number[], next: number[], dtSec: number, on: boolean, speed: 'FAST' | 'SLOW'): number[] {
  if (!on || !prev.length) return next
  // TODO(verify): the decay rates of FAST and SLOW
  const fall = (speed === 'FAST' ? 24 : 8) * dtSec
  return next.map((v, i) => Math.max(v, (prev[i] ?? -Infinity) - fall))
}

/** HOLD: the peak of every band since HOLD was turned on. */
export function rtaHold(held: number[], next: number[]): number[] {
  return next.map((v, i) => Math.max(v, held[i] ?? -Infinity))
}
