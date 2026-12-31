// Processors for the X32 effect types that neither the CL5's racks nor insertFx.ts has (UM 4 "FX
// Descriptions"): multi-tap delays, the Fair and Combinator compressors, enhancer, exciter, stereo
// tools, maximizer and sub octaver. The Behringer algorithms are not published: every knob does what
// the manual says of it; how much is ours (TODO(verify) by ear on a console).
//
// Pure code without side effects: the mixer worklet runs it.

import { Biquad, Compressor, CutFilters, dbGain, FracDelay, TAU } from '@audiovibe/cl5/dsp/fxBlocks'
import type { InsertFx } from './insertFx'

export type MoreSettings =
  | {
    type: 'taps'
    /** Feedback time of each side, ms, and its amount, -0.95 to 0.95. */
    ms: [number, number]
    feed: number
    /** The right side's, where it has one of its own. */
    feedR?: number
    /** The feedback crosses sides; both sides hear the mono sum. */
    cross: boolean
    mono: boolean
    lo: number
    hi: number
    /** High cut inside the feedback, Hz (0: none). */
    feedHi: number
    /** Low cut inside it. */
    feedLo?: number
    /** Modulation: ms each way, Hz. */
    depth: number
    rate: number
    /** What is heard: a tap of each side's line with its gains. */
    taps: { ms: number; l: number; r: number }[]
  }
  | { type: 'fair'; input: number; threshold: number; time: number; bias: number; gain: number; balance: number }
  | { type: 'multiband'; solo: number; attack: number; release: number; sbc: boolean; speed: number; xover: number; steep: boolean; ratio: number; threshold: number; gain: number; bands: { threshold: number; gain: number }[] }
  | { type: 'enhance'; out: number; spread: number; bass: number; bassHz: number; mid: number; midQ: number; hi: number; hiHz: number; solo: boolean }
  | { type: 'excite'; tune: number; peak: number; fill: number; timbre: number; harmonics: number; mix: number; solo: boolean }
  | { type: 'image'; balance: number; monoPan: number; stereoPan: number; shelf: number; shelfHz: number; shelfQ: number; out: number }
  | { type: 'edison'; msIn: boolean; msOut: boolean; spread: number; lowSpread: number; balance: number; center: number; out: number }
  | { type: 'maximize'; low: number; process: number; out: number }
  | { type: 'octave'; hz: number; dry: number; oct1: number; oct2: number }
  /** Input gain and tape-like rounding, then each side to both outputs. */
  | { type: 'matrix'; drive: number; ll: number; lr: number; rl: number; rr: number }

type Of<T extends MoreSettings['type']> = Extract<MoreSettings, { type: T }>

/** Seconds a line can hold: the shortest that fits is made, so that a reverb's taps do not cost nine seconds. */
const LINES = [0.6, 3.1, 9.1]

/** What a line keeps: at most +80 dB, and nothing for a broken number, so that a runaway loop through the mixer cannot leave the line stuck. */
const held = (x: number) => (x > 1e4 ? 1e4 : x < -1e4 ? -1e4 : x === x ? x : 0)

