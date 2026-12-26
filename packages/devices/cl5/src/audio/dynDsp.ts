// The dynamics processors of the channels (RM p61-64, p299): GATE, DUCKING, COMPRESSOR, EXPANDER,
// COMPANDER-H/S and DE-ESSER, run by the mixer (mixWorklet.ts) after each channel's EQ. The static
// curve (dynCurve) is the one the dynamics graphs draw (model/dynamics.ts dynResponse), so what is
// drawn is what is heard.
//
// Detector: the peak of the key signal (after the KEY IN FILTER of GATE/DUCKING, after the band
// filter of the DE-ESSER) in sub-blocks of 16 samples, with a 20 ms fall. The gain computer reads
// the curve at that level; the gain moves in dB with ATTACK, and RELEASE (or HOLD then DECAY for
// GATE/DUCKING), interpolated linearly inside each sub-block.
// TODO(verify): Yamaha's detector (peak/RMS), soft knee shape, the DE-ESSER ratio (4:1 here) and
// the COMPANDER-S soft knee (same as -H here) are not published. The DE-ESSER detects on its
// band (HPF or BPF at FREQUENCY) and lowers the whole signal (a wideband de-esser).
//
// Runs in the AudioWorkletGlobalScope too: no imports with side effects.

import type { Biquad } from './eqDsp'
import { pass2 } from './eqDsp'

export type DynKind = 'GATE' | 'DUCKING' | 'COMPRESSOR' | 'EXPANDER' | 'COMPANDER-H' | 'COMPANDER-S' | 'DE-ESSER'

/** The curve's settings: what the graph and the gain computer read. */
export interface DynCurveParams {
  type: DynKind
  threshold: number
  /** GATE / DUCKING, dB; -Infinity for -∞. */
  range: number
  /** The ratio itself (Infinity for ∞:1). */
  ratio: number
  /** 0 hard, 1-5 soft. */
  knee: number
  /** COMPANDER width, dB. */
  width: number
  outGain: number
}

/** What the DSP needs of one processor (dynSettings), sent to the mixer. */
export interface DynSettings extends DynCurveParams {
  /** Times in seconds. */
  attack: number
  hold: number
  decay: number
  release: number
  /** KEY IN FILTER (GATE/DUCKING) or the DE-ESSER band filter; null: none. */
  filter: Biquad | null
  /** Behringer X32's compressor/expander modes (the Yamahas have none of them): */
  /** RMS level detection instead of peak. */
  rms?: boolean
  /** The gain moves at a constant rate, LIN_DB per attack / release time, instead of exponentially. */
  linear?: boolean
  /** HOLD before the release of a compressor or expander. */
  holds?: boolean
  /** Times follow the programme: short peaks let go fast, long passages slowly. */
  auto?: boolean
}

/** RMS averaging time, s; dB a linear envelope moves in one attack / release time; AUTO's times, s. */
const RMS_TIME = 0.02
const LIN_DB = 10
const AUTO = { attack: 0.005, fast: 0.06, slowAttack: 0.3, slow: 0.9 }

/** The model fields dynSettings reads (model/dynamics.ts DynamicsState). */
export interface DynSource {
  on: boolean
  type: DynKind
  threshold: number
  range: number
  attack: number
  hold: number
  decay: number
  release: number
  ratio: number
  outGain: number
  knee: number
  width: number
  freq: number
  deType: 'HPF' | 'BPF'
  q: number
  keyFilter: { type: 'HPF' | 'BPF' | 'LPF' | null; q: number; freq: number }
}

/** RATIO steps (model/dynamics.ts RATIOS, RM p299). */
export const DYN_RATIOS = [1, 1.1, 1.3, 1.5, 1.7, 2, 2.5, 3, 3.5, 4, 5, 6, 8, 10, 20, Infinity]

const DEESSER_RATIO = 4

/** KEY IN of a processor in the mixer: a column, or the node's own signal before its EQ / after its EQ. */
export const KEY_SELF_PRE = -1
export const KEY_SELF_EQ = -2

/** Static input/output curve in dB (the dynamics graphs, RM p61-63). */
export function dynCurve(p: DynCurveParams, x: number): number {
  const t = p.threshold
  const ratio = p.ratio
  const compress = (v: number) => (v <= t ? v : t + (ratio === Infinity ? 0 : (v - t) / ratio))
  switch (p.type) {
    case 'GATE':
      return x < t ? x + p.range : x
    case 'DUCKING':
      return x >= t ? x + p.range : x
    case 'COMPRESSOR': {
      const w = p.knee * 3 // soft knee width in dB
      if (w > 0 && Math.abs(x - t) < w / 2) {
        const slope = ratio === Infinity ? 0 : 1 / ratio
        return x + ((slope - 1) * (x - t + w / 2) ** 2) / (2 * w) + p.outGain
      }
      return compress(x) + p.outGain
    }
    case 'EXPANDER': {
      const w = p.knee * 3
      if (w > 0 && Math.abs(x - t) < w / 2 && ratio !== Infinity) return x - ((ratio - 1) * (t + w / 2 - x) ** 2) / (2 * w) + p.outGain
      return (x >= t ? x : ratio === Infinity ? -Infinity : t + (x - t) * ratio) + p.outGain
    }
    case 'COMPANDER-H':
    case 'COMPANDER-S': {
      const low = t - p.width
      if (x >= t) return compress(x) + p.outGain
      if (x >= low) return x + p.outGain
      return low + (x - low) * ratio + p.outGain
    }
    case 'DE-ESSER':
      return x <= t ? x : t + (x - t) / DEESSER_RATIO
  }
}

