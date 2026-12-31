// The plug-ins of the PM7 that the CL5 has not (OM p.271-294), built from its blocks (fxBlocks.ts). Yamaha, Rupert Neve
// Designs and Eventide publish no circuits: every knob does what the manual says, the tone of the transformers and tubes is
// a mild saturation. TODO(verify) the curves against the real ones.
//
// Two kinds: effects with a stereo picture of their own (FxBase) and processors of one side (PremiumProc), two of which run
// linked when they are mounted STEREO. Pure code without side effects: the worklet runs it.

import { Biquad, Compressor, dbGain, FracDelay, HiDamp, Lfo, PitchShift } from '@audiovibe/cl5/dsp/fxBlocks'
import { FxBase } from '@audiovibe/cl5/dsp/fxTypes'
import { dynEqSlope, PremiumProc } from '@audiovibe/cl5/dsp/premiumDsp'

const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v)
/** Transformer and class-A colour: `drive` 0 leaves the sound alone. Level kept for small signals. */
const warm = (x: number, drive: number) => (drive <= 0 ? x : Math.tanh(x * drive + 0.06 * drive * x * x) / drive)

// ---- effects

/** BBD delay: the repeats lose highs and gain drive from A (clear) to E (warm). */
class AnalogDelay extends FxBase {
  private d = [new FracDelay(this.fs * 1.1), new FracDelay(this.fs * 1.1)]
  private lo = [0, 1].map(() => new Biquad(this.fs))
  private hi = [0, 1].map(() => new Biquad(this.fs))
  private cut = [0, 1].map(() => new Biquad(this.fs))
  private lfo = new Lfo(this.fs)
  private back = [0, 0]
  private at = 0
  private time = 0
  private fb = 0
  private gain = 1
  private drive = 0
  private depth = 0
  private mix = 0.5
  protected setup(): void {
    const kind = 'ABCDE'.indexOf(this.s('BBD', 'A'))
    this.time = this.ms('DELAY', 0.4)
    if (!this.at) this.at = this.time
    this.fb = this.n('FEEDBACK', 3) / 10
    this.gain = dbGain((this.n('INPUT', 5) - 5) * 3)
    this.drive = [0, 0.4, 0.7, 1, 1.6][kind]
    this.depth = (this.n('DEPTH') / 10) * 0.004 * this.fs
    this.mix = this.n('MIX', 5) / 10
    this.lfo.setFreq(this.n('FREQUENCY', 0.5))
    // the longer the delay the slower its clock, the darker the sound
    const top = [16000, 9000, 6500, 4800, 2800][kind] * clamp(1.15 - this.n('DELAY', 400) / 2500, 0.7, 1.15)
    for (const k of [0, 1]) {
      this.lo[k].set('lshelf', 200, Math.SQRT1_2, this.n('BASS'))
      this.hi[k].set('hshelf', 2500, Math.SQRT1_2, this.n('TREBLE'))
      this.cut[k].set('lpf', top)
    }
    this.tail = Math.max(0.05, this.n('DELAY', 400) / 1000 + 0.05)
  }
  protected render(inL: Float32Array, inR: Float32Array, outL: Float32Array, outR: Float32Array, frames: number): void {
    for (let i = 0; i < frames; i++) {
      this.at += (this.time - this.at) * 0.0004
      const m = this.at + this.depth * this.lfo.next()
      for (const k of [0, 1]) {
        const x = k ? inR[i] : inL[i]
        const wet = this.hi[k].run(this.lo[k].run(this.cut[k].run(this.d[k].read(Math.max(1, m)))))
        this.d[k].write(warm(x * this.gain + this.back[k] * this.fb, this.drive))
        this.back[k] = clamp(wet, -4, 4)
        const y = x * (1 - this.mix) + wet * this.mix
        if (k) outR[i] = y
        else outL[i] = y
      }
    }
  }
  reset(): void {
    this.d.forEach((d) => d.clear())
    this.back = [0, 0]
  }
}

