// The 4-band EQ, its attenuator and the input channels' HPF as digital filters (RM p57-60, p299).
// Signal order (OM p63 Block Diagram): HPF → PRE EQ point → ATT → 4-band EQ → EQ OUT. The mixer
// (mixWorklet.ts) runs one chain per input channel and per output channel; the EQ graphs on the
// screen draw the same filters (eqResponseDb), so what is drawn is what is heard.
//
// Each stage is a second-order (biquad) filter, Robert Bristow-Johnson's "Audio EQ Cookbook"
// designs. The manuals give the ranges and the filter types but not the shapes:
//   PEAKING        cookbook peaking EQ with the band's Q, ±18 dB, 20 Hz-20 kHz, Q 0.10-10.0 (RM p299)
//   L/H SHELVING   cookbook shelf, slope S = 1, FREQUENCY at half the gain. TODO(verify) the slope
//   LPF, band HPF  2nd-order Butterworth, -12 dB/oct. TODO(verify) the slope (RM p58-59 give none)
//   input HPF      -12 dB/oct: 2nd-order Butterworth; -6 dB/oct: 1st order (RM p59), 20-600 Hz
//   ATT            -96 to 0 dB before the bands (RM p57: "immediately before the EQ")
//   TYPE I         the bands as set: neighbouring bands add up where they overlap
//   TYPE II        "an algorithm that reduces interference between bands" (RM p59): the peaking
//                  bands' gains are corrected so the whole curve reaches each one's set gain at its
//                  frequency. TODO(verify) Yamaha's algorithm is not published.
// EQ ON/OFF switches ATT and the bands; the HPF has its own ON (RM p59). TODO(verify) ATT with EQ OFF.
//
// Runs in the AudioWorkletGlobalScope too: no imports with side effects.

/** Normalized biquad coefficients: y = b0 x + b1 x1 + b2 x2 − a1 y1 − a2 y2. */
export type Biquad = [b0: number, b1: number, b2: number, a1: number, a2: number]

export const IDENTITY: Biquad = [1, 0, 0, 0, 0]

export type EqBandType = 'peak' | 'hshelf' | 'lshelf' | 'lpf' | 'hpf'

export interface EqBandParams {
  type: EqBandType
  q: number
  freq: number
  gain: number
  filterOff?: boolean
}

/** What the DSP needs of a channel's HPF and EQ (model/console.ts ChannelState hpf and eq). */
export interface EqParams {
  /** Input channels only; null for output channels. */
  hpf: { on: boolean; freq: number; slope: -12 | -6 } | null
  eq: { on: boolean; type: 'I' | 'II'; att: number; bands: EqBandParams[] }
}

/** The filters of one channel: the HPF stage (before PRE EQ), then the ATT gain and the bands. */
export interface EqDesign {
  hpf: Biquad[]
  gain: number
  bands: Biquad[]
}

const GAIN_LIMIT = 18 // RM p299
/** TYPE II never asks a band for more than this. */
const TYPE2_LIMIT = 24
const TYPE2_PASSES = 12

const clampF = (f: number, fs: number) => Math.min(Math.max(f, 10), fs * 0.49)

function normalize(b0: number, b1: number, b2: number, a0: number, a1: number, a2: number): Biquad {
  return [b0 / a0, b1 / a0, b2 / a0, a1 / a0, a2 / a0]
}

/** Cookbook peaking EQ. */
export function peaking(fs: number, f: number, q: number, db: number): Biquad {
  if (db === 0) return IDENTITY
  const A = Math.pow(10, db / 40)
  const w = (2 * Math.PI * clampF(f, fs)) / fs
  const alpha = Math.sin(w) / (2 * q)
  const cw = Math.cos(w)
  return normalize(1 + alpha * A, -2 * cw, 1 - alpha * A, 1 + alpha / A, -2 * cw, 1 - alpha / A)
}

/** Cookbook shelf, slope S = 1. */
export function shelf(fs: number, f: number, db: number, high: boolean): Biquad {
  if (db === 0) return IDENTITY
  const A = Math.pow(10, db / 40)
  const w = (2 * Math.PI * clampF(f, fs)) / fs
  const cw = Math.cos(w)
  const alpha = (Math.sin(w) / 2) * Math.SQRT2 // S = 1
  const k = 2 * Math.sqrt(A) * alpha
  if (high)
    return normalize(A * (A + 1 + (A - 1) * cw + k), -2 * A * (A - 1 + (A + 1) * cw), A * (A + 1 + (A - 1) * cw - k), A + 1 - (A - 1) * cw + k, 2 * (A - 1 - (A + 1) * cw), A + 1 - (A - 1) * cw - k)
  return normalize(A * (A + 1 - (A - 1) * cw + k), 2 * A * (A - 1 - (A + 1) * cw), A * (A + 1 - (A - 1) * cw - k), A + 1 + (A - 1) * cw + k, -2 * (A - 1 + (A + 1) * cw), A + 1 + (A - 1) * cw - k)
}

