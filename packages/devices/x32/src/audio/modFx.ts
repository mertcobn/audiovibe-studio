// The X32's modulation effects, tube stage and guitar amp (UM 4 "FX Descriptions" p.23-25): each side has its own
// depth and delay, PHASE sets the right LFO against the left, and the level of the sound (ENV) can move the filters
// and the tremolo. The Behringer algorithms are not published: every knob does what the manual says of it; how much
// is ours (TODO(verify) by ear on a console).
//
// Pure code without side effects: the mixer worklet runs it.

import { Biquad, CutFilters, FracDelay, TAU } from '@audiovibe/cl5/dsp/fxBlocks'
import type { InsertFx } from './insertFx'

type Pair = [number, number]
export type ModSettings =
  /** rate Hz; depth 0-1 and ms per side; phase 0-0.5 of a cycle; wave 0 sine … 1 triangle; spread 0-1; cuts Hz (0: none). */
  | { type: 'chorus'; rate: number; depth: Pair; ms: Pair; phase: number; wave: number; spread: number; lo: number; hi: number }
  /** feed ±1, its cuts in the loop. */
  | { type: 'flanger'; rate: number; depth: Pair; ms: Pair; phase: number; feed: number; feedLo: number; feedHi: number; lo: number; hi: number }
  /** base Hz; wave ±1 leans the LFO; env ±1 with its times, ms. */
  | { type: 'phaser'; rate: number; depth: number; reso: number; base: number; stages: number; wave: number; phase: number; env: number; attack: number; hold: number; release: number }
  /** mode 0-3 LP, HP, BP, notch; wave 0-6 as MOOD_WAVES. */
  | { type: 'mood'; rate: number; depth: number; reso: number; base: number; mode: number; wave: number; phase: number; env: number; attack: number; release: number; drive: number; steep: boolean; side: boolean }
  /** wave 0 triangle … 1 square. */
  | { type: 'tremolo'; rate: number; depth: number; phase: number; wave: number; envSpeed: number; envDepth: number; attack: number; hold: number; release: number }
  /** drive, even, odd 0-1; shelves dB, Hz. */
  | { type: 'tube'; drive: number; even: number; odd: number; lo: number; hi: number; low: number; lowHz: number; high: number; highHz: number }
  /** All knobs 0-10. */
  | { type: 'amp'; preamp: number; buzz: number; punch: number; crunch: number; drive: number; low: number; high: number; level: number; cabinet: boolean }

type Of<T extends ModSettings['type']> = Extract<ModSettings, { type: T }>

const wrap = (p: number) => p - Math.floor(p)
/** A triangle in step with the sine: 0 up to 1, down to −1. */
const triangle = (p: number) => {
  const x = wrap(p)
  return x < 0.25 ? 4 * x : x < 0.75 ? 2 - 4 * x : 4 * x - 4
}
const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v)
/** What a loop keeps: nothing broken, nothing endless. */
const held = (x: number) => (x > 8 ? 8 : x < -8 ? -8 : x === x ? x : 0)

/** The sound's envelope 0-1 (−10 dBFS is all of it): ATTACK, HOLD, RELEASE. */
class Follower {
  private v = 0
  private wait = 0
  private up = 1
  private down = 1
  private keep = 0
  private readonly fs: number
  constructor(fs: number) {
    this.fs = fs
  }
  set(attack: number, hold: number, release: number) {
    const c = (ms: number) => 1 - Math.exp(-1 / Math.max(1, (ms / 1000) * this.fs))
    this.up = c(attack)
    this.down = c(release)
    // at least the half wave of a low note, so that the envelope does not follow the wave itself
    this.keep = Math.round((Math.max(8, hold) / 1000) * this.fs)
  }
  run(x: number): number {
    const a = Math.abs(x) * 3
    if (a >= this.v) {
      this.v += (a - this.v) * this.up
      this.wait = this.keep
    } else if (this.wait > 0) this.wait--
    else this.v += (a - this.v) * this.down
    if (!(this.v < 1e3)) this.v = 0
    return Math.min(1, this.v)
  }
}

