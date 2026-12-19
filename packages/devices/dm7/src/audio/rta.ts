// RTA (SELECTED CHANNEL VIEW › EQ › RTA, RM p.98): what the selected channel plays, after its
// processing, in 31 third-octave bands (ISO 266 centres, 20 Hz-20 kHz). A bank of band-pass filters
// (two RBJ sections per band, 0 dB at the centre, together about a third of an octave wide at −3 dB)
// runs in the worklet on that one channel only;
// each band reports its RMS level in dBFS (a full-scale sine reads 0 dB) since the last report.
// No side effects: the worklet imports it.

export const RTA_FREQS = [20, 25, 31.5, 40, 50, 63, 80, 100, 125, 160, 200, 250, 315, 400, 500, 630, 800, 1000, 1250, 1600, 2000, 2500, 3150, 4000, 5000, 6300, 8000, 10000, 12500, 16000, 20000]
/** Each of the two sections; cascaded they narrow to ≈ 1/3 octave (−3 dB). */
const Q_SECTION = 2.8
/** Below this a band reads silent. */
export const RTA_FLOOR = -120

const tiny = (v: number) => (Math.abs(v) < 1e-20 ? 0 : v)

export class RtaBank {
  private c: Float64Array
  private z: Float64Array
  private sum = new Float64Array(RTA_FREQS.length)
  private n = 0
  constructor(fs: number) {
    const n = RTA_FREQS.length
    this.c = new Float64Array(n * 5)
    this.z = new Float64Array(n * 4)
    RTA_FREQS.forEach((f, k) => {
      const w = (2 * Math.PI * Math.min(f, fs * 0.45)) / fs
      const alpha = Math.sin(w) / (2 * Q_SECTION)
      const a0 = 1 + alpha
      this.c.set([alpha / a0, 0, -alpha / a0, (-2 * Math.cos(w)) / a0, (1 - alpha) / a0], k * 5)
    })
  }
  /** Feed one block (transposed direct form II per band). */
  process(x: Float32Array, frames: number) {
    const c = this.c
    const z = this.z
    const sum = this.sum
    for (let k = 0; k < RTA_FREQS.length; k++) {
      const o = k * 5
      const b0 = c[o], b2 = c[o + 2], a1 = c[o + 3], a2 = c[o + 4]
      const zo = k * 4
      let z1 = z[zo], z2 = z[zo + 1], z3 = z[zo + 2], z4 = z[zo + 3]
      let acc = 0
      for (let i = 0; i < frames; i++) {
        const v = x[i]
        const y = b0 * v + z1
        z1 = -a1 * y + z2
        z2 = b2 * v - a2 * y
        const u = b0 * y + z3
        z3 = -a1 * u + z4
        z4 = b2 * y - a2 * u
        acc += u * u
      }
      // keep denormals out of a silent channel's state
      z[zo] = tiny(z1)
      z[zo + 1] = tiny(z2)
      z[zo + 2] = tiny(z3)
      z[zo + 3] = tiny(z4)
      sum[k] += acc
    }
    this.n += frames
  }
  /** Levels since the last read, dBFS (sine scale), into `out`; then starts over. */
  read(out: number[]): number[] {
    for (let k = 0; k < RTA_FREQS.length; k++) {
      const ms = this.n ? this.sum[k] / this.n : 0
      out[k] = ms > 0 ? Math.max(RTA_FLOOR, 10 * Math.log10(ms * 2)) : RTA_FLOOR
    }
    this.sum.fill(0)
    this.n = 0
    return out
  }
  reset() {
    this.z.fill(0)
    this.sum.fill(0)
    this.n = 0
  }
}