/** 2nd-order Butterworth low-pass or high-pass (-12 dB/oct). */
export function pass2(fs: number, f: number, high: boolean): Biquad {
  const w = (2 * Math.PI * clampF(f, fs)) / fs
  const cw = Math.cos(w)
  const alpha = Math.sin(w) * Math.SQRT1_2 // Q = 1/√2
  const a0 = 1 + alpha
  return high ? normalize((1 + cw) / 2, -(1 + cw), (1 + cw) / 2, a0, -2 * cw, 1 - alpha) : normalize((1 - cw) / 2, 1 - cw, (1 - cw) / 2, a0, -2 * cw, 1 - alpha)
}

/** 1st-order high-pass (-6 dB/oct), bilinear transform, as a biquad. */
export function hpf1(fs: number, f: number): Biquad {
  const k = Math.tan((Math.PI * clampF(f, fs)) / fs)
  return [1 / (1 + k), -1 / (1 + k), 0, (k - 1) / (k + 1), 0]
}

/** The biquad of one band at a gain (the gain is ignored by LPF/HPF). */
function bandFilter(fs: number, b: EqBandParams, gain: number): Biquad {
  switch (b.type) {
    case 'peak':
      return peaking(fs, b.freq, b.q, gain)
    case 'lshelf':
      return shelf(fs, b.freq, gain, false)
    case 'hshelf':
      return shelf(fs, b.freq, gain, true)
    case 'lpf':
      return b.filterOff ? IDENTITY : pass2(fs, b.freq, false)
    case 'hpf':
      return b.filterOff ? IDENTITY : pass2(fs, b.freq, true)
  }
}

/** Magnitude of a biquad at frequency f, linear. */
export function biquadMag(q: Biquad, f: number, fs: number): number {
  const w = (2 * Math.PI * f) / fs
  const c1 = Math.cos(w)
  const s1 = Math.sin(w)
  const c2 = Math.cos(2 * w)
  const s2 = Math.sin(2 * w)
  const nr = q[0] + q[1] * c1 + q[2] * c2
  const ni = -(q[1] * s1 + q[2] * s2)
  const dr = 1 + q[3] * c1 + q[4] * c2
  const di = -(q[3] * s1 + q[4] * s2)
  return Math.sqrt((nr * nr + ni * ni) / (dr * dr + di * di))
}

const toDb = (m: number) => 20 * Math.log10(Math.max(m, 1e-12))

/** TYPE II: the gains the peaking bands need so the whole curve hits each set gain at its frequency. */
function type2Gains(fs: number, bands: EqBandParams[]): number[] {
  const gains = bands.map((b) => b.gain)
  const fix = bands.map((b) => b.type === 'peak' && b.gain !== 0)
  if (fix.filter(Boolean).length < 2) return gains
  for (let pass = 0; pass < TYPE2_PASSES; pass++) {
    const filters = bands.map((b, i) => bandFilter(fs, b, gains[i]))
    let worst = 0
    bands.forEach((b, i) => {
      if (!fix[i]) return
      const total = filters.reduce((db, q) => db + toDb(biquadMag(q, b.freq, fs)), 0)
      const err = b.gain - total
      worst = Math.max(worst, Math.abs(err))
      gains[i] = Math.min(TYPE2_LIMIT, Math.max(-TYPE2_LIMIT, gains[i] + err))
    })
    if (worst < 0.01) break
  }
  return gains
}

/** The filters of a channel's HPF and EQ at sample rate fs. */
export function designEq(fs: number, p: EqParams): EqDesign {
  const hpf: Biquad[] = []
  if (p.hpf?.on) hpf.push(p.hpf.slope === -6 ? hpf1(fs, p.hpf.freq) : pass2(fs, p.hpf.freq, true))
  if (!p.eq.on) return { hpf, gain: 1, bands: [] }
  const bands = p.eq.bands.map((b) => ({ ...b, gain: Math.max(-GAIN_LIMIT, Math.min(GAIN_LIMIT, b.gain)) }))
  const gains = p.eq.type === 'II' ? type2Gains(fs, bands) : bands.map((b) => b.gain)
  const att = Math.max(-96, Math.min(0, p.eq.att))
  return {
    hpf,
    gain: Math.pow(10, att / 20),
    // each band keeps its slot, so a change glides from that band's own filter
    bands: bands.map((b, i) => bandFilter(fs, b, gains[i])),
  }
}

export function isIdentity(q: Biquad): boolean {
  return q[0] === 1 && q[1] === 0 && q[2] === 0 && q[3] === 0 && q[4] === 0
}

/** Response of the whole HPF + EQ in dB at frequency f (the EQ graphs, RM p58). */
export function eqResponseDb(p: EqParams, f: number, fs = 44100, d: EqDesign = designEq(fs, p)): number {
  let m = d.gain
  for (const q of [...d.hpf, ...d.bands]) m *= biquadMag(q, f, fs)
  return toDb(m)
}

// ---------------------------------------------------------------------------
// Running the filters
// ---------------------------------------------------------------------------

/** Most biquads a channel stage holds: the HPF stage 1, the band stage 4 (racks make bigger ones). */
const MAX_BIQUADS = 4
/** State below this is silence (and keeps denormals away). */
const TINY = 1e-15