class Taps implements InsertFx {
  private readonly fs: number
  private l: FracDelay
  private r: FracDelay
  private cutL: CutFilters
  private cutR: CutFilters
  private loopL: Biquad
  private loopR: Biquad
  private thinL: Biquad
  private thinR: Biquad
  private s: Of<'taps'> | null = null
  /** Times in samples now (they glide to where the knobs are): L, R, then the taps. */
  private now = new Float64Array(8)
  private phase = 0
  constructor(fs: number) {
    this.fs = fs
    this.l = new FracDelay(LINES[0] * fs)
    this.r = new FracDelay(LINES[0] * fs)
    this.cutL = new CutFilters(fs)
    this.cutR = new CutFilters(fs)
    this.loopL = new Biquad(fs)
    this.loopR = new Biquad(fs)
    this.thinL = new Biquad(fs)
    this.thinR = new Biquad(fs)
  }
  private target(k: number): number {
    const s = this.s!
    return Math.max(1, ((k < 2 ? s.ms[k] : (s.taps[k - 2]?.ms ?? 0)) / 1000) * this.fs)
  }
  configure(s: Of<'taps'>) {
    const first = !this.s
    this.s = s
    const need = (Math.max(...s.ms, ...s.taps.map((x) => x.ms)) + 2 * s.depth) / 1000
    const size = (LINES.find((x) => x > need) ?? LINES[2]) * this.fs
    if (size > this.l.buf.length) {
      this.l = new FracDelay(size)
      this.r = new FracDelay(size)
    }
    if (first) for (let k = 0; k < 8; k++) this.now[k] = this.target(k)
    for (const c of [this.cutL, this.cutR]) c.set(s.lo, s.hi >= 19999 ? 0 : s.hi)
    for (const c of [this.loopL, this.loopR]) {
      if (s.feedHi > 0 && s.feedHi < 19999) c.set('lpf', s.feedHi)
      else c.on = false
    }
    for (const c of [this.thinL, this.thinR]) {
      if (s.feedLo) c.set('hpf', s.feedLo)
      else c.on = false
    }
  }
  process(l: Float32Array, r: Float32Array, outL: Float32Array, outR: Float32Array, frames: number) {
    const s = this.s
    if (!s) return
    const feedR = s.feedR ?? s.feed
    const depth = (s.depth / 1000) * this.fs
    const inc = s.rate / this.fs
    const now = this.now
    const n = Math.min(6, s.taps.length)
    for (let i = 0; i < frames; i++) {
      for (let k = 0; k < n + 2; k++) now[k] += (this.target(k) - now[k]) * 0.0008
      let mod = 0
      if (depth > 0) {
        mod = depth * (1 + Math.sin(TAU * this.phase))
        this.phase = (this.phase + inc) % 1
      }
      const yl = this.thinL.run(this.loopL.run(this.l.read(now[0] - 1)))
      const yr = this.thinR.run(this.loopR.run(this.r.read(now[1] - 1)))
      const m = (l[i] + r[i]) * 0.5
      this.l.write(held(this.cutL.run(s.mono ? m : l[i]) + s.feed * (s.cross ? yr : yl)))
      this.r.write(held(this.cutR.run(s.mono ? m : r[i]) + feedR * (s.cross ? yl : yr)))
      let a = 0
      let b = 0
      for (let k = 0; k < n; k++) {
        const t = s.taps[k]
        if (t.l) a += t.l * this.l.read(now[k + 2] + mod)
        if (t.r) b += t.r * this.r.read(now[k + 2] + mod)
      }
      outL[i] = a
      outR[i] = b
    }
  }
}

/** The 670's TIME positions: attack and release, seconds (5 and 6 are its program-dependent ones, here their fast part). */
const FAIR_TIMES = [[0.0002, 0.3], [0.0002, 0.8], [0.0004, 2], [0.0008, 5], [0.0004, 2], [0.0002, 0.3]]

/** One gain for both sides. THRESHOLD 0-10 lowers it, BIAS goes from a soft ratio to limiting. */
class Fair implements InsertFx {
  private comp: Compressor
  private input = 1
  private out = 1
  private key = 1
  constructor(fs: number) {
    this.comp = new Compressor(fs)
  }
  configure(s: Of<'fair'>) {
    const [att, rel] = FAIR_TIMES[Math.round(s.time) - 1] ?? FAIR_TIMES[0]
    this.comp.setTimes(att, rel)
    this.comp.thr = -4 * s.threshold
    this.comp.ratio = 2 * Math.pow(10, s.bias / 100)
    this.comp.knee = 18 - s.bias * 0.12
    this.input = dbGain(s.input)
    this.out = dbGain(s.gain)
    this.key = dbGain(s.balance * 0.06)
  }
  process(l: Float32Array, r: Float32Array, outL: Float32Array, outR: Float32Array, frames: number) {
    for (let i = 0; i < frames; i++) {
      const a = l[i] * this.input
      const b = r[i] * this.input
      const g = this.comp.gain(Math.max(Math.abs(a), Math.abs(b)) * this.key) * this.out
      outL[i] = a * g
      outR[i] = b * g
    }
  }
}

const BANDS = 5
const XOVERS = [90, 400, 1800, 7000]

/**
 * The Combinator: five bands that add up to the input exactly (each is the difference of two low-passes),
 * a compressor on each and, with SBC, a slow gain that evens the bands' levels out.
 */