/** A row of all-pass stages swept between `low` and `high` Hz, with feedback. */
class Stages {
  private x = new Float64Array(16)
  private y = new Float64Array(16)
  private last = 0
  n = 4
  fb = 0
  color = 0
  private readonly fs: number
  constructor(fs: number) { this.fs = fs }
  run(v: number, hz: number): number {
    const t = Math.tan((Math.PI * clamp(hz, 20, this.fs * 0.45)) / this.fs)
    const a = (t - 1) / (t + 1)
    let s = v + this.last * this.fb
    for (let k = 0; k < this.n; k++) {
      const o = a * s + this.x[k] - a * this.y[k]
      this.x[k] = s
      this.y[k] = o
      s = o
    }
    this.last = clamp(s, -4, 4)
    return this.color ? warm(s, this.color) : s
  }
  reset(): void { this.x.fill(0); this.y.fill(0); this.last = 0 }
}
const sweep = (v: number, lo: number, hi: number) => lo * (hi / lo) ** ((v + 1) / 2)

/** MAX100, a four-stage phaser: MODE 1 and 3 mild, 2 and 4 deep; 3 and 4 with feedback. TODO(verify) what each MODE sets. */
class Max100 extends FxBase {
  private s2 = [new Stages(this.fs), new Stages(this.fs)]
  private lfo = new Lfo(this.fs)
  private deep = false
  private foot = true
  protected setup(): void {
    const mode = Number(this.s('MODE', '4'))
    this.deep = mode % 2 === 0
    for (const x of this.s2) x.fb = mode > 2 ? 0.55 : 0
    this.lfo.wave = 'tri'
    this.lfo.setFreq(this.n('SPEED', 0.5))
    this.foot = this.s('FOOT', 'ON') === 'ON'
  }
  protected render(inL: Float32Array, inR: Float32Array, outL: Float32Array, outR: Float32Array, frames: number): void {
    for (let i = 0; i < frames; i++) {
      const v = this.lfo.next()
      const hz = this.deep ? sweep(v, 120, 3800) : sweep(v, 350, 1600)
      const [l, r] = [this.s2[0].run(inL[i], hz), this.s2[1].run(inR[i], hz)]
      outL[i] = this.foot ? (inL[i] + l) * 0.7 : inL[i]
      outR[i] = this.foot ? (inR[i] + r) * 0.7 : inR[i]
    }
  }
  reset(): void { for (const x of this.s2) x.reset() }
}

class DualPhaser extends FxBase {
  private a = new Stages(this.fs)
  private b = new Stages(this.fs)
  private l1 = new Lfo(this.fs)
  private l2 = new Lfo(this.fs)
  private on = [true, true]
  private depth = [0.5, 0.5]
  private mode = 1
  private own = false
  private rev = false
  protected setup(): void {
    this.a.n = this.b.n = 6
    this.a.fb = (this.n('A FEEDBACK', 3) - 1) / 11
    this.b.fb = (this.n('B FEEDBACK', 3) - 1) / 11
    this.depth = [this.n('A DEPTH', 5) / 10, this.n('B DEPTH', 5) / 10]
    this.on = [this.s('A ON', 'ON') === 'ON', this.s('B ON', 'ON') === 'ON']
    this.l1.setFreq(this.n('LFO1 RATE', 0.5))
    this.l2.setFreq(this.n('LFO2 RATE', 1))
    this.l1.wave = this.s('LFO1 SHAPE') === 'SQUARE' ? 'square' : 'sine'
    this.l2.wave = this.s('LFO2 SHAPE') === 'SQUARE' ? 'square' : 'sine'
    this.own = this.s('B SWEEP') === 'LFO2'
    this.rev = this.s('B PHASE') === 'REV'
    this.mode = Number(this.s('MODE', '1'))
  }
  private one(k: 0 | 1, x: number, v: number): number {
    if (!this.on[k]) return x
    return (x + (k ? this.b : this.a).run(x, sweep(v * this.depth[k], 100, 6000))) * 0.7
  }
  protected render(inL: Float32Array, inR: Float32Array, outL: Float32Array, outR: Float32Array, frames: number): void {
    for (let i = 0; i < frames; i++) {
      const v1 = this.l1.next()
      const v2 = this.l2.next()
      const vb = (this.own ? v2 : v1) * (this.rev ? -1 : 1)
      const mono = (inL[i] + inR[i]) / 2
      const a = this.one(0, this.mode === 4 ? inL[i] : mono, v1)
      const b = this.one(1, this.mode === 4 ? inR[i] : this.mode === 1 ? mono : a, vb)
      outL[i] = this.mode === 3 ? b : a
      outR[i] = b
    }
  }
  reset(): void { this.a.reset(); this.b.reset() }
}

