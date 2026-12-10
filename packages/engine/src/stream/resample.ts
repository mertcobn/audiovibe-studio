// Rate conversion for the stream worker: Opus always decodes at 48 kHz, the engine runs at 44.1 kHz.
// Windowed-sinc (Kaiser) polyphase filter, 32 taps, pass band to 20 kHz. Works on any part of a
// track: a part decoded with `inputSpan`'s margin gives the same samples as the whole track.

const HALF = 16
const CUTOFF_HZ = 20000
const KAISER_BETA = 8

function bessel0(x: number): number {
  let sum = 1
  let term = 1
  for (let k = 1; k < 30; k++) {
    term *= (x / (2 * k)) ** 2
    sum += term
  }
  return sum
}

const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a)

export interface Resampler {
  /** Input frames [a, b) needed for output frames [from, from + count). */
  inputSpan(from: number, count: number): [number, number]
  /** Output frames [from, from + count) from `src`, whose first sample is input frame `srcStart`. */
  range(src: Float32Array, srcStart: number, from: number, count: number): Float32Array
}

export function resampler(inRate: number, outRate: number): Resampler {
  if (inRate === outRate) {
    return {
      inputSpan: (from, count) => [from, from + count],
      range: (src, srcStart, from, count) => {
        const out = new Float32Array(count)
        for (let i = 0; i < count; i++) {
          const k = from + i - srcStart
          out[i] = k >= 0 && k < src.length ? src[k] : 0
        }
        return out
      },
    }
  }
  const g = gcd(inRate, outRate)
  const up = outRate / g // phases
  const down = inRate / g // input step per output frame, in phases
  const fc = Math.min(CUTOFF_HZ, outRate / 2, inRate / 2) / inRate
  const taps = 2 * HALF
  // table[p * taps + k]: weight of input frame (base - HALF + 1 + k) for an output at base + p/up
  const table = new Float32Array(up * taps)
  const norm = bessel0(KAISER_BETA)
  for (let p = 0; p < up; p++) {
    const frac = p / up
    let sum = 0
    for (let k = 0; k < taps; k++) {
      const d = k - HALF + 1 - frac
      const x = 2 * fc * d
      const sinc = x === 0 ? 1 : Math.sin(Math.PI * x) / (Math.PI * x)
      const r = d / HALF
      const w = Math.abs(r) >= 1 ? 0 : bessel0(KAISER_BETA * Math.sqrt(1 - r * r)) / norm
      const h = 2 * fc * sinc * w
      table[p * taps + k] = h
      sum += h
    }
    for (let k = 0; k < taps; k++) table[p * taps + k] /= sum // unity gain at DC
  }
  return {
    inputSpan(from, count) {
      const a = Math.floor((from * down) / up) - HALF + 1
      const b = Math.floor(((from + count - 1) * down) / up) + HALF + 1
      return [a, b]
    },
    range(src, srcStart, from, count) {
      const out = new Float32Array(count)
      const n = src.length
      for (let i = 0; i < count; i++) {
        const pos = (from + i) * down
        const base = Math.floor(pos / up)
        const p = pos - base * up
        const first = base - HALF + 1 - srcStart
        const row = p * taps
        let acc = 0
        if (first >= 0 && first + taps <= n) {
          for (let k = 0; k < taps; k++) acc += src[first + k] * table[row + k]
        } else {
          for (let k = 0; k < taps; k++) {
            const j = first + k
            if (j >= 0 && j < n) acc += src[j] * table[row + k]
          }
        }
        out[i] = acc
      }
      return out
    },
  }
}