class Multiband implements InsertFx {
  private readonly fs: number
  private lp: Biquad[][]
  private comps: Compressor[]
  private s: Of<'multiband'> | null = null
  private stages = 1
  private gains = new Float64Array(BANDS).fill(1)
  private level = new Float64Array(BANDS)
  private sbc = new Float64Array(BANDS)
  private bl = new Float64Array(BANDS)
  private br = new Float64Array(BANDS)
  constructor(fs: number) {
    this.fs = fs
    // per side and crossover up to four stages: 12 or 48 dB/oct
    this.lp = Array.from({ length: 8 }, () => Array.from({ length: 4 }, () => new Biquad(fs)))
    this.comps = Array.from({ length: BANDS }, () => new Compressor(fs))
  }
  configure(s: Of<'multiband'>) {
    this.s = s
    this.stages = s.steep ? 4 : 1
    XOVERS.forEach((hz, k) => {
      const f = hz * Math.pow(2, s.xover / 50)
      // Butterworth: 2nd order, or 8th order in four stages
      const qs = s.steep ? [0.5098, 0.6013, 0.9, 2.5629] : [Math.SQRT1_2]
      qs.forEach((q, n) => {
        this.lp[k][n].set('lpf', f, q)
        this.lp[k + 4][n].set('lpf', f, q)
      })
    })
    this.comps.forEach((c, b) => {
      c.thr = Math.min(0, s.threshold + s.bands[b].threshold)
      c.ratio = s.ratio
      c.knee = 6
      c.setTimes(Math.max(0.0001, s.attack / 1000), s.release / 1000)
      this.gains[b] = dbGain(s.gain + s.bands[b].gain)
    })
  }
  private split(x: number, side: number, out: Float64Array) {
    let below = 0
    for (let k = 0; k < 4; k++) {
      let v = x
      for (let n = 0; n < this.stages; n++) v = this.lp[side * 4 + k][n].run(v)
      out[k] = v - below
      below = v
    }
    out[4] = x - below
  }
  process(l: Float32Array, r: Float32Array, outL: Float32Array, outR: Float32Array, frames: number) {
    const s = this.s
    if (!s) return
    if (s.sbc) this.balance(frames, s.speed)
    const c = 1 - Math.exp(-1 / (this.fs * 0.3))
    for (let i = 0; i < frames; i++) {
      this.split(l[i], 0, this.bl)
      this.split(r[i], 1, this.br)
      let a = 0
      let b = 0
      for (let k = 0; k < BANDS; k++) {
        const top = Math.max(Math.abs(this.bl[k]), Math.abs(this.br[k]))
        this.level[k] += (top * top - this.level[k]) * c
        let g = this.comps[k].gain(top) * this.gains[k]
        if (s.sbc) g *= dbGain(this.sbc[k])
        if (s.solo && s.solo - 1 !== k) continue
        a += this.bl[k] * g
        b += this.br[k] * g
      }
      outL[i] = a
      outR[i] = b
    }
  }
  /** Spectral Balance Control: each band drifts up to 6 dB towards the bands' mean level. */
  private balance(frames: number, speed: number) {
    const c = 1 - Math.exp((-frames / this.fs) * (0.1 + speed * 0.3))
    let sum = 0
    let n = 0
    for (let k = 0; k < BANDS; k++) if (this.level[k] > 1e-7) {
      sum += 10 * Math.log10(this.level[k])
      n++
    }
    for (let k = 0; k < BANDS; k++) {
      const off = this.level[k] > 1e-7 ? (sum / n - 10 * Math.log10(this.level[k])) * 0.5 : 0
      this.sbc[k] += (Math.max(-6, Math.min(6, off)) - this.sbc[k]) * c
    }
  }
}

/** Adds filtered copies of the lows, mids and highs to the sound; SOLO leaves the copies alone. */
class Enhancer implements InsertFx {
  private f: Biquad[]
  private s: Of<'enhance'> | null = null
  constructor(fs: number) {
    this.f = Array.from({ length: 6 }, () => new Biquad(fs))
  }
  configure(s: Of<'enhance'>) {
    this.s = s
    for (const o of [0, 3]) {
      this.f[o].set('lpf', s.bassHz)
      this.f[o + 1].set('bpf', 1500, s.midQ)
      this.f[o + 2].set('hpf', s.hiHz)
    }
  }
  process(l: Float32Array, r: Float32Array, outL: Float32Array, outR: Float32Array, frames: number) {
    const s = this.s
    if (!s) return
    const [b, m, h] = [s.bass, s.mid, s.hi].map((v) => (v / 100) * 1.5)
    const out = dbGain(s.out)
    const wide = s.spread / 100
    const wet = (x: number, o: number) => b * this.f[o].run(x) + m * this.f[o + 1].run(x) + h * this.f[o + 2].run(x)
    for (let i = 0; i < frames; i++) {
      const side = (l[i] - r[i]) * 0.5 * wide
      const a = wet(l[i], 0) + side
      const c = wet(r[i], 3) - side
      outL[i] = (s.solo ? a : l[i] + a) * out
      outR[i] = (s.solo ? c : r[i] + c) * out
    }
  }
}