/** Cookbook band-pass, 0 dB peak. */
function bandPass(fs: number, f: number, q: number): Biquad {
  const w = (2 * Math.PI * Math.min(Math.max(f, 10), fs * 0.49)) / fs
  const alpha = Math.sin(w) / (2 * Math.max(q, 0.1))
  const a0 = 1 + alpha
  return [alpha / a0, 0, -alpha / a0, (-2 * Math.cos(w)) / a0, (1 - alpha) / a0]
}

/** The KEY IN FILTER (RM p62) as a biquad; also what the KEY IN CUE hears (monitorPath.ts). */
export function keyFilterBiquad(fs: number, type: 'HPF' | 'BPF' | 'LPF' | null, f: number, q: number): Biquad | null {
  if (type === 'HPF') return pass2(fs, f, true)
  if (type === 'LPF') return pass2(fs, f, false)
  if (type === 'BPF') return bandPass(fs, f, q)
  return null
}

/** A processor's settings for the mixer; null when it is off (it then costs nothing). */
export function dynSettings(d: DynSource, fs: number): DynSettings | null {
  if (!d.on) return null
  const s = (ms: number) => Math.max(0, Number.isFinite(ms) ? ms : 0) / 1000
  const gating = d.type === 'GATE' || d.type === 'DUCKING'
  return {
    type: d.type,
    threshold: d.threshold,
    range: d.range,
    ratio: DYN_RATIOS[d.ratio] ?? 1,
    knee: d.knee,
    width: d.width,
    outGain: gating || d.type === 'DE-ESSER' ? 0 : d.outGain,
    attack: s(d.attack),
    hold: s(d.hold),
    decay: s(d.decay),
    release: s(d.release),
    filter: d.type === 'DE-ESSER' ? (d.deType === 'HPF' ? pass2(fs, d.freq, true) : bandPass(fs, d.freq, d.q)) : gating ? keyFilterBiquad(fs, d.keyFilter.type, d.keyFilter.freq, d.keyFilter.q) : null,
  }
}

/** Sub-block of the gain computer, samples. */
const K = 16
/** The gain never goes below this (dB); at it the output is silent. */
const FLOOR_DB = -144
const DETECT_FALL = 0.02

const coef = (fs: number, t: number) => (t <= 0 ? 0 : Math.exp(-K / (fs * t)))

/** One dynamics processor. `set(null)` switches it off: it then copies its input. */
export class Dynamics {
  private s: DynSettings | null = null
  private fs: number
  private env = 0
  /** Gain now, dB (without OUTGAIN), and linear. */
  private gDb = 0
  private gLin = 1
  private holdLeft = 0
  private out = 1
  private aC = 0
  private rC = 0
  private dC = 0
  private fall = 0
  /** Key / band filter state. */
  private kz1 = 0
  private kz2 = 0
  private bz1 = 0
  private bz2 = 0
  private key = new Float32Array(128)
  private band = new Float32Array(128)
  /** Lowest gain since takeGr(). */
  private minGain = 1
  /** RMS detector (mean square) and AUTO's slow follower, dB. */
  private ms = 0
  private slow = 0

  constructor(fs: number) {
    this.fs = fs
    this.fall = Math.exp(-K / (fs * DETECT_FALL))
  }

  get active(): boolean {
    return this.s !== null
  }

  set(s: DynSettings | null): void {
    const was = this.s
    this.s = s
    if (!s) {
      this.reset()
      return
    }
    if (was && (was.filter === null) !== (s.filter === null)) this.kz1 = this.kz2 = this.bz1 = this.bz2 = 0
    this.aC = coef(this.fs, s.attack)
    this.rC = coef(this.fs, s.release)
    this.dC = coef(this.fs, s.decay)
  }

  reset(): void {
    this.env = 0
    this.ms = 0
    this.slow = 0
    this.gDb = 0
    this.gLin = 1
    this.holdLeft = 0
    this.out = 1
    this.kz1 = this.kz2 = this.bz1 = this.bz2 = 0
  }

  /** Lowest gain (linear, 1 = none) since the last call. */
  takeGr(): number {
    const g = this.minGain
    this.minGain = 1
    return g
  }