/** Two detuned voices a side; SPREAD mixes each side into the other, as the manual says. */
class Chorus implements InsertFx {
  private readonly fs: number
  private lines: FracDelay[]
  private cuts: CutFilters[]
  private s: Of<'chorus'> | null = null
  private ph = 0
  constructor(fs: number) {
    this.fs = fs
    this.lines = [0, 1].map(() => new FracDelay(0.08 * fs))
    this.cuts = [0, 1].map(() => new CutFilters(fs))
  }
  configure(s: Of<'chorus'>) {
    this.s = s
    for (const c of this.cuts) c.set(s.lo, s.hi)
  }
  private side(k: 0 | 1, x: number): number {
    const s = this.s!
    const line = this.lines[k]
    line.write(x)
    const base = (s.ms[k] / 1000) * this.fs
    const deep = s.depth[k] * 0.004 * this.fs
    const at = this.ph + (k ? s.phase : 0)
    const w = Math.sin(TAU * at) * (1 - s.wave) + triangle(at) * s.wave
    // the second voice half a cycle on: the same wave upside down
    return (line.read(base + deep * (1 + w)) + line.read(base * 1.3 + deep * (1 - w))) * 0.7
  }
  process(l: Float32Array, r: Float32Array, outL: Float32Array, outR: Float32Array, frames: number) {
    const s = this.s
    if (!s) return
    const c = s.spread * 0.5
    for (let i = 0; i < frames; i++) {
      const a = this.side(0, l[i])
      const b = this.side(1, r[i])
      this.ph = wrap(this.ph + s.rate / this.fs)
      outL[i] = this.cuts[0].run(a + (b - a) * c)
      outR[i] = this.cuts[1].run(b + (a - b) * c)
    }
  }
}

class Flanger implements InsertFx {
  private readonly fs: number
  private lines: FracDelay[]
  private cuts: CutFilters[]
  private loop: CutFilters[]
  private back: Pair = [0, 0]
  private s: Of<'flanger'> | null = null
  private ph = 0
  constructor(fs: number) {
    this.fs = fs
    this.lines = [0, 1].map(() => new FracDelay(0.03 * fs))
    this.cuts = [0, 1].map(() => new CutFilters(fs))
    this.loop = [0, 1].map(() => new CutFilters(fs))
  }
  configure(s: Of<'flanger'>) {
    this.s = s
    for (const c of this.cuts) c.set(s.lo, s.hi)
    for (const c of this.loop) c.set(s.feedLo, s.feedHi)
  }
  private side(k: 0 | 1, x: number): number {
    const s = this.s!
    const line = this.lines[k]
    line.write(held(x + this.loop[k].run(this.back[k]) * clamp(s.feed, -0.95, 0.95)))
    // DEPTH 100 %: the delay sweeps over 4 ms
    const y = line.read((s.ms[k] / 1000) * this.fs + s.depth[k] * 0.002 * this.fs * (1 + Math.sin(TAU * (this.ph + (k ? s.phase : 0)))))
    this.back[k] = y
    return this.cuts[k].run((x + y) * 0.5)
  }
  process(l: Float32Array, r: Float32Array, outL: Float32Array, outR: Float32Array, frames: number) {
    const s = this.s
    if (!s) return
    for (let i = 0; i < frames; i++) {
      outL[i] = this.side(0, l[i])
      outR[i] = this.side(1, r[i])
      this.ph = wrap(this.ph + s.rate / this.fs)
    }
  }
}

class Phaser implements InsertFx {
  private readonly fs: number
  private z = [new Float64Array(12), new Float64Array(12)]
  private back: Pair = [0, 0]
  private a: Pair = [0, 0]
  private env: Follower
  private s: Of<'phaser'> | null = null
  private ph = 0
  private n = 0
  constructor(fs: number) {
    this.fs = fs
    this.env = new Follower(fs)
  }
  configure(s: Of<'phaser'>) {
    this.s = s
    this.env.set(s.attack, s.hold, s.release)
  }
  /** The sweep 0-1: WAVE moves the top of the wave to the start or the end of the cycle. */
  private lfo(p: number): number {
    const top = 0.5 + this.s!.wave * 0.45
    const x = wrap(p)
    return 0.5 - 0.5 * Math.cos(Math.PI * (x < top ? x / top : 1 + (x - top) / (1 - top)))
  }
  private side(k: 0 | 1, x: number): number {
    const s = this.s!
    const z = this.z[k]
    const a = this.a[k]
    let v = held(x + this.back[k] * s.reso)
    for (let n = 0; n < s.stages; n++) {
      const y = a * v + z[n]
      z[n] = v - a * y
      v = y
    }
    this.back[k] = v
    return (x + v) * 0.5
  }
  process(l: Float32Array, r: Float32Array, outL: Float32Array, outR: Float32Array, frames: number) {
    const s = this.s
    if (!s) return
    for (let i = 0; i < frames; i++) {
      const e = this.env.run((Math.abs(l[i]) + Math.abs(r[i])) * 0.5)
      if ((this.n++ & 3) === 0) for (const k of [0, 1] as const) {
        // four octaves of LFO, four of envelope
        const f = s.base * Math.pow(2, 4 * (s.depth * this.lfo(this.ph + (k ? s.phase : 0)) + s.env * e))
        const t = Math.tan((Math.PI * clamp(f, 20, this.fs * 0.45)) / this.fs)
        this.a[k] = (t - 1) / (t + 1)
      }
      outL[i] = this.side(0, l[i])
      outR[i] = this.side(1, r[i])
      this.ph = wrap(this.ph + s.rate / this.fs)
    }
  }
}