class VintagePhaser extends FxBase {
  private s2 = [new Stages(this.fs), new Stages(this.fs)]
  private lfo = new Lfo(this.fs)
  private mid = 0
  private depth = 0.5
  private foot = true
  private two = false
  protected setup(): void {
    this.two = this.s('MODE', '1') === '2'
    for (const x of this.s2) { x.n = this.two ? Number(this.s('STAGE', '8')) : 10; x.fb = (this.n('FEEDBACK', 3) / 10) * 0.85 * (this.two ? -1 : 1); x.color = this.n('COLOR', 5) / 8 }
    this.mid = (this.n('MANUAL', 5) - 5) / 5
    this.depth = this.n('DEPTH', 5) / 10
    this.lfo.setFreq(this.n('SPEED', 0.5))
    this.foot = this.s('FOOT', 'ON') === 'ON'
  }
  protected render(inL: Float32Array, inR: Float32Array, outL: Float32Array, outR: Float32Array, frames: number): void {
    for (let i = 0; i < frames; i++) {
      const v = this.lfo.next()
      // MODE II sweeps the two sides apart
      const hz = (w: number) => sweep(clamp(this.mid + w * this.depth, -1, 1), 90, 7000)
      const [l, r] = [this.s2[0].run(inL[i], hz(v)), this.s2[1].run(inR[i], hz(this.two ? -v : v))]
      outL[i] = this.foot ? (inL[i] + l) * 0.65 : inL[i]
      outR[i] = this.foot ? (inR[i] + r) * 0.65 : inR[i]
    }
  }
  reset(): void { for (const x of this.s2) x.reset() }
}

/** Two pitch shifters with delay and feedback; the reverb programs smear their feedback. */
class H3000 extends FxBase {
  private shift = [new PitchShift(this.fs), new PitchShift(this.fs)]
  private d = [new FracDelay(this.fs * 1.5), new FracDelay(this.fs * 1.5)]
  private ap = [0, 1, 2, 3].map((k) => new FracDelay(this.fs * [0.0131, 0.0199, 0.0157, 0.0233][k] + 4))
  private damp = [new HiDamp(this.fs), new HiDamp(this.fs)]
  private lfo = new Lfo(this.fs)
  private cents = [0, 0]
  private time = [0, 0]
  private fb = [0, 0]
  private back = [0, 0]
  private mix = 1
  private mod = 0
  private smear = false
  protected setup(): void {
    this.cents = [this.n('L SHIFT'), this.n('R SHIFT')]
    this.time = [this.ms('L DELAY'), this.ms('R DELAY')]
    this.fb = [this.pct('L FEEDBACK') * 0.95, this.pct('R FEEDBACK') * 0.95]
    this.mix = this.pct('MIX', 1)
    this.mod = this.pct('MOD') * 25
    this.lfo.setFreq(0.6)
    this.smear = /everb/.test(this.s('PROGRAM'))
    for (const x of this.damp) x.ratio = this.smear ? 0.6 : 0.95
    this.tail = 0.1 + Math.max(...this.time) / this.fs
  }
  private wash(k: number, x: number): number {
    for (const j of [k, k + 2]) {
      const line = this.ap[j]
      const old = line.read(this.fs * [0.0131, 0.0199, 0.0157, 0.0233][j])
      const v = x + old * 0.6
      line.write(v)
      x = old - v * 0.6
    }
    return x
  }
  protected render(inL: Float32Array, inR: Float32Array, outL: Float32Array, outR: Float32Array, frames: number): void {
    for (let i = 0; i < frames; i++) {
      const v = this.lfo.next()
      if ((i & 31) === 0) for (const k of [0, 1]) this.shift[k].ratio = 2 ** ((this.cents[k] + (k ? -v : v) * this.mod) / 1200)
      for (const k of [0, 1]) {
        const x = k ? inR[i] : inL[i]
        this.d[k].write(x + this.back[k] * this.fb[k])
        let y = this.shift[k].run(this.d[k].read(this.time[k]))
        if (this.smear) y = this.wash(k, y)
        this.back[k] = clamp(this.damp[k].run(y), -4, 4)
        const o = x * (1 - this.mix) + y * this.mix
        if (k) outR[i] = o
        else outL[i] = o
      }
    }
  }
  reset(): void { this.shift.forEach((x) => x.reset()); this.d.forEach((x) => x.clear()); this.ap.forEach((x) => x.clear()); this.back = [0, 0] }
}

