// The X32's insert processors the CL5's effect racks have no type for (UM 4 "FX Descriptions"): the
// graphic EQ, the vintage EQ and compressors (the CL5's Premium processors), the de-esser, the wave
// designer and the precision limiter. Stereo: both sides share one gain where the console links them.
// The Behringer algorithms are not published: every knob does what the manual says of it, no more.
//
// Pure code without side effects: the mixer worklet runs it.

import { FilterStage, type Biquad } from '@audiovibe/cl5/dsp/eqDsp'
import { Dynamics, keyFilterBiquad } from '@audiovibe/cl5/dsp/dynDsp'
import { Compressor } from '@audiovibe/cl5/dsp/fxBlocks'
import { isMod, makeMod, type ModSettings } from './modFx'
import { isMore, makeMore, type MoreSettings } from './moreFx'
import { makePremium, type PremiumProc } from '@audiovibe/cl5/dsp/premiumDsp'

export type InsertSettings =
  | { type: 'eq'; biquads: Biquad[]; gain: number }
  | { type: 'premium'; name: string; params: Record<string, number | string>; /** dB */ gain: number }
  | { type: 'deess'; low: number; high: number; male: boolean }
  | { type: 'wave'; attack: number; sustain: number; gain: number }
  | { type: 'limit'; input: number; output: number; squeeze: number; knee: number; attack: number; release: number; /** One gain for both sides. */ link: boolean; /** AUTO GAIN. */ auto: boolean }
  | MoreSettings
  | ModSettings

const lin = (db: number) => Math.pow(10, db / 20)

export interface InsertFx {
  configure(s: InsertSettings): void
  process(l: Float32Array, r: Float32Array, outL: Float32Array, outR: Float32Array, frames: number): void
}

class GraphicEq implements InsertFx {
  private l = new FilterStage(31)
  private r = new FilterStage(31)
  configure(s: InsertSettings) {
    if (s.type !== 'eq') return
    this.l.set(s.biquads, s.gain)
    this.r.set(s.biquads, s.gain)
  }
  process(l: Float32Array, r: Float32Array, outL: Float32Array, outR: Float32Array, frames: number) {
    this.l.process(l, outL, frames)
    this.r.process(r, outR, frames)
  }
}

class Premium implements InsertFx {
  private l: PremiumProc | null
  private r: PremiumProc | null
  private gain = 1
  private abs = new Float32Array(128)
  private mid = new Float32Array(128)
  constructor(fs: number, name: string) {
    this.l = makePremium(name, fs)
    this.r = makePremium(name, fs)
    this.l?.setLink(this.abs, this.mid)
    this.r?.setLink(this.abs, this.mid)
  }
  configure(s: InsertSettings) {
    if (s.type !== 'premium') return
    this.gain = lin(s.gain)
    this.l?.configure(s.params)
    this.r?.configure(s.params)
  }
  process(l: Float32Array, r: Float32Array, outL: Float32Array, outR: Float32Array, frames: number) {
    for (let i = 0; i < frames; i++) {
      this.abs[i] = Math.max(Math.abs(l[i]), Math.abs(r[i]))
      this.mid[i] = (l[i] + r[i]) / 2
    }
    this.l?.process(l, outL, frames)
    this.r?.process(r, outR, frames)
    for (let i = 0; i < frames; i++) {
      outL[i] *= this.gain
      outR[i] *= this.gain
    }
  }
}

/** Lo Band and Hi Band turn down two sibilance bands (UM: Female / Male move them). */
class DeEsser implements InsertFx {
  private readonly fs: number
  private bands: Dynamics[]
  constructor(fs: number) {
    this.fs = fs
    this.bands = [0, 1, 2, 3].map(() => new Dynamics(fs))
  }
  configure(s: InsertSettings) {
    if (s.type !== 'deess') return
    const freqs = s.male ? [2800, 5500] : [3500, 7000]
    ;[s.low, s.high].forEach((amount, b) => {
      const filter = keyFilterBiquad(this.fs, 'BPF', freqs[b], 2)
      for (const side of [0, 1]) {
        this.bands[b * 2 + side].set(amount > 0 ? { type: 'DE-ESSER', threshold: -10 - amount * 0.7, range: 0, ratio: 4, knee: 2, width: 0, outGain: 0, attack: 0.001, hold: 0, decay: 0.05, release: 0.05, filter } : null)
      }
    })
  }
  process(l: Float32Array, r: Float32Array, outL: Float32Array, outR: Float32Array, frames: number) {
    this.bands[0].process(l, l, outL, frames)
    this.bands[1].process(r, r, outR, frames)
    this.bands[2].process(outL, outL, outL, frames)
    this.bands[3].process(outR, outR, outR, frames)
  }
}