/** Harmonics made from what lies above TUNE, added to the sound. */
class Exciter implements InsertFx {
  private f: { hp: Biquad; bp: Biquad; after: Biquad }[]
  private s: Of<'excite'> | null = null
  constructor(fs: number) {
    this.f = [0, 1].map(() => ({ hp: new Biquad(fs), bp: new Biquad(fs), after: new Biquad(fs) }))
  }
  configure(s: Of<'excite'>) {
    this.s = s
    for (const f of this.f) {
      f.hp.set('hpf', s.tune, 0.7 + (s.peak / 100) * 3)
      f.bp.set('bpf', s.tune / 1.5, 1)
      f.after.set('hpf', s.tune)
    }
  }
  private side(x: number, f: { hp: Biquad; bp: Biquad; after: Biquad }, s: Of<'excite'>): number {
    const key = f.hp.run(x) + (s.fill / 100) * f.bp.run(x)
    const v = key * (1 + s.harmonics / 12)
    const even = 0.5 + s.timbre / 100
    return key * 0.4 + (s.harmonics / 100) * f.after.run(even * Math.tanh(v * v) + (1 - even) * Math.tanh(v))
  }
  process(l: Float32Array, r: Float32Array, outL: Float32Array, outR: Float32Array, frames: number) {
    const s = this.s
    if (!s) return
    const mix = s.mix / 100
    for (let i = 0; i < frames; i++) {
      const a = this.side(l[i], this.f[0], s) * mix
      const b = this.side(r[i], this.f[1], s) * mix
      outL[i] = s.solo ? a : l[i] + a
      outR[i] = s.solo ? b : r[i] + b
    }
  }
}

/** A balance or pan knob's gains (-1…1): full both in the middle. */
const lean = (p: number): [number, number] => [Math.min(1, 1 - p), Math.min(1, 1 + p)]

class Imager implements InsertFx {
  private readonly fs: number
  private shelf: Biquad
  private g = [1, 1, 1, 1]
  constructor(fs: number) {
    this.fs = fs
    this.shelf = new Biquad(fs)
  }
  configure(s: Of<'image'>) {
    const [m, side] = lean(s.balance / 100)
    const [ml, mr] = lean(s.monoPan / 100)
    const [sl, sr] = lean(s.stereoPan / 100)
    const out = dbGain(s.out)
    this.g = [m * ml * out, m * mr * out, side * sl * out, side * sr * out]
    if (s.shelf <= 0) {
      this.shelf.on = false
      return
    }
    // a low shelf with Q on the difference of the sides (RBJ)
    const w = (TAU * s.shelfHz) / this.fs
    const A = Math.pow(10, s.shelf / 40)
    const c = Math.cos(w)
    const k = 2 * Math.sqrt(A) * (Math.sin(w) / (2 * s.shelfQ))
    const a0 = A + 1 + (A - 1) * c + k
    const f = this.shelf
    f.b0 = (A * (A + 1 - (A - 1) * c + k)) / a0
    f.b1 = (2 * A * (A - 1 - (A + 1) * c)) / a0
    f.b2 = (A * (A + 1 - (A - 1) * c - k)) / a0
    f.a1 = (-2 * (A - 1 + (A + 1) * c)) / a0
    f.a2 = (A + 1 + (A - 1) * c - k) / a0
    f.on = true
  }
  process(l: Float32Array, r: Float32Array, outL: Float32Array, outR: Float32Array, frames: number) {
    const [ml, mr, sl, sr] = this.g
    for (let i = 0; i < frames; i++) {
      const m = (l[i] + r[i]) * 0.5
      const s = this.shelf.run((l[i] - r[i]) * 0.5)
      outL[i] = m * ml + s * sl
      outR[i] = m * mr - s * sr
    }
  }
}

class Edison implements InsertFx {
  private low: Biquad
  private s: Of<'edison'> | null = null
  constructor(fs: number) {
    this.low = new Biquad(fs)
    this.low.set('lpf', 500)
  }
  configure(s: Of<'edison'>) {
    this.s = s
  }
  process(l: Float32Array, r: Float32Array, outL: Float32Array, outR: Float32Array, frames: number) {
    const s = this.s
    if (!s) return
    const out = dbGain(s.out)
    const [gm, gs] = lean(s.balance / 50)
    const [cl, cr] = lean(s.center / 50)
    const wide = 1 + s.spread / 50
    const low = s.lowSpread / 50
    for (let i = 0; i < frames; i++) {
      const m = (s.msIn ? l[i] : (l[i] + r[i]) * 0.5) * gm
      const d = s.msIn ? r[i] : (l[i] - r[i]) * 0.5
      const side = (d * wide + this.low.run(d) * low) * gs
      const a = (m * cl + side) * out
      const b = (m * cr - side) * out
      outL[i] = s.msOut ? (a + b) * 0.5 : a
      outR[i] = s.msOut ? (a - b) * 0.5 : b
    }
  }
}