export function makeOwnFx(type: string, fs: number): FxBase | null {
  switch (type) {
    case 'Analog Delay': return new AnalogDelay(fs)
    case 'Max100': return new Max100(fs)
    case 'Dual Phaser': return new DualPhaser(fs)
    case 'Vintage Phaser': return new VintagePhaser(fs)
    case 'H3000 Live': return new H3000(fs)
  }
  return null
}

// ---- processors of one side

const hz = (v: unknown) => { const m = /^([\d.]+)(k?)$/.exec(String(v)); return m ? Number(m[1]) * (m[2] ? 1000 : 1) : 0 }

/** EQs of filters in a row, whose response the windows draw (`filters`). */
export abstract class EqProc extends PremiumProc {
  readonly filters: Biquad[] = Array.from({ length: 8 }, () => new Biquad(this.fs))
  protected drive = 0
  protected pre = 1
  protected put(i: number, on: boolean, ...f: Parameters<Biquad['set']>): void {
    if (on) this.filters[i].set(...f)
    else this.filters[i].on = false
  }
  process(x: Float32Array, out: Float32Array, frames: number): void {
    for (let i = 0; i < frames; i++) {
      let v = this.drive ? warm(x[i] * this.pre, this.drive) : x[i] * this.pre
      for (const f of this.filters) if (f.on) v = f.run(v)
      out[i] = v
    }
  }
  reset(): void { for (const f of this.filters) f.reset() }
}

/** Wide Neve shelves (Q 0.6) and an inductor bell; LC 18 dB/oct. */
class Eq773 extends EqProc {
  protected setup(): void {
    const on = this.on('EQL')
    const lc = hz(this.p.LC)
    this.put(0, on && lc > 0, 'hpf', lc, 1)
    this.put(1, on && lc > 0, 'hpf', lc, 0.58)
    const [lf, mf] = [hz(this.p['LF FREQ']), hz(this.p['MF FREQ'])]
    this.put(2, on && lf > 0 && this.n('LF GAIN') !== 0, 'lshelf', lf, 0.6, this.n('LF GAIN'))
    this.put(3, on && mf > 0 && this.n('MF GAIN') !== 0, 'peak', mf, 0.8 + Math.abs(this.n('MF GAIN')) / 18, this.n('MF GAIN'))
    // the 1073's high shelf stands at 12 kHz
    this.put(4, on && this.n('HF GAIN') !== 0, 'hshelf', 12000, 0.6, this.n('HF GAIN'))
    this.drive = 0.15 + this.n('DRIVE') * 0.2
  }
}
class Eq810 extends EqProc {
  protected setup(): void {
    const all = this.on('ALL EQ')
    const on = (b: string) => all && this.on(`${b} IN`) && this.n(`${b} GAIN`) !== 0
    this.put(0, on('LF'), 'lshelf', hz(this.p['LF FREQ']), 0.7, this.n('LF GAIN'))
    for (const [i, b] of [[1, 'LMF'], [2, 'HMF']] as const) this.put(i, on(b), 'peak', this.n(`${b} FREQ`) * (this.on(`${b} x3`, 'OFF') ? 3 : 1), this.n(`${b} Q`, 1.5), this.n(`${b} GAIN`))
    this.put(3, on('HF'), 'hshelf', hz(this.p['HF FREQ']), 0.7, this.n('HF GAIN'))
    this.put(4, hz(this.p.HPF) > 0, 'hpf', hz(this.p.HPF))
    this.put(5, hz(this.p.LPF) > 0, 'lpf', hz(this.p.LPF))
    const db = this.n('DRIVE')
    this.pre = dbGain(db)
    this.drive = this.p.TRANS === 'MIC' ? 0.5 : 0.25
  }
}

