// The RTA of the EQ window (OM p.199): the signal after the EQ in 1/12-octave bars from 20 Hz to 20 kHz, dBFS (a
// full-scale sine reads 0 dB). Worked out on the main thread from the samples the worklet sends with its meters.

import { RTA_SIZE } from './protocol'

/** Centre of each bar. */
export const RTA_BANDS = Array.from({ length: 120 }, (_, i) => 20 * 2 ** ((i + 0.5) * (Math.log2(1000) / 120)))
const HALF_BAND = 2 ** (Math.log2(1000) / 240)
export const RTA_FLOOR = -120

const window = Float64Array.from({ length: RTA_SIZE }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / RTA_SIZE))

/** Radix-2 FFT in place. */
function fft(re: Float64Array, im: Float64Array): void {
  const n = re.length
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1
    for (; j & bit; bit >>= 1) j ^= bit
    j ^= bit
    if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]] }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const w = (-2 * Math.PI) / len
    const half = len / 2
    for (let k = 0; k < half; k++) {
      const c = Math.cos(w * k)
      const s = Math.sin(w * k)
      for (let i = k; i < n; i += len) {
        const x = re[i + half] * c - im[i + half] * s
        const y = re[i + half] * s + im[i + half] * c
        re[i + half] = re[i] - x
        im[i + half] = im[i] - y
        re[i] += x
        im[i] += y
      }
    }
  }
}

/** Level of every bar: the strongest bin in it; a bar narrower than a bin takes the bin it lies in. */
export function rtaLevels(wave: Float32Array, fs: number): number[] {
  const re = Float64Array.from(wave, (v, i) => v * window[i])
  const im = new Float64Array(RTA_SIZE)
  fft(re, im)
  return RTA_BANDS.map((f) => {
    const lo = Math.round((f / HALF_BAND) * (RTA_SIZE / fs))
    const hi = Math.max(lo, Math.round(f * HALF_BAND * (RTA_SIZE / fs)))
    let most = 0
    for (let i = lo; i <= hi; i++) most = Math.max(most, Math.hypot(re[i], im[i]))
    // the window halves a sine, whose power is split over two bins of n/2
    return most ? Math.max(RTA_FLOOR, 20 * Math.log10((most * 4) / RTA_SIZE)) : RTA_FLOOR
  })
}