/** Lows and highs lifted, and the lows' phase turned late as the 482i does. */
class Maximizer implements InsertFx {
  private f: Biquad[][]
  private out = 1
  constructor(fs: number) {
    this.f = [0, 1].map(() => [0, 1, 2].map(() => new Biquad(fs)))
  }
  configure(s: Of<'maximize'>) {
    this.out = dbGain(s.out)
    for (const [phase, low, high] of this.f) {
      phase.set('allpass', 300, 0.5)
      if (s.low > 0) low.set('lshelf', 120, Math.SQRT1_2, s.low * 1.2)
      else low.on = false
      if (s.process > 0) high.set('hshelf', 3000, Math.SQRT1_2, s.process * 1.2)
      else high.on = false
    }
  }
  process(l: Float32Array, r: Float32Array, outL: Float32Array, outR: Float32Array, frames: number) {
    const [a, b] = this.f
    for (let i = 0; i < frames; i++) {
      outL[i] = a[2].run(a[1].run(a[0].run(l[i]))) * this.out
      outR[i] = b[2].run(b[1].run(b[0].run(r[i]))) * this.out
    }
  }
}

/** The sound's sign counted down by two and by four: one and two octaves below, on the sound's own level. */
class Octaver implements InsertFx {
  private readonly fs: number
  private track: Biquad
  private lp1: Biquad
  private lp2: Biquad
  private s: Of<'octave'> | null = null
  private high = false
  private count = 0
  private env = 0
  constructor(fs: number) {
    this.fs = fs
    this.track = new Biquad(fs)
    this.lp1 = new Biquad(fs)
    this.lp2 = new Biquad(fs)
  }
  configure(s: Of<'octave'>) {
    this.s = s
    this.track.set('lpf', s.hz)
    this.lp1.set('lpf', s.hz * 0.7)
    this.lp2.set('lpf', s.hz * 0.35)
  }
  process(l: Float32Array, r: Float32Array, outL: Float32Array, outR: Float32Array, frames: number) {
    const s = this.s
    if (!s) return
    const rel = Math.exp(-1 / (this.fs * 0.05))
    for (let i = 0; i < frames; i++) {
      const x = (l[i] + r[i]) * 0.5
      const t = this.track.run(x)
      this.env = Math.max(Math.abs(t), this.env * rel)
      // a cycle starts where the sound rises past a tenth of its level
      if (!this.high && t > this.env * 0.1 && this.env > 1e-4) {
        this.high = true
        this.count = (this.count + 1) & 3
      } else if (this.high && t < -this.env * 0.1) this.high = false
      const one = this.lp1.run(this.count & 1 ? this.env : -this.env)
      const two = this.lp2.run(this.count & 2 ? this.env : -this.env)
      const sub = (one * s.oct1 + two * s.oct2) / 100
      outL[i] = (l[i] * s.dry) / 100 + sub
      outR[i] = (r[i] * s.dry) / 100 + sub
    }
  }
}

class Matrix implements InsertFx {
  private s: Of<'matrix'> | null = null
  configure(s: Of<'matrix'>) {
    this.s = s
  }
  process(l: Float32Array, r: Float32Array, outL: Float32Array, outR: Float32Array, frames: number) {
    const s = this.s
    if (!s) return
    const round = (x: number) => (s.drive > 0 ? Math.tanh(x * s.drive) / s.drive : x)
    for (let i = 0; i < frames; i++) {
      const a = round(l[i])
      const b = round(r[i])
      outL[i] = a * s.ll + b * s.rl
      outR[i] = a * s.lr + b * s.rr
    }
  }
}

const MAKE = {
  taps: Taps, fair: Fair, multiband: Multiband, enhance: Enhancer, excite: Exciter, image: Imager, edison: Edison, maximize: Maximizer, octave: Octaver, matrix: Matrix,
} as const

export const isMore = (type: string): type is MoreSettings['type'] => type in MAKE
export const makeMore = (type: MoreSettings['type'], fs: number): InsertFx => new MAKE[type](fs) as InsertFx