/** A band whose EQ follows the level of its key: a band-pass (or, shelving, a low- or high-pass) of the signal or of the external KEY IN. */
class KeyBand {
  eq: Biquad
  sc: Biquad
  on = false
  ext = false
  cue = false
  type: 'peak' | 'lshelf' | 'hshelf' = 'peak'
  freq = 1000
  q = 5
  thr = 0
  slope = 0
  above = true
  att = 0
  rel = 0
  env = 0
  db = 0
  private set = NaN
  constructor(fs: number) { this.eq = new Biquad(fs); this.sc = new Biquad(fs) }
  update(force = false): void {
    if (!force && Math.abs(this.db - this.set) < 0.1) return
    this.set = this.db
    this.eq.set(this.type, this.freq, this.type === 'peak' ? this.q : Math.SQRT1_2, this.db)
  }
}
const EQ_RANGE = 24
export class DynEq4 extends PremiumProc {
  private b = 'ABCD'.split('').map(() => new KeyBand(this.fs))
  /** The external KEY IN of this quantum. */
  key: Float32Array | null = null
  /** What KEY IN CUE sends to the cue; null while no band is cued. */
  heard: Float32Array | null = null
  protected setup(): void {
    'ABCD'.split('').forEach((k, i) => {
      const b = this.b[i]
      const shelf = this.on(`${k} SHELF`, 'OFF')
      b.on = this.on(`${k} ON`)
      b.ext = this.p[`${k} KEY IN`] === 'EXT'
      b.cue = this.on(`${k} KEY IN CUE`, 'OFF')
      b.type = shelf ? (i ? 'hshelf' : 'lshelf') : 'peak'
      b.freq = this.n(`${k} FREQUENCY`, 1000)
      b.q = this.n(`${k} Q`, 5)
      b.thr = this.n(`${k} THRESHOLD`, -30)
      b.slope = dynEqSlope(String(this.p[`${k} RATIO`]))
      b.above = this.p[`${k} MODE`] !== 'BELOW'
      b.sc.set(shelf ? (i ? 'hpf' : 'lpf') : 'bpf', b.freq, shelf ? Math.SQRT1_2 : b.q)
      const speed = this.p[`${k} ATK/REL`]
      const [a, r] = speed === 'SLOW' ? [0.001, 0.4] : speed === 'AUTO' ? [clamp(2 / b.freq, 0.0005, 0.02), clamp(30 / b.freq, 0.03, 0.5)] : [0.001, 0.06]
      b.att = Math.exp(-1 / (a * this.fs))
      b.rel = Math.exp(-1 / (r * this.fs))
      b.update(true)
    })
    this.heard = this.b.some((b) => b.cue) ? this.heard ?? new Float32Array(128) : null
  }
  process(x: Float32Array, out: Float32Array, frames: number): void {
    this.heard?.fill(0)
    for (let i = 0; i < frames; i++) {
      let y = x[i]
      const own = this.linkMid ? this.linkMid[i] : y
      for (const b of this.b) {
        if (!b.on && !b.cue) continue
        const s = b.sc.run(b.ext ? this.key?.[i] ?? 0 : own)
        if (b.cue && this.heard) this.heard[i] += s
        if (!b.on) continue
        const a = s < 0 ? -s : s
        b.env = a + (b.env - a) * (a > b.env ? b.att : b.rel)
        if ((i & 15) === 0) {
          const over = (b.env > 1e-9 ? 20 * Math.log10(b.env) : -180) - b.thr
          b.db = (b.above ? over : -over) > 0 ? clamp(Math.abs(over) * b.slope, -EQ_RANGE, EQ_RANGE) : 0
          b.update()
        }
        y = b.eq.run(y)
      }
      out[i] = y
    }
  }
  /** The gain of every band now, for the EQ GAIN meters and the graph. */
  gains(): number[] { return this.b.map((b) => (b.on ? b.db : 0)) }
  /** The level of its key against the threshold: the THRESHOLD meters. */
  overs(): number[] { return this.b.map((b) => (b.env > 1e-9 ? 20 * Math.log10(b.env) - b.thr : -100)) }
  reset(): void { for (const b of this.b) { b.eq.reset(); b.sc.reset(); b.env = b.db = 0; b.update(true) } }
}