/**
 * A cascade of biquads and a gain, transposed direct form II. A new design glides in: the
 * coefficients move half the way per render quantum, linearly inside it. A biquad is stable when
 * (a1, a2) lies in the stability triangle, which is convex, so every step between two stable
 * filters is stable too: no clicks, no blow-ups.
 */
export class FilterStage {
  private cur: Float64Array
  private target: Float64Array
  private z: Float64Array
  /** Most biquads this stage holds. */
  private max: number
  private gain = 1
  private gainTarget = 1
  /** Number of biquads in use (current or target). */
  private n = 0
  private settled = true

  constructor(max = MAX_BIQUADS) {
    this.max = max
    this.cur = new Float64Array(max * 5)
    this.target = new Float64Array(max * 5)
    this.z = new Float64Array(max * 2)
    for (let k = 0; k < max; k++) {
      this.cur[k * 5] = 1
      this.target[k * 5] = 1
    }
  }

  /** Sets the design to glide to; `immediate` jumps (a stage that was silent). */
  set(biquads: Biquad[], gain: number, immediate = false): void {
    for (let k = 0; k < this.max; k++) {
      const q = biquads[k] ?? IDENTITY
      for (let j = 0; j < 5; j++) this.target[k * 5 + j] = Number.isFinite(q[j]) ? q[j] : IDENTITY[j]
    }
    this.gainTarget = Number.isFinite(gain) ? gain : 1
    if (immediate) {
      this.cur.set(this.target)
      this.gain = this.gainTarget
    }
    this.settled = false
    this.used()
  }

  /** Number of trailing identity biquads that can be skipped. */
  private used() {
    let n = 0
    for (let k = 0; k < this.max; k++) {
      for (let j = 0; j < 5; j++) {
        const id = IDENTITY[j]
        if (this.cur[k * 5 + j] !== id || this.target[k * 5 + j] !== id) {
          n = k + 1
          break
        }
      }
    }
    this.n = n
  }

  /** True when the stage does nothing: no biquads and unity gain. */
  get passThrough(): boolean {
    return this.n === 0 && this.gain === 1 && this.gainTarget === 1
  }

  /** True while the filters still ring. */
  get ringing(): boolean {
    for (let i = 0; i < this.n * 2; i++) if (this.z[i] !== 0) return true
    return false
  }

  reset(): void {
    this.z.fill(0)
  }

  /** Filters `x` into `y` (they may be the same array). */
  process(x: Float32Array, y: Float32Array, frames: number): void {
    const { cur, target, z } = this
    // gain glide, linear in the quantum
    const g0 = this.gain
    let g1 = g0 + (this.gainTarget - g0) * 0.5
    if (Math.abs(g1 - this.gainTarget) < 1e-6) g1 = this.gainTarget
    this.gain = g1
    const gs = (g1 - g0) / frames
    if (g0 === 1 && g1 === 1) {
      if (x !== y) y.set(x.subarray(0, frames))
    } else for (let i = 0; i < frames; i++) y[i] = x[i] * (g0 + gs * i)
    let moving = false
    if (!this.settled) {
      for (let i = 0; i < this.n * 5; i++) if (cur[i] !== target[i]) moving = true
      if (!moving) {
        this.settled = true
        this.used()
      }
    }
    for (let k = 0; k < this.n; k++) {
      const o = k * 5
      let b0 = cur[o]
      let b1 = cur[o + 1]
      let b2 = cur[o + 2]
      let a1 = cur[o + 3]
      let a2 = cur[o + 4]
      let z1 = z[k * 2]
      let z2 = z[k * 2 + 1]
      if (!moving && b0 === 1 && b1 === 0 && b2 === 0 && a1 === 0 && a2 === 0 && z1 === 0 && z2 === 0) continue
      if (moving) {
        // half the way this quantum, linearly per sample
        const step = (j: number) => {
          let t = cur[o + j] + (target[o + j] - cur[o + j]) * 0.5
          if (Math.abs(t - target[o + j]) < 1e-9) t = target[o + j]
          const d = (t - cur[o + j]) / frames
          cur[o + j] = t
          return d
        }
        const d0 = step(0)
        const d1 = step(1)
        const d2 = step(2)
        const d3 = step(3)
        const d4 = step(4)
        for (let i = 0; i < frames; i++) {
          const v = y[i]
          const out = b0 * v + z1
          z1 = b1 * v - a1 * out + z2
          z2 = b2 * v - a2 * out
          y[i] = out
          b0 += d0
          b1 += d1
          b2 += d2
          a1 += d3
          a2 += d4
        }
      } else {
        for (let i = 0; i < frames; i++) {
          const v = y[i]
          const out = b0 * v + z1
          z1 = b1 * v - a1 * out + z2
          z2 = b2 * v - a2 * out
          y[i] = out
        }
      }
      // a broken state starts again from silence; tiny state is silence
      if (!Number.isFinite(z1) || !Number.isFinite(z2)) {
        z1 = 0
        z2 = 0
        y.fill(0, 0, frames)
      }
      z[k * 2] = Math.abs(z1) < TINY ? 0 : z1
      z[k * 2 + 1] = Math.abs(z2) < TINY ? 0 : z2
    }
  }
}
