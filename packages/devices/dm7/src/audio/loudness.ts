// LOUDNESS METER (Yamaha DM7 Reference Manual, LOUDNESS METER screen): Momentary and Short-Term loudness of
// STEREO A, ITU-R BS.1770 (K-weighting, 400 ms and 3 s windows, LUFS = -0.691 + 10·log10 of the summed
// mean squares). The K-weighting biquads are computed for any sample rate from the standard's analog
// prototype (they give BS.1770's published 48 kHz coefficients).

interface Biquad { b0: number; b1: number; b2: number; a1: number; a2: number }

export function kWeighting(fs: number): [Biquad, Biquad] {
  // stage 1: the head's high shelf (+4 dB above ~1.7 kHz)
  let K = Math.tan((Math.PI * 1681.974450955533) / fs)
  const Vh = 10 ** (3.999843853973347 / 20)
  const Vb = Vh ** 0.4996667741545416
  let Q = 0.7071752369554196
  let a0 = 1 + K / Q + K * K
  const shelf = { b0: (Vh + (Vb * K) / Q + K * K) / a0, b1: (2 * (K * K - Vh)) / a0, b2: (Vh - (Vb * K) / Q + K * K) / a0, a1: (2 * (K * K - 1)) / a0, a2: (1 - K / Q + K * K) / a0 }
  // stage 2: the RLB high pass (~38 Hz)
  K = Math.tan((Math.PI * 38.13547087602444) / fs)
  Q = 0.5003270373238773
  a0 = 1 + K / Q + K * K
  const hp = { b0: 1, b1: -2, b2: 1, a1: (2 * (K * K - 1)) / a0, a2: (1 - K / Q + K * K) / a0 }
  return [shelf, hp]
}

const BLOCK_S = 0.1
const MOMENTARY = 4 // × 100 ms
const SHORT = 30 // × 100 ms

export class Loudness {
  private f: [Biquad, Biquad]
  private z = new Float64Array(8) // 2 channels × 2 stages × 2 states
  private acc = 0
  private n = 0
  private readonly blockLen: number
  private blocks: number[] = []

  constructor(fs: number) {
    this.f = kWeighting(fs)
    this.blockLen = Math.round(fs * BLOCK_S)
  }

  reset(): void {
    this.z.fill(0)
    this.acc = 0
    this.n = 0
    this.blocks = []
  }

  /** Two channels (L, R) of the same length. */
  process(l: Float32Array, r: Float32Array): void {
    const [s, h] = this.f
    const z = this.z
    for (let i = 0; i < l.length; i++) {
      let sum = 0
      for (let c = 0; c < 2; c++) {
        const x = c === 0 ? l[i] : r[i]
        const o = c * 4
        // transposed direct form II, shelf then high pass
        const y1 = s.b0 * x + z[o]
        z[o] = s.b1 * x - s.a1 * y1 + z[o + 1]
        z[o + 1] = s.b2 * x - s.a2 * y1
        const y2 = h.b0 * y1 + z[o + 2]
        z[o + 2] = h.b1 * y1 - h.a1 * y2 + z[o + 3]
        z[o + 3] = h.b2 * y1 - h.a2 * y2
        sum += y2 * y2
      }
      this.acc += sum
      if (++this.n >= this.blockLen) {
        this.blocks.push(this.acc / this.n)
        if (this.blocks.length > SHORT) this.blocks.shift()
        this.acc = 0
        this.n = 0
      }
    }
  }

  private over(k: number): number {
    if (this.blocks.length < k) return -Infinity
    let m = 0
    for (let i = this.blocks.length - k; i < this.blocks.length; i++) m += this.blocks[i]
    m /= k
    return m > 0 ? -0.691 + 10 * Math.log10(m) : -Infinity
  }

  /** Momentary loudness (last 400 ms), LUFS; −∞ until 400 ms have passed or in silence. */
  momentary(): number {
    return this.over(MOMENTARY)
  }

  /** Short-Term loudness (last 3 s), LUFS. */
  shortTerm(): number {
    return this.over(SHORT)
  }
}