/** A release that slows down while the reduction holds: AUTO, 50 ms to 5 s (OM p.284). */
const AUTO = 1.2
/** 754: INPUT ADJUST in and back out, compressor with GAIN, limiter, BLEND with the dry sound. */
class Comp754 extends PremiumProc {
  private c = new Compressor(this.fs)
  private l = new Compressor(this.fs)
  private inG = 1
  private blend = 1
  private comp = true
  private limit = true
  private gain = 1
  protected meters(): Compressor[] { return [this.c, this.l] }
  protected setup(): void {
    // +4 dBu of the real one stands at −20 dBFS: a threshold of 0 dBm is −20 dBFS. TODO(verify)
    const REF = -20
    this.inG = dbGain(this.n('IN ADJUST'))
    this.blend = this.n('BLEND', 100) / 100
    this.comp = this.on('COMP IN')
    this.limit = this.on('LIMIT IN')
    this.c.thr = this.n('COMP THRESHOLD') + REF
    this.c.ratio = Number(String(this.p['COMP RATIO']).split(':')[0]) || 2
    this.c.knee = 6
    this.c.setTimes(0.005, this.p['COMP RECOVERY'] === 'AUTO' ? AUTO : Number(this.p['COMP RECOVERY'] ?? 400) / 1000)
    this.gain = dbGain(this.n('COMP GAIN'))
    this.l.thr = this.n('LIMIT THRESHOLD', 12) + REF
    this.l.ratio = 100
    this.l.setTimes(this.p['LIMIT ATTACK'] === 'SLOW' ? 0.003 : 0.002, this.p['LIMIT RECOVERY'] === 'AUTO' ? AUTO : Number(this.p['LIMIT RECOVERY'] ?? 100) / 1000)
  }
  process(x: Float32Array, out: Float32Array, frames: number): void {
    for (let i = 0; i < frames; i++) {
      const v = x[i] * this.inG
      let g = 1
      if (this.comp) g = this.c.gain(this.det(v, i, this.inG)) * this.gain
      if (this.limit) g *= this.l.gain(this.det(v, i, this.inG) * g)
      const wet = warm(v * g, 0.2) / this.inG
      out[i] = x[i] + (wet - x[i]) * this.blend
    }
  }
  reset(): void { this.c.reset(); this.l.reset() }
}
/** 830: a compressor whose key goes through an HPF, an LPF and a bell. */
class Comp830 extends PremiumProc {
  private c = new Compressor(this.fs)
  private f = [0, 1, 2].map(() => new Biquad(this.fs))
  private in = true
  protected meters(): Compressor[] { return [this.c] }
  protected setup(): void {
    const [h, l, m] = this.f
    if (this.on('HPF ON', 'OFF')) h.set('hpf', this.n('HPF FREQ', 80)); else h.on = false
    if (this.on('LPF ON', 'OFF')) l.set('lpf', this.n('LPF FREQ', 10000)); else l.on = false
    if (this.on('MF ON', 'OFF') && this.n('MF GAIN')) m.set('peak', this.n('MF FREQ', 200) * (this.on('MF x10', 'OFF') ? 10 : 1), 1, this.n('MF GAIN')); else m.on = false
    this.in = this.on('COMP IN')
    this.c.thr = this.n('THRESHOLD', -20)
    this.c.ratio = this.p.RATIO === '∞' ? 1000 : this.n('RATIO', 2)
    this.c.knee = 3
    this.c.setTimes(this.n('ATTACK', 10) / 1000, this.on('AUTO RELEASE', 'OFF') ? AUTO / 2 : this.n('RELEASE', 400) / 1000)
    this.c.makeup = dbGain(this.n('GAIN'))
  }
  process(x: Float32Array, out: Float32Array, frames: number): void {
    const keyed = this.f.some((f) => f.on)
    for (let i = 0; i < frames; i++) {
      let k = this.linkMid && keyed ? this.linkMid[i] : x[i]
      if (keyed) for (const f of this.f) k = f.run(k)
      const g = this.in ? this.c.gain(keyed ? Math.abs(k) : this.det(k, i)) : 1
      out[i] = warm(x[i] * g, 0.15)
    }
  }
  reset(): void { this.c.reset(); this.f.forEach((f) => f.reset()) }
}
/** 5045: what is under the THRESHOLD comes down by DEPTH. */
class Portico5045 extends PremiumProc {
  private env = 0
  private g = 1
  private att = 0
  private rel = 0
  private rms = true
  private engage = true
  private thr = 0
  private low = 1
  /** PROCESS ACTIVE: the source is over the threshold. */
  open = false
  protected setup(): void {
    const k = Math.max(0, 'ABCDEF'.indexOf(String(this.p['TIME CONSTANT'] ?? 'B')))
    this.rms = this.p.DETECT !== 'PEAK'
    const c = (s: number) => Math.exp(-1 / (s * this.fs))
    this.att = c(this.rms ? [0.05, 0.1, 0.2, 0.75, 1.5, 3][k] / 5 : 0.02)
    this.rel = c(this.rms ? [0.05, 0.1, 0.2, 0.75, 1.5, 3][k] : [0.02, 0.2, 1, 2, 5, 30][k])
    this.thr = dbGain(this.n('THRESHOLD', -30))
    this.low = dbGain(this.n('DEPTH', -10))
    this.engage = this.on('ENGAGE')
  }
  process(x: Float32Array, out: Float32Array, frames: number): void {
    const glide = 1 - Math.exp(-1 / (0.01 * this.fs))
    for (let i = 0; i < frames; i++) {
      const a = this.det(x[i], i)
      const v = this.rms ? a * a * 2 : a
      this.env = v + (this.env - v) * (v > this.env ? this.att : this.rel)
      const lvl = this.rms ? Math.sqrt(this.env) : this.env
      this.open = lvl >= this.thr
      this.g += ((this.open || !this.engage ? 1 : this.low) - this.g) * glide
      out[i] = x[i] * this.g
    }
  }
  takeGr(): number { return 20 * Math.log10(Math.max(1e-6, this.g)) }
  reset(): void { this.env = 0; this.g = 1 }
}