/** The LFO of the Mood Filter at place `p` of cycle `n`: TRI, SIN, SAW (up), SAW- (down), RMP (up, then waits), SQU, RND (a new value a cycle). */
export function moodWave(wave: number, p: number, n = 0): number {
  const x = wrap(p)
  switch (wave) {
    case 0: return triangle(x)
    case 2: return 2 * x - 1
    case 3: return 1 - 2 * x
    case 4: return x < 0.5 ? 4 * x - 1 : 1
    case 5: return x < 0.5 ? 1 : -1
    case 6: return 2 * wrap(Math.sin((n + Math.floor(p) + 1) * 12.9898) * 43758.5453) - 1
    default: return Math.sin(TAU * x)
  }
}
const MOOD_MODES = ['lpf', 'hpf', 'bpf', 'notch'] as const

class Mood implements InsertFx {
  private readonly fs: number
  private f: [Biquad, Biquad][]
  private env: Follower
  private s: Of<'mood'> | null = null
  private at = 0
  private last: Pair = [-1, -1]
  private ph = 0
  private cycle = 0
  constructor(fs: number) {
    this.fs = fs
    this.f = [0, 1].map(() => [new Biquad(fs), new Biquad(fs)])
    this.env = new Follower(fs)
  }
  configure(s: Of<'mood'>) {
    this.s = s
    this.env.set(s.attack, 0, s.release)
    this.at = Math.log(s.base / 20) / Math.log(750)
    this.last = [-1, -1]
    for (const [, b] of this.f) b.on = s.steep
  }
  private side(k: 0 | 1, x: number, e: number): number {
    const s = this.s!
    const w = moodWave(s.wave, this.ph + (k ? s.phase : 0), this.cycle)
    const pos = clamp(this.at + s.depth * 0.5 * w + s.env * e * 0.6, 0, 1)
    const [a, b] = this.f[k]
    if (Math.abs(pos - this.last[k]) > 0.002) {
      this.last[k] = pos
      const hz = 20 * Math.pow(750, pos)
      a.set(MOOD_MODES[s.mode] ?? 'lpf', hz, 0.7 + s.reso * 11.4)
      if (s.steep) b.set(MOOD_MODES[s.mode] ?? 'lpf', hz, 0.6)
    }
    // DRIVE: louder, and round at the top when pushed hard
    const g = 1 + s.drive * 5
    const v = s.drive > 0 ? Math.tanh(x * g) / Math.pow(g, 0.7) : x
    return held(b.run(a.run(v)))
  }
  process(l: Float32Array, r: Float32Array, outL: Float32Array, outR: Float32Array, frames: number) {
    const s = this.s
    if (!s) return
    for (let i = 0; i < frames; i++) {
      // SIDE CHAIN: only the left is filtered, for both outputs, by the envelope of the right
      const right = s.side ? l[i] : r[i]
      const e = this.env.run(s.side ? r[i] : (Math.abs(l[i]) + Math.abs(r[i])) * 0.5)
      const x = l[i]
      outL[i] = this.side(0, x, e)
      outR[i] = this.side(1, right, e)
      this.ph += s.rate / this.fs
      if (this.ph >= 1) {
        this.ph -= 1
        this.cycle++
      }
    }
  }
}

class Tremolo implements InsertFx {
  private readonly fs: number
  private env: Follower
  private s: Of<'tremolo'> | null = null
  private ph = 0
  constructor(fs: number) {
    this.fs = fs
    this.env = new Follower(fs)
  }
  configure(s: Of<'tremolo'>) {
    this.s = s
    this.env.set(s.attack, s.hold, s.release)
  }
  process(l: Float32Array, r: Float32Array, outL: Float32Array, outR: Float32Array, frames: number) {
    const s = this.s
    if (!s) return
    // from the triangle to steeper and steeper sides
    const steep = 1 / (1 - 0.97 * s.wave)
    for (let i = 0; i < frames; i++) {
      const e = this.env.run((Math.abs(l[i]) + Math.abs(r[i])) * 0.5)
      const depth = Math.min(1, s.depth + s.envDepth * e)
      const g = (p: number) => 1 - depth * (0.5 - 0.5 * clamp(triangle(p) * steep, -1, 1))
      outL[i] = l[i] * g(this.ph)
      outR[i] = r[i] * g(this.ph + s.phase)
      // a loud sound up to four times as fast
      this.ph = wrap(this.ph + (s.rate * (1 + 3 * s.envSpeed * e)) / this.fs)
    }
  }
}

