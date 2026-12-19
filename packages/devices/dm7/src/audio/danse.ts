// DaNSe dynamic noise suppressor (RM p.456) for the worklet's Premium insert. LOW FREQ … HIGH FREQ is
// split into six bands (subtractive 2nd-order splits: the bands add back to the input exactly); each
// band falls to its GAIN when its level stays under THRESHOLD and comes back at once when it rises,
// closing at the TIGHTNESS release. Below LOW and above HIGH passes untouched. LEARN on listens to the
// noise and, when turned off, sets each band's threshold 6 dB over the noise it heard.
// TODO(verify) Yamaha's algorithm is not published; this is a band expander with the same controls.

type Lp = { b0: number; b1: number; b2: number; a1: number; a2: number; z1: number; z2: number }

function lp(fs: number, f: number): Lp {
  const w = (2 * Math.PI * Math.min(Math.max(f, 10), fs * 0.45)) / fs
  const alpha = Math.sin(w) / (2 * Math.SQRT1_2)
  const c = Math.cos(w)
  const a0 = 1 + alpha
  return { b0: (1 - c) / 2 / a0, b1: (1 - c) / a0, b2: (1 - c) / 2 / a0, a1: (-2 * c) / a0, a2: (1 - alpha) / a0, z1: 0, z2: 0 }
}

function run(f: Lp, x: number): number {
  const y = f.b0 * x + f.z1
  f.z1 = f.b1 * x - f.a1 * y + f.z2
  f.z2 = f.b2 * x - f.a2 * y
  return y
}

const BANDS = 6
const db = (p: number) => 10 * Math.log10(p + 1e-20)

export class Danse {
  private fs: number
  /** Splits: below LOW, the five inner edges, HIGH. */
  private split: Lp[] = []
  private key = ''
  /** LOW FREQ at 20 Hz / HIGH FREQ at 20 kHz: the edge bands reach to DC / to Nyquist. */
  private full = [false, false]
  private env = new Float64Array(BANDS)
  private gain = new Float64Array(BANDS).fill(1)
  private target = new Float64Array(BANDS).fill(1)
  private th = -50
  private learned = new Float64Array(BANDS).fill(-200)
  private heard = new Float64Array(BANDS).fill(-200)
  private learning = false
  private envA: number
  private envR: number
  private open: number
  private close = 0

  constructor(fs: number) {
    this.fs = fs
    this.envA = 1 - Math.exp(-1 / (0.003 * fs))
    this.envR = 1 - Math.exp(-1 / (0.05 * fs))
    this.open = 1 - Math.exp(-1 / (0.002 * fs))
  }

  configure(p: Record<string, number>): void {
    const lo = p['LOW FREQ'] ?? 20
    const hi = Math.max(lo, p['HIGH FREQ'] ?? 20000)
    const key = `${lo}/${hi}`
    if (key !== this.key) {
      this.key = key
      const edges = Array.from({ length: BANDS + 1 }, (_, k) => lo * Math.pow(hi / lo, k / BANDS))
      this.split = edges.map((e) => lp(this.fs, e))
      this.full = [lo <= 20, hi >= 20000]
    }
    this.th = p.THRESHOLD ?? -50
    for (let k = 0; k < BANDS; k++) this.target[k] = Math.pow(10, (p.LINK ? p.GAIN1 : p[`GAIN${k + 1}`]) / 20) || 1
    this.close = 1 - Math.exp(-1 / (((p.TIGHTNESS ?? 300) / 1000) * this.fs))
    const learn = !!p.LEARN
    if (learn && !this.learning) this.heard.fill(-200)
    if (!learn && this.learning) for (let k = 0; k < BANDS; k++) this.learned[k] = this.heard[k] + 6
    this.learning = learn
  }

  process(x: Float32Array, out: Float32Array, frames: number): void {
    const s = this.split
    for (let j = 0; j < frames; j++) {
      let rest = x[j]
      const below = this.full[0] ? 0 : run(s[0], rest)
      rest -= below
      let y = below
      for (let k = 0; k < BANDS; k++) {
        const b = k === BANDS - 1 && this.full[1] ? rest : run(s[k + 1], rest)
        rest -= b
        const p = b * b
        const e = this.env[k]
        this.env[k] = e + (p > e ? this.envA : this.envR) * (p - e)
        const level = db(this.env[k])
        if (this.learning) {
          if (level > this.heard[k]) this.heard[k] = level
          y += b
          continue
        }
        const th = Math.max(this.th, this.learned[k])
        // full GAIN 6 dB under the threshold, a soft knee up to it
        const t = Math.min(1, Math.max(0, (level - th + 6) / 6))
        const want = this.target[k] + (1 - this.target[k]) * t
        const g = this.gain[k]
        this.gain[k] = g + (want > g ? this.open : this.close) * (want - g)
        y += this.gain[k] * b
      }
      out[j] = y + rest
    }
  }
}