/** ATTACK lifts or tames the onset, SUSTAIN the tail: the gain follows how two envelopes part. */
class WaveDesigner implements InsertFx {
  private readonly fs: number
  private attack = 0
  private sustain = 0
  private out = 1
  private fast = 0
  private slowUp = 0
  private slowDown = 0
  private g = 1
  constructor(fs: number) {
    this.fs = fs
  }
  configure(s: InsertSettings) {
    if (s.type !== 'wave') return
    this.attack = s.attack / 100
    this.sustain = s.sustain / 100
    this.out = lin(s.gain)
  }
  process(l: Float32Array, r: Float32Array, outL: Float32Array, outR: Float32Array, frames: number) {
    const c = (t: number) => 1 - Math.exp(-1 / (this.fs * t))
    const up = c(0.001)
    const down = c(0.05)
    const lag = c(0.03)
    const tail = c(0.6)
    const smooth = c(0.001)
    for (let i = 0; i < frames; i++) {
      const v = Math.max(Math.abs(l[i]), Math.abs(r[i]), 1e-6)
      this.fast += (v - this.fast) * (v > this.fast ? up : down)
      this.slowUp += (this.fast - this.slowUp) * (this.fast > this.slowUp ? lag : down)
      this.slowDown += (this.fast - this.slowDown) * (this.fast > this.slowDown ? up : tail)
      const onset = Math.min(1, Math.max(0, Math.log2(this.fast / Math.max(this.slowUp, 1e-6)) / 3))
      const decay = Math.min(1, Math.max(0, Math.log2(this.slowDown / Math.max(this.fast, 1e-6)) / 4))
      const target = lin(15 * this.attack * onset + 24 * this.sustain * decay) * this.out
      this.g += (target - this.g) * smooth
      outL[i] = l[i] * this.g
      outR[i] = r[i] * this.g
    }
  }
}

/** AUTO GAIN brings the long-term level towards this, by at most ±12 dB. TODO(verify) */
const AUTO_LEVEL = lin(-18)

/** Nothing leaves louder than Out Gain; Squeeze presses the level under the limit first. STEREO LINK off: each side on its own. */
class Limiter implements InsertFx {
  private readonly fs: number
  private limit: Compressor[]
  private squeeze: Compressor[]
  private inG = 1
  private outG = 1
  private link = true
  private auto = false
  private power = 0
  private ride = 1
  constructor(fs: number) {
    this.fs = fs
    this.limit = [0, 1].map(() => new Compressor(fs))
    this.squeeze = [0, 1].map(() => new Compressor(fs))
  }
  configure(s: InsertSettings) {
    if (s.type !== 'limit') return
    this.inG = lin(s.input)
    this.outG = lin(s.output)
    this.link = s.link
    this.auto = s.auto
    for (const c of this.limit) {
      c.ratio = 100
      c.thr = -0.1 - s.knee / 2
      c.knee = s.knee
      c.setTimes(s.attack / 1000, s.release / 1000)
    }
    for (const c of this.squeeze) {
      c.ratio = 3
      c.setTimes(0.005, 0.15)
      c.thr = -s.squeeze * 0.24
      c.makeup = lin(s.squeeze * 0.08)
    }
  }
  private gain(k: number, v: number, g: number): number {
    if (this.squeeze[k].thr < 0) g *= this.squeeze[k].gain(v * g)
    return g * this.limit[k].gain(v * g)
  }
  process(l: Float32Array, r: Float32Array, outL: Float32Array, outR: Float32Array, frames: number) {
    const slow = 1 - Math.exp(-1 / (this.fs * 1.5))
    for (let i = 0; i < frames; i++) {
      const [a, b] = [Math.abs(l[i]), Math.abs(r[i])]
      let to = 1
      if (this.auto) {
        const p = Math.max(a, b) ** 2
        // the pauses do not count
        if (p > 1e-6) this.power += (p - this.power) * slow
        if (this.power > 1e-6) to = Math.min(4, Math.max(0.25, AUTO_LEVEL / Math.sqrt(this.power)))
      }
      this.ride += (to - this.ride) * slow
      const g = this.inG * this.ride
      const gl = this.gain(0, this.link ? Math.max(a, b) : a, g)
      const gr = this.link ? gl : this.gain(1, b, g)
      outL[i] = Math.max(-1, Math.min(1, l[i] * gl)) * this.outG
      outR[i] = Math.max(-1, Math.min(1, r[i] * gr)) * this.outG
    }
  }
}

export function makeInsert(s: InsertSettings, fs: number): InsertFx {
  if (isMore(s.type)) return makeMore(s.type, fs)
  if (isMod(s.type)) return makeMod(s.type, fs)
  switch (s.type) {
    case 'eq': return new GraphicEq()
    case 'premium': return new Premium(fs, s.name)
    case 'deess': return new DeEsser(fs)
    case 'wave': return new WaveDesigner(fs)
    default: return new Limiter(fs)
  }
}