  /** Processes `x` into `out` with key signal `key` (null: silence). Returns nothing; GR via takeGr. */
  process(x: Float32Array, key: Float32Array | null, out: Float32Array, frames: number): void {
    const s = this.s
    if (!s) {
      if (out !== x) out.set(x.subarray(0, frames))
      return
    }
    if (this.key.length < frames) {
      this.key = new Float32Array(frames)
      this.band = new Float32Array(frames)
    }
    const deEss = s.type === 'DE-ESSER'
    // key signal: filtered (KEY IN FILTER, DE-ESSER band) or as it is
    let k: Float32Array | null = key
    if (deEss) {
      this.runFilter(s.filter!, x, this.band, frames, true)
      k = this.band
    } else if (key && s.filter) {
      this.runFilter(s.filter, key, this.key, frames, false)
      k = this.key
    }
    const outTarget = Math.pow(10, s.outGain / 20)
    const o0 = this.out
    const o1 = Math.abs(outTarget - o0) < 1e-6 ? outTarget : o0 + (outTarget - o0) * 0.5
    this.out = o1
    const gating = s.type === 'GATE' || s.type === 'DUCKING'
    for (let i0 = 0; i0 < frames; i0 += K) {
      const n = Math.min(K, frames - i0)
      let pk = 0
      if (k)
        for (let i = i0; i < i0 + n; i++) {
          const a = k[i] < 0 ? -k[i] : k[i]
          if (a > pk) pk = a
        }
      if (s.rms) {
        let sum = 0
        if (k) for (let i = i0; i < i0 + n; i++) sum += k[i] * k[i]
        this.ms = sum / n + (this.ms - sum / n) * coef(this.fs, RMS_TIME)
        this.env = Math.sqrt(this.ms)
      } else this.env = pk > this.env * this.fall ? pk : this.env * this.fall
      const level = this.env > 1e-9 ? 20 * Math.log10(this.env) : -180
      let target = dynCurve(s, level) - level - s.outGain
      if (!(target > FLOOR_DB)) target = FLOOR_DB
      if (target > 0 && !gating && s.type !== 'EXPANDER' && !s.type.startsWith('COMPANDER')) target = 0
      let g = this.gDb
      if (gating) {
        // the gate is "open" (0 dB) or "closed" (RANGE); DUCKING the other way round
        const active = level >= s.threshold
        const toRange = s.type === 'GATE' ? !active : active
        if (!toRange) {
          if (s.type === 'GATE') {
            this.holdLeft = s.hold * this.fs
            g = target + (g - target) * this.aC
          } else if (this.holdLeft > 0) this.holdLeft -= n
          else g = target + (g - target) * this.dC
        } else if (s.type === 'DUCKING') {
          this.holdLeft = s.hold * this.fs
          g = target + (g - target) * this.aC
        } else if (this.holdLeft > 0) this.holdLeft -= n
        else g = target + (g - target) * this.dC
      } else if (s.auto) {
        const f = target < g ? AUTO.attack : AUTO.fast
        g = target + (g - target) * coef(this.fs, f)
        // the slow follower holds the gain down after a long passage
        this.slow = target + (this.slow - target) * coef(this.fs, target < this.slow ? AUTO.slowAttack : AUTO.slow)
        if (this.slow < g) g = this.slow
      } else {
        const down = target < g
        // a compressor's gain falls on attack; an expander opens (rises) on attack
        const attack = s.type === 'EXPANDER' && s.holds ? !down : down
        if (attack || Math.abs(target - g) < 0.05) this.holdLeft = s.holds ? s.hold * this.fs : 0
        if (!attack && s.holds && this.holdLeft > 0) this.holdLeft -= n
        else if (s.linear) {
          const step = (LIN_DB * n) / (this.fs * Math.max(attack ? s.attack : s.release, 1e-4))
          g = down ? Math.max(target, g - step) : Math.min(target, g + step)
        } else g = target + (g - target) * (attack ? this.aC : this.rC)
      }
      if (g < FLOOR_DB) g = FLOOR_DB
      this.gDb = g
      const g0 = this.gLin
      const g1 = g <= FLOOR_DB + 1 ? 0 : Math.pow(10, g / 20)
      this.gLin = g1
      if (g1 < this.minGain) this.minGain = g1
      const gs = (g1 - g0) / n
      const os = (o1 - o0) / frames
      for (let i = 0; i < n; i++) {
        const j = i0 + i
        out[j] = x[j] * (g0 + gs * i) * (o0 + os * j)
      }
    }
  }

  private runFilter(q: Biquad, x: Float32Array, y: Float32Array, frames: number, band: boolean): void {
    const [b0, b1, b2, a1, a2] = q
    let z1 = band ? this.bz1 : this.kz1
    let z2 = band ? this.bz2 : this.kz2
    for (let i = 0; i < frames; i++) {
      const v = x[i]
      const o = b0 * v + z1
      z1 = b1 * v - a1 * o + z2
      z2 = b2 * v - a2 * o
      y[i] = o
    }
    if (!Number.isFinite(z1) || !Number.isFinite(z2)) z1 = z2 = 0
    if (Math.abs(z1) < 1e-15) z1 = 0
    if (Math.abs(z2) < 1e-15) z2 = 0
    if (band) {
      this.bz1 = z1
      this.bz2 = z2
    } else {
      this.kz1 = z1
      this.kz2 = z2
    }
  }
}