class Tube implements InsertFx {
  private f: { cut: CutFilters; dc: Biquad; low: Biquad; high: Biquad }[]
  private s: Of<'tube'> | null = null
  constructor(fs: number) {
    this.f = [0, 1].map(() => ({ cut: new CutFilters(fs), dc: new Biquad(fs), low: new Biquad(fs), high: new Biquad(fs) }))
  }
  configure(s: Of<'tube'>) {
    this.s = s
    for (const f of this.f) {
      f.cut.set(s.lo, s.hi)
      f.dc.set('hpf1', 10)
      if (s.low) f.low.set('lshelf', s.lowHz, Math.SQRT1_2, s.low)
      else f.low.on = false
      if (s.high) f.high.set('hshelf', s.highHz, Math.SQRT1_2, s.high)
      else f.high.on = false
    }
  }
  process(l: Float32Array, r: Float32Array, outL: Float32Array, outR: Float32Array, frames: number) {
    const s = this.s
    if (!s) return
    const g = Math.pow(300, s.drive)
    const out = 1 / Math.sqrt(g)
    // EVEN leans the curve to one side, ODD squares it
    const lean = s.even * 0.8
    const rest = Math.tanh(lean)
    const hard = s.odd * 0.7
    const one = (x: number, f: (typeof this.f)[number]) => {
      const u = f.cut.run(x) * g
      const soft = (Math.tanh(u + lean) - rest) / Math.sqrt(1 - rest * rest)
      return f.high.run(f.low.run(f.dc.run((soft + (clamp(u * 1.5, -1, 1) - soft) * hard) * out)))
    }
    for (let i = 0; i < frames; i++) {
      outL[i] = one(l[i], this.f[0])
      outR[i] = one(r[i], this.f[1])
    }
  }
}

/** PREAMP into three bands that break up on their own (BUZZ lows, PUNCH mids, CRUNCH highs), LOW and HIGH, the power amp (DRIVE) and the cabinet. */
class Amp implements InsertFx {
  private f: { lo: Biquad; hi: Biquad; low: Biquad; high: Biquad; rumble: Biquad; top: Biquad }[]
  private s: Of<'amp'> | null = null
  constructor(fs: number) {
    this.f = [0, 1].map(() => ({ lo: new Biquad(fs), hi: new Biquad(fs), low: new Biquad(fs), high: new Biquad(fs), rumble: new Biquad(fs), top: new Biquad(fs) }))
  }
  configure(s: Of<'amp'>) {
    this.s = s
    for (const f of this.f) {
      f.lo.set('lpf1', 250)
      f.hi.set('hpf1', 2000)
      f.low.set('lshelf', 120, Math.SQRT1_2, (s.low - 5) * 2.4)
      f.high.set('hshelf', 3000, Math.SQRT1_2, (s.high - 5) * 2.4 + 3)
      f.rumble.set('hpf', 70)
      f.top.set('lpf', 5000, 1.2)
    }
  }
  process(l: Float32Array, r: Float32Array, outL: Float32Array, outR: Float32Array, frames: number) {
    const s = this.s
    if (!s) return
    const pre = Math.pow(10, s.preamp * 0.16)
    const [b, p, c] = [s.buzz, s.punch, s.crunch].map((v) => pre * (0.3 + (v / 10) ** 2 * 4))
    const [bo, po, co] = [b, p, c].map((k) => 1 / Math.sqrt(k))
    const power = 1 + (s.drive / 10) ** 2 * 12
    const out = ((s.level / 10) * 2) / Math.sqrt(power)
    const one = (x: number, f: (typeof this.f)[number]) => {
      const lo = f.lo.run(x)
      const hi = f.hi.run(x)
      const y = Math.tanh(lo * b) * bo + Math.tanh((x - lo - hi) * p) * po + Math.tanh(hi * c) * co
      const v = Math.tanh(f.high.run(f.low.run(y)) * power) * out
      return s.cabinet ? f.top.run(f.rumble.run(v)) : v
    }
    for (let i = 0; i < frames; i++) {
      outL[i] = one(l[i], this.f[0])
      outR[i] = one(r[i], this.f[1])
    }
  }
}

const MAKE = { chorus: Chorus, flanger: Flanger, phaser: Phaser, mood: Mood, tremolo: Tremolo, tube: Tube, amp: Amp } as const

export const isMod = (type: string): type is ModSettings['type'] => type in MAKE
export const makeMod = (type: ModSettings['type'], fs: number): InsertFx => new MAKE[type](fs) as InsertFx
