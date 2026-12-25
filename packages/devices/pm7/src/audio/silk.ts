// SILK of the hybrid mic preamp (OM p.25). Yamaha and Rupert Neve Designs publish no curves, only that it is the
// compression and saturation of an audio transformer, BLUE "rich and powerful", RED "bright and lively", and that
// TEXTURE sets how much. So this is our own model of that, TODO(verify) by ear against a real console: a band of the
// signal (BLUE: the lows, where a transformer core saturates; RED: the highs) goes through a soft, slightly lopsided
// curve (2nd and 3rd harmonics) and is lifted a little.

const BIAS = 0.25
const T0 = Math.tanh(BIAS)
const SLOPE = 1 - T0 * T0

export class Silk {
  private red = false
  /** TEXTURE 0…1 now and to glide to; −1 off. */
  private amount = 0
  private target = 0
  private lp = 0
  private dc = 0
  private readonly fs: number
  constructor(fs: number) {
    this.fs = fs
  }
  set(s: { red: boolean; texture: number } | null): void {
    // on with TEXTURE at 0 still colours a little
    this.target = s ? 0.1 + 0.09 * s.texture : 0
    if (s && s.red !== this.red) {
      this.red = s.red
      this.lp = 0
    }
  }
  get active(): boolean {
    return this.amount > 0 || this.target > 0
  }
  process(x: Float32Array, frames: number): void {
    const c = 1 - Math.exp((-2 * Math.PI * (this.red ? 2500 : 300)) / this.fs)
    const block = 1 - Math.exp((-2 * Math.PI * 10) / this.fs)
    const step = (this.target - this.amount) / frames
    let a = this.amount
    for (let i = 0; i < frames; i++) {
      a += step
      this.lp += c * (x[i] - this.lp)
      const band = this.red ? x[i] - this.lp : this.lp
      const drive = 1 + 4 * a
      const y = (Math.tanh(drive * band + BIAS) - T0) / (SLOPE * drive)
      // the lopsided curve leaves an offset: taken out again
      const d = y - band
      this.dc += block * (d - this.dc)
      x[i] += a * (d - this.dc + 0.15 * band)
    }
    this.amount = this.target
    if (Math.abs(this.lp) < 1e-15) this.lp = 0
    if (Math.abs(this.dc) < 1e-15) this.dc = 0
  }
}