/** Linkwitz-Riley crossover of 24 dB/oct. */
class Split {
  private f: Biquad[]
  lo = 0
  hi = 0
  constructor(fs: number) { this.f = [0, 1, 2, 3].map(() => new Biquad(fs)) }
  set(at: number): void { this.f.forEach((f, i) => f.set(i < 2 ? 'lpf' : 'hpf', at)) }
  run(x: number): void { this.lo = this.f[1].run(this.f[0].run(x)); this.hi = this.f[3].run(this.f[2].run(x)) }
  /** Both halves together: the phase of a band that did not go through this crossover. */
  both(x: number): number { this.run(x); return this.lo + this.hi }
  reset(): void { this.f.forEach((f) => f.reset()) }
}
export const MBC_BANDS = ['LOW', 'LOW MID', 'HIGH MID', 'HIGH']
export class Mbc4 extends PremiumProc {
  private x = [0, 1, 2].map(() => new Split(this.fs))
  private align = [0, 1].map(() => new Split(this.fs))
  private c = MBC_BANDS.map(() => new Compressor(this.fs))
  private on4 = [true, true, true, true]
  private cue4 = [false, false, false, false]
  private gain = [1, 1, 1, 1]
  private master = 1
  private harmo = false
  /** Bands on CUE. */
  heard: Float32Array | null = null
  /** Peak level into each band and its least gain since the last report. */
  private peak = [0, 0, 0, 0]
  /** STEREO: the levels of this side and of the louder one, whose ratio every band's detector takes. */
  private own = 0
  private top = 0
  private readonly fall = Math.exp(-1 / (0.02 * this.fs))
  protected meters(): Compressor[] { return [] }
  protected setup(): void {
    const at = ['XOVER LOW', 'XOVER MID', 'XOVER HIGH'].map((k) => this.n(k, 1000))
    // first at the middle, then each half: their own split is the other half's phase
    this.x[1].set(at[1]); this.x[0].set(at[0]); this.x[2].set(at[2])
    this.align[0].set(at[2]); this.align[1].set(at[0])
    const opto = this.p.FLAVOUR === 'OPTO'
    MBC_BANDS.forEach((b, i) => {
      const c = this.c[i]
      c.thr = this.n(`${b} THRESH`, -20)
      c.ratio = this.n(`${b} RATIO`, 2)
      c.knee = this.n('KNEE', 2) * 3 + (opto ? 4 : 0)
      c.setTimes((this.n(`${b} ATTACK`, 20) / 1000) * (opto ? 1.6 : 1), (this.n(`${b} RELEASE`, 100) / 1000) * (opto ? 2 : 1))
      this.on4[i] = this.on(`${b} IN`)
      this.cue4[i] = this.on(`${b} CUE`, 'OFF')
      this.gain[i] = dbGain(this.n(`${b} GAIN`))
    })
    this.master = dbGain(this.n('MASTER'))
    this.harmo = this.on('HARMO', 'OFF')
    this.heard = this.cue4.some(Boolean) ? this.heard ?? new Float32Array(128) : null
  }
  process(x: Float32Array, out: Float32Array, frames: number): void {
    const [low, mid, high] = this.x
    this.heard?.fill(0)
    for (let i = 0; i < frames; i++) {
      mid.run(x[i])
      low.run(this.align[0].both(mid.lo))
      high.run(this.align[1].both(mid.hi))
      let link = 1
      if (this.linkAbs) {
        this.own = Math.max(Math.abs(x[i]), this.own * this.fall)
        this.top = Math.max(this.linkAbs[i], this.top * this.fall)
        link = Math.min(100, this.top / Math.max(1e-6, this.own))
      }
      let y = 0
      for (let b = 0; b < 4; b++) {
        const v = b === 0 ? low.lo : b === 1 ? low.hi : b === 2 ? high.lo : high.hi
        const a = Math.abs(v) * link
        if (a > this.peak[b]) this.peak[b] = a
        const o = this.on4[b] ? v * this.c[b].gain(a) * this.gain[b] : v
        if (this.cue4[b] && this.heard) this.heard[i] += o
        y += o
      }
      out[i] = (this.harmo ? warm(y, 0.35) : y) * this.master
    }
  }
  /** GR of the four bands (dB ≤ 0), then the peaks into them (linear). */
  takeBands(): number[] {
    const m = [...this.c.map((c, i) => (this.on4[i] ? c.takeMin() : (c.takeMin(), 0))), ...this.peak]
    this.peak.fill(0)
    return m
  }
  reset(): void { for (const s of [...this.x, ...this.align]) s.reset(); for (const c of this.c) c.reset(); this.own = this.top = 0 }
}

export function makeOwnProc(type: string, fs: number): PremiumProc | null {
  switch (type) {
    case 'RupertEQ773': return new Eq773(fs)
    case 'RupertEQ810': return new Eq810(fs)
    case 'DynamicEQ4': return new DynEq4(fs)
    case 'RupertComp754': return new Comp754(fs)
    case 'RupertComp830': return new Comp830(fs)
    case 'Portico5045': return new Portico5045(fs)
    case 'MBC4': return new Mbc4(fs)
  }
  return null
}
