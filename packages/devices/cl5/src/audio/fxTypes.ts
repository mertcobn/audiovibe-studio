// The effect types of the EFFECT racks other than the reverbs (RM p140-143, Data List p261-273):
// each makes its effect sound from the rack's inputs; the rack mixes it with the input by MIX BAL
// (model/rackPath.ts). The real Yamaha algorithms are not modelled: each type is built from
// common blocks (fxBlocks.ts) so that every knob of the Data List changes the sound the way its
// name says. MIDI sources and MIDI triggers are not on this site: they never fire.
//
// Pure code without side effects: the mixing worklet (mixWorklet.ts) runs it.

import { Reverb } from './reverbDsp'
import { Biquad, Compressor, CutFilters, Envelope, Eq3, FracDelay, HiDamp, Lfo, PitchShift, TAU, dbGain, shape, type BiquadType, type Wave } from './fxBlocks'

/** An effect type's settings as the model sends them: its parameters (times in ms, Hz) and lit SOLO/PLAY/REC buttons. */
export interface FxSettings {
  kind: 'fx'
  type: string
  params: Record<string, number | string>
  solo?: string[]
}

/** Output limit: a return fed back into its own effect cannot run away. */
const LIMIT = 4

/** Every effect type: process() writes the effect sound of a block; silent input is skipped once the tail has died. */
export abstract class FxBase {
  protected readonly fs: number
  protected p: Record<string, number | string> = {}
  protected solo: string[] = []
  /** The longest silent gap inside the sound after the input stops (a delay's time between repeats), seconds: quiet longer than this ends the tail. */
  protected tail = 0.05
  /** Makes sound with no input (FREEZE playing). */
  protected sounding = false
  active = false
  private quiet = 0

  constructor(fs: number) {
    this.fs = fs
  }

  configure(s: FxSettings): void {
    this.p = s.params
    this.solo = s.solo ?? []
    this.setup()
  }

  protected abstract setup(): void
  /** Gain reduction since the last read, dB ≤ 0, for the window's GAIN REDUCTION meters (COMP260/276: per channel, M.BAND: LOW, MID, HIGH); empty for the others. */
  takeGr(): number[] {
    return []
  }
  protected abstract render(inL: Float32Array, inR: Float32Array, outL: Float32Array, outR: Float32Array, frames: number): void
  abstract reset(): void

  process(inL: Float32Array, inR: Float32Array, outL: Float32Array, outR: Float32Array, frames: number, silentIn: boolean): void {
    if (silentIn && !this.active && !this.sounding) {
      outL.fill(0, 0, frames)
      outR.fill(0, 0, frames)
      return
    }
    this.active = true
    this.render(inL, inR, outL, outR, frames)
    let peak = 0
    for (let n = 0; n < frames; n++) {
      let l = outL[n]
      let r = outR[n]
      if (l > LIMIT) l = outL[n] = LIMIT
      else if (l < -LIMIT) l = outL[n] = -LIMIT
      if (r > LIMIT) r = outR[n] = LIMIT
      else if (r < -LIMIT) r = outR[n] = -LIMIT
      const a = (l < 0 ? -l : l) + (r < 0 ? -r : r)
      if (a > peak || a !== a) peak = a
    }
    // a broken number never reaches the mixer: start again from silence
    if (!(peak <= 2 * LIMIT)) {
      this.reset()
      outL.fill(0, 0, frames)
      outR.fill(0, 0, frames)
      this.active = false
      return
    }
    if (silentIn && !this.sounding && peak < 1e-6) {
      this.quiet += frames
      if (this.quiet > this.tail * this.fs + 4 * frames) {
        this.reset()
        this.active = false
        this.quiet = 0
      }
    } else this.quiet = 0
  }

  /** A number parameter (a named value such as THRU, or a missing one: d). */
  protected n(k: string, d = 0): number {
    const v = this.p[k]
    return typeof v === 'number' && Number.isFinite(v) ? v : d
  }
  protected s(k: string, d = ''): string {
    const v = this.p[k]
    return typeof v === 'string' ? v : d
  }
  /** A percentage as 0-1 (or -1 … 1 for ±%). */
  protected pct(k: string, d = 0): number {
    return this.n(k, d * 100) / 100
  }
  protected ms(k: string, d = 0): number {
    return (this.n(k, d * 1000) / 1000) * this.fs
  }
  protected wave(k = 'WAVE'): Wave {
    const w = this.s(k, 'Sine').toLowerCase()
    return w.startsWith('tri') ? 'tri' : w.startsWith('sq') ? 'square' : 'sine'
  }
  /** HPF and LPF of the type ("THRU": off). The CL5's CHORUS, FLANGE, HQ.PITCH, TREMOLO and AUTO PAN have none; the DM7's and the X32's do. */
  protected cuts(f: CutFilters): void {
    f.set(this.n('HPF', 0) || undefined, this.n('LPF', 0) || undefined)
  }
  protected eq3(e: Eq3): void {
    e.set({ lsF: this.n('LSH F', 100), lsG: this.n('LSH G'), eqF: this.n('EQ F', 1000), eqG: this.n('EQ G'), eqQ: this.n('EQ Q', 1), hsF: this.n('HSH F', 8000), hsG: this.n('HSH G') })
  }
}

// ---------------------------------------------------------------------------
// Delays
// ---------------------------------------------------------------------------

/** A feedback delay: a line, its feedback gain through HI. RATIO. */
class FbDelay {
  d: FracDelay
  damp: HiDamp
  time = 0
  fb = 0
  constructor(fs: number, maxSec: number) {
    this.d = new FracDelay(maxSec * fs)
    this.damp = new HiDamp(fs)
  }
  /** One sample in; returns the delayed sound (the line holds in + fb × out). */
  run(x: number): number {
    const y = this.d.read(this.time)
    this.d.write(x + this.damp.run(y) * this.fb)
    return y
  }
  reset(): void {
    this.d.clear()
    this.damp.reset()
  }
}

/** MONO DELAY: one input, the delay on both outputs. */
class MonoDelay extends FxBase {
  private dl = new FbDelay(this.fs, 2.75)
  private cut = new CutFilters(this.fs)
  protected setup(): void {
    this.dl.time = Math.max(0, this.ms('DELAY') - 1)
    this.dl.fb = this.pct('FB. GAIN')
    this.dl.damp.ratio = this.n('HI. RATIO', 1)
    this.cuts(this.cut)
    this.tail = this.n('DELAY') / 1000 + 0.1
  }
  protected render(inL: Float32Array, _inR: Float32Array, outL: Float32Array, outR: Float32Array, frames: number): void {
    for (let i = 0; i < frames; i++) outL[i] = outR[i] = this.cut.run(this.dl.run(inL[i]))
  }
  reset(): void {
    this.dl.reset()
    this.cut.reset()
  }
}

/** STEREO DELAY: L and R each with their own time and feedback. */
class StereoDelay extends FxBase {
  private l = new FbDelay(this.fs, 1.36)
  private r = new FbDelay(this.fs, 1.36)
  private cl = new CutFilters(this.fs)
  private cr = new CutFilters(this.fs)
  protected setup(): void {
    this.l.time = Math.max(0, this.ms('DELAY L') - 1)
    this.r.time = Math.max(0, this.ms('DELAY R') - 1)
    this.l.fb = this.pct('FB. G L')
    this.r.fb = this.pct('FB. G R')
    this.l.damp.ratio = this.r.damp.ratio = this.n('HI. RATIO', 1)
    this.cuts(this.cl)
    this.cuts(this.cr)
    this.tail = Math.max(this.n('DELAY L'), this.n('DELAY R')) / 1000 + 0.1
  }
  protected render(inL: Float32Array, inR: Float32Array, outL: Float32Array, outR: Float32Array, frames: number): void {
    for (let i = 0; i < frames; i++) {
      outL[i] = this.cl.run(this.l.run(inL[i]))
      outR[i] = this.cr.run(this.r.run(inR[i]))
    }
  }
  reset(): void {
    this.l.reset()
    this.r.reset()
    this.cl.reset()
    this.cr.reset()
  }
}

/** A modulated feedback delay (MOD.DELAY and the delay of DIST->DELAY): the LFO moves the time by DEPTH. */
class ModDelayCore {
  d: FracDelay
  damp: HiDamp
  lfo: Lfo
  time = 0
  fb = 0
  depth = 0
  constructor(fs: number, maxSec: number) {
    this.d = new FracDelay(maxSec * fs + 0.02 * fs)
    this.damp = new HiDamp(fs)
    this.lfo = new Lfo(fs)
  }
  run(x: number, offset = 0): number {
    const y = this.d.read(this.time + this.depth * (1 + this.lfo.peek(offset)))
    this.d.write(x + this.damp.run(y) * this.fb)
    return y
  }
  reset(): void {
    this.d.clear()
    this.damp.reset()
  }
}

class ModDelay extends FxBase {
  private core = new ModDelayCore(this.fs, 2.73)
  private r = new FracDelay(0.03 * this.fs)
  private cut = new CutFilters(this.fs)
  protected setup(): void {
    const c = this.core
    c.time = Math.max(0, this.ms('DELAY') - 1)
    c.fb = this.pct('FB. GAIN')
    c.damp.ratio = this.n('HI. RATIO', 1)
    c.lfo.setFreq(this.n('FREQ.', 1))
    c.lfo.wave = this.wave()
    // DEPTH 100 %: the time swings by ±5 ms
    c.depth = this.pct('DEPTH') * 0.005 * this.fs
    this.cuts(this.cut)
    this.tail = this.n('DELAY') / 1000 + 0.1
  }
  protected render(inL: Float32Array, _inR: Float32Array, outL: Float32Array, outR: Float32Array, frames: number): void {
    const c = this.core
    for (let i = 0; i < frames; i++) {
      const y = this.cut.run(c.run(inL[i]))
      c.lfo.next()
      outL[i] = y
      // R a little later: a stereo image from one input
      this.r.write(y)
      outR[i] = this.r.read(0.011 * this.fs)
    }
  }
  reset(): void {
    this.core.reset()
    this.r.clear()
    this.cut.reset()
  }
}

/** DELAY LCR: taps L, C and R with their levels; the FB. DLY tap feeds back with FB. GAIN. */
class DelayLcr extends FxBase {
  private d = new FracDelay(2.75 * this.fs)
  private damp = new HiDamp(this.fs)
  private cut = new CutFilters(this.fs)
  private cutR = new CutFilters(this.fs)
  private t = [0, 0, 0, 0]
  private g = [0, 0, 0]
  private fb = 0
  protected setup(): void {
    this.t = ['DELAY L', 'DELAY C', 'DELAY R', 'FB. DLY'].map((k) => Math.max(0, this.ms(k) - 1))
    this.g = ['LEVEL L', 'LEVEL C', 'LEVEL R'].map((k) => this.pct(k))
    this.fb = this.pct('FB. GAIN')
    this.damp.ratio = this.n('HI. RATIO', 1)
    this.cuts(this.cut)
    this.cuts(this.cutR)
    this.tail = Math.max(...['DELAY L', 'DELAY C', 'DELAY R', 'FB. DLY'].map((k) => this.n(k))) / 1000 + 0.1
  }
  protected render(inL: Float32Array, _inR: Float32Array, outL: Float32Array, outR: Float32Array, frames: number): void {
    const [tl, tc, tr, tf] = this.t
    const [gl, gc, gr] = this.g
    for (let i = 0; i < frames; i++) {
      const c = this.d.read(tc) * gc * Math.SQRT1_2
      const l = this.cut.run(this.d.read(tl) * gl + c)
      outL[i] = l
      outR[i] = this.cutR.run(this.d.read(tr) * gr + c)
      this.d.write(inL[i] + this.damp.run(this.d.read(tf)) * this.fb)
    }
  }
  reset(): void {
    this.d.clear()
    this.damp.reset()
    this.cut.reset()
    this.cutR.reset()
  }
}

/** ECHO: a stereo delay whose feedback taps cross over (L->R FBG, R->L FBG). */
class Echo extends FxBase {
  private l = new FracDelay(1.36 * this.fs)
  private r = new FracDelay(1.36 * this.fs)
  private dl = new HiDamp(this.fs)
  private dr = new HiDamp(this.fs)
  private cl = new CutFilters(this.fs)
  private cr = new CutFilters(this.fs)
  private t = [0, 0, 0, 0]
  private g = [0, 0, 0, 0]
  protected setup(): void {
    this.t = ['DELAY L', 'DELAY R', 'FB.DLY L', 'FB.DLY R'].map((k) => Math.max(0, this.ms(k) - 1))
    this.g = ['FB. G L', 'FB. G R', 'L->R FBG', 'R->L FBG'].map((k) => this.pct(k))
    this.dl.ratio = this.dr.ratio = this.n('HI. RATIO', 1)
    this.cuts(this.cl)
    this.cuts(this.cr)
    this.tail = Math.max(...['DELAY L', 'DELAY R', 'FB.DLY L', 'FB.DLY R'].map((k) => this.n(k))) / 1000 + 0.1
  }
  protected render(inL: Float32Array, inR: Float32Array, outL: Float32Array, outR: Float32Array, frames: number): void {
    const [tl, tr, tfl, tfr] = this.t
    const [gl, gr, lr, rl] = this.g
    for (let i = 0; i < frames; i++) {
      const fl = this.dl.run(this.l.read(tfl))
      const fr = this.dr.run(this.r.read(tfr))
      outL[i] = this.cl.run(this.l.read(tl))
      outR[i] = this.cr.run(this.r.read(tr))
      this.l.write(inL[i] + fl * gl + fr * rl)
      this.r.write(inR[i] + fr * gr + fl * lr)
    }
  }
  reset(): void {
    this.l.clear()
    this.r.clear()
    this.dl.reset()
    this.dr.reset()
    this.cl.reset()
    this.cr.reset()
  }
}

// ---------------------------------------------------------------------------
// Modulation
// ---------------------------------------------------------------------------

/** CHORUS (also inside REV+/->CHORUS): two modulated voices per side, PM DEPTH moves the time, AM DEPTH the level. */
class ChorusCore {
  private dl: FracDelay
  private dr: FracDelay
  lfo: Lfo
  base = 0
  pm = 0
  am = 0
  constructor(fs: number) {
    this.dl = new FracDelay(0.52 * fs)
    this.dr = new FracDelay(0.52 * fs)
    this.lfo = new Lfo(fs)
  }
  set(fs: number, freq: number, wave: Wave, modDlyMs: number, pm: number, am: number): void {
    this.lfo.setFreq(freq)
    this.lfo.wave = wave
    // a chorus needs some delay: at least 5 ms under the sweep
    this.base = Math.max(0.005 * fs, (modDlyMs / 1000) * fs)
    this.pm = pm * 0.004 * fs
    this.am = am * 0.5
  }
  run(l: number, r: number, out: [number, number]): void {
    this.dl.write(l)
    this.dr.write(r)
    const a = this.lfo.peek(0)
    const b = this.lfo.peek(0.25)
    const c = this.lfo.peek(0.5)
    const d = this.lfo.peek(0.75)
    this.lfo.next()
    const v1 = this.dl.read(this.base + this.pm * (1 + a)) * (1 - this.am * (1 + a) * 0.5)
    const v2 = this.dl.read(this.base * 1.3 + this.pm * (1 + c)) * (1 - this.am * (1 + c) * 0.5)
    const v3 = this.dr.read(this.base + this.pm * (1 + b)) * (1 - this.am * (1 + b) * 0.5)
    const v4 = this.dr.read(this.base * 1.3 + this.pm * (1 + d)) * (1 - this.am * (1 + d) * 0.5)
    out[0] = (v1 + v2) * 0.7
    out[1] = (v3 + v4) * 0.7
  }
  reset(): void {
    this.dl.clear()
    this.dr.clear()
  }
}

class Chorus extends FxBase {
  private core = new ChorusCore(this.fs)
  private el = new Eq3(this.fs)
  private er = new Eq3(this.fs)
  private cl = new CutFilters(this.fs)
  private cr = new CutFilters(this.fs)
  private o: [number, number] = [0, 0]
  protected setup(): void {
    this.core.set(this.fs, this.n('FREQ.', 1), this.wave(), this.n('MOD. DLY'), this.pct('PM DEPTH'), this.pct('AM DEPTH'))
    this.eq3(this.el)
    this.eq3(this.er)
    this.cuts(this.cl)
    this.cuts(this.cr)
    this.tail = 0.6
  }
  protected render(inL: Float32Array, inR: Float32Array, outL: Float32Array, outR: Float32Array, frames: number): void {
    for (let i = 0; i < frames; i++) {
      this.core.run(inL[i], inR[i], this.o)
      outL[i] = this.cl.run(this.el.run(this.o[0]))
      outR[i] = this.cr.run(this.er.run(this.o[1]))
    }
  }
  reset(): void {
    this.core.reset()
    this.el.reset()
    this.er.reset()
    this.cl.reset()
    this.cr.reset()
  }
}

/** FLANGE: a short swept delay with feedback, L and R a quarter cycle apart. */
class FlangeCore {
  private dl: FracDelay
  private dr: FracDelay
  lfo: Lfo
  base = 0
  depth = 0
  fb = 0
  private yl = 0
  private yr = 0
  constructor(fs: number) {
    this.dl = new FracDelay(0.52 * fs)
    this.dr = new FracDelay(0.52 * fs)
    this.lfo = new Lfo(fs)
  }
  set(fs: number, freq: number, wave: Wave, modDlyMs: number, depth: number, fb: number): void {
    this.lfo.setFreq(freq)
    this.lfo.wave = wave
    this.base = Math.max(0.0005 * fs, (modDlyMs / 1000) * fs)
    // DEPTH 100 %: the delay sweeps over 4 ms
    this.depth = depth * 0.002 * fs
    this.fb = Math.max(-0.95, Math.min(0.95, fb))
  }
  /** env (0-1) replaces the LFO for DYNA.FLANGE when given. */
  run(l: number, r: number, out: [number, number], env = -1): void {
    const a = env >= 0 ? env * 2 - 1 : this.lfo.peek(0)
    const b = env >= 0 ? a : this.lfo.peek(0.25)
    if (env < 0) this.lfo.next()
    this.dl.write(l + this.yl * this.fb)
    this.dr.write(r + this.yr * this.fb)
    this.yl = this.dl.read(this.base + this.depth * (1 + a))
    this.yr = this.dr.read(this.base + this.depth * (1 + b))
    // the comb: input and swept copy together
    out[0] = (l + this.yl) * 0.5
    out[1] = (r + this.yr) * 0.5
  }
  reset(): void {
    this.dl.clear()
    this.dr.clear()
    this.yl = this.yr = 0
  }
}

class Flange extends FxBase {
  private core = new FlangeCore(this.fs)
  private el = new Eq3(this.fs)
  private er = new Eq3(this.fs)
  private cl = new CutFilters(this.fs)
  private cr = new CutFilters(this.fs)
  private o: [number, number] = [0, 0]
  protected setup(): void {
    this.core.set(this.fs, this.n('FREQ.', 1), this.wave(), this.n('MOD. DLY'), this.pct('DEPTH'), this.pct('FB. GAIN'))
    this.eq3(this.el)
    this.eq3(this.er)
    this.cuts(this.cl)
    this.cuts(this.cr)
    this.tail = 0.6
  }
  protected render(inL: Float32Array, inR: Float32Array, outL: Float32Array, outR: Float32Array, frames: number): void {
    for (let i = 0; i < frames; i++) {
      this.core.run(inL[i], inR[i], this.o)
      outL[i] = this.cl.run(this.el.run(this.o[0]))
      outR[i] = this.cr.run(this.er.run(this.o[1]))
    }
  }
  reset(): void {
    this.core.reset()
    this.el.reset()
    this.er.reset()
    this.cl.reset()
    this.cr.reset()
  }
}

/** SYMPHONIC: three voices per side, deeper and slower than the chorus. */
class SymphonicCore {
  private dl: FracDelay
  private dr: FracDelay
  lfo: Lfo
  base = 0
  depth = 0
  constructor(fs: number) {
    this.dl = new FracDelay(0.53 * fs)
    this.dr = new FracDelay(0.53 * fs)
    this.lfo = new Lfo(fs)
  }
  set(fs: number, freq: number, wave: Wave, modDlyMs: number, depth: number): void {
    this.lfo.setFreq(freq)
    this.lfo.wave = wave
    this.base = Math.max(0.007 * fs, (modDlyMs / 1000) * fs)
    this.depth = depth * 0.006 * fs
  }
  run(l: number, r: number, out: [number, number]): void {
    this.dl.write(l)
    this.dr.write(r)
    let sl = 0
    let sr = 0
    for (let v = 0; v < 3; v++) {
      sl += this.dl.read(this.base * (1 + 0.21 * v) + this.depth * (1 + this.lfo.peek(v / 3)))
      sr += this.dr.read(this.base * (1 + 0.17 * v) + this.depth * (1 + this.lfo.peek(v / 3 + 1 / 6)))
    }
    this.lfo.next()
    out[0] = sl * 0.5
    out[1] = sr * 0.5
  }
  reset(): void {
    this.dl.clear()
    this.dr.clear()
  }
}

class Symphonic extends FxBase {
  private core = new SymphonicCore(this.fs)
  private el = new Eq3(this.fs)
  private er = new Eq3(this.fs)
  private o: [number, number] = [0, 0]
  protected setup(): void {
    this.core.set(this.fs, this.n('FREQ.', 1), this.wave(), this.n('MOD. DLY'), this.pct('DEPTH'))
    this.eq3(this.el)
    this.eq3(this.er)
    this.tail = 0.6
  }
  protected render(inL: Float32Array, inR: Float32Array, outL: Float32Array, outR: Float32Array, frames: number): void {
    for (let i = 0; i < frames; i++) {
      this.core.run(inL[i], inR[i], this.o)
      outL[i] = this.el.run(this.o[0])
      outR[i] = this.er.run(this.o[1])
    }
  }
  reset(): void {
    this.core.reset()
    this.el.reset()
    this.er.reset()
  }
}

/** PHASER: STAGE first-order all-passes swept between OFFSET and OFFSET + DEPTH, with feedback. */
class PhaserCore {
  stages = 4
  private zl = new Float64Array(16)
  private zr = new Float64Array(16)
  private yl = 0
  private yr = 0
  fb = 0
  lo = 0
  span = 0
  phase = 0
  lfo: Lfo
  private readonly fs: number
  constructor(fs: number) {
    this.fs = fs
    this.lfo = new Lfo(fs)
  }
  /** OFFSET 0-100 → lowest sweep frequency 100 Hz … 4 kHz; DEPTH spreads it up to 4 octaves. */
  set(offset: number, depth: number, fb: number, stages: number, phaseDeg: number): void {
    this.lo = 100 * Math.pow(40, offset / 100)
    this.span = depth * 4
    this.fb = Math.max(-0.95, Math.min(0.95, fb))
    this.stages = Math.min(16, Math.max(2, stages))
    this.phase = phaseDeg / 360
  }
  private coef(m: number): number {
    const f = Math.min(this.fs * 0.45, this.lo * Math.pow(2, this.span * m))
    const t = Math.tan((Math.PI * f) / this.fs)
    return (t - 1) / (t + 1)
  }
  private chain(x: number, z: Float64Array, a: number): number {
    for (let k = 0; k < this.stages; k++) {
      const y = a * x + z[k]
      z[k] = x - a * y
      x = y
    }
    return x
  }
  /** m: sweep position 0-1 for L (R from PHASE); -1 to use the LFO. */
  run(l: number, r: number, out: [number, number], m = -1): void {
    const ml = m >= 0 ? m : (1 + this.lfo.peek(0)) / 2
    const mr = m >= 0 ? m : (1 + this.lfo.peek(this.phase)) / 2
    if (m < 0) this.lfo.next()
    this.yl = this.chain(l + this.yl * this.fb, this.zl, this.coef(ml))
    this.yr = this.chain(r + this.yr * this.fb, this.zr, this.coef(mr))
    out[0] = (l + this.yl) * 0.5
    out[1] = (r + this.yr) * 0.5
  }
  reset(): void {
    this.zl.fill(0)
    this.zr.fill(0)
    this.yl = this.yr = 0
  }
}

class Phaser extends FxBase {
  private core = new PhaserCore(this.fs)
  private el = new Eq3(this.fs)
  private er = new Eq3(this.fs)
  private o: [number, number] = [0, 0]
  protected setup(): void {
    this.core.lfo.setFreq(this.n('FREQ.', 1))
    this.core.set(this.n('OFFSET'), this.pct('DEPTH'), this.pct('FB. GAIN'), Number(this.s('STAGE', '4')) || this.n('STAGE', 4), this.n('PHASE'))
    this.el.set({ lsF: this.n('LSH F', 100), lsG: this.n('LSH G'), hsF: this.n('HSH F', 8000), hsG: this.n('HSH G') })
    this.er.set({ lsF: this.n('LSH F', 100), lsG: this.n('LSH G'), hsF: this.n('HSH F', 8000), hsG: this.n('HSH G') })
    this.tail = 0.2
  }
  protected render(inL: Float32Array, inR: Float32Array, outL: Float32Array, outR: Float32Array, frames: number): void {
    for (let i = 0; i < frames; i++) {
      this.core.run(inL[i], inR[i], this.o)
      outL[i] = this.el.run(this.o[0])
      outR[i] = this.er.run(this.o[1])
    }
  }
  reset(): void {
    this.core.reset()
    this.el.reset()
    this.er.reset()
  }
}

/** The input level as a 0-1 sweep (DYNA. types): SENSE, DIR. UP/DOWN, DECAY; SOURCE MIDI: never moves. */
class DynaSweep {
  env: Envelope
  sense = 0
  down = false
  midi = false
  offset = 0
  constructor(fs: number) {
    this.env = new Envelope(fs)
  }
  run(l: number, r: number): number {
    const e = this.midi ? 0 : this.env.run((l + r) * 0.5)
    // SENSE 100: -40 dBFS already sweeps all the way
    const m = Math.min(1, e * this.sense * 1)
    const v = this.offset + (1 - this.offset) * m
    return this.down ? 1 - v : v
  }
}

class DynaFlange extends FxBase {
  private core = new FlangeCore(this.fs)
  private sw = new DynaSweep(this.fs)
  private el = new Eq3(this.fs)
  private er = new Eq3(this.fs)
  private o: [number, number] = [0, 0]
  protected setup(): void {
    this.core.set(this.fs, 0, 'sine', 0.5, 1, this.pct('FB.GAIN'))
    sweepSetup(this, this.sw)
    this.eq3(this.el)
    this.eq3(this.er)
    this.tail = 0.2
  }
  protected render(inL: Float32Array, inR: Float32Array, outL: Float32Array, outR: Float32Array, frames: number): void {
    for (let i = 0; i < frames; i++) {
      this.core.run(inL[i], inR[i], this.o, this.sw.run(inL[i], inR[i]))
      outL[i] = this.el.run(this.o[0])
      outR[i] = this.er.run(this.o[1])
    }
  }
  reset(): void {
    this.core.reset()
    this.el.reset()
    this.er.reset()
  }
  /** For sweepSetup. */
  param(k: string): number | string | undefined {
    return this.p[k]
  }
}

class DynaPhaser extends FxBase {
  private core = new PhaserCore(this.fs)
  private sw = new DynaSweep(this.fs)
  private el = new Eq3(this.fs)
  private er = new Eq3(this.fs)
  private o: [number, number] = [0, 0]
  protected setup(): void {
    this.core.set(0, 1, this.pct('FB.GAIN'), Number(this.s('STAGE', '4')) || this.n('STAGE', 4), 0)
    sweepSetup(this, this.sw)
    this.el.set({ lsF: this.n('LSH F', 100), lsG: this.n('LSH G'), hsF: this.n('HSH F', 8000), hsG: this.n('HSH G') })
    this.er.set({ lsF: this.n('LSH F', 100), lsG: this.n('LSH G'), hsF: this.n('HSH F', 8000), hsG: this.n('HSH G') })
    this.tail = 0.2
  }
  protected render(inL: Float32Array, inR: Float32Array, outL: Float32Array, outR: Float32Array, frames: number): void {
    for (let i = 0; i < frames; i++) {
      this.core.run(inL[i], inR[i], this.o, this.sw.run(inL[i], inR[i]))
      outL[i] = this.el.run(this.o[0])
      outR[i] = this.er.run(this.o[1])
    }
  }
  reset(): void {
    this.core.reset()
    this.el.reset()
    this.er.reset()
  }
  param(k: string): number | string | undefined {
    return this.p[k]
  }
}

function sweepSetup(fx: { param(k: string): number | string | undefined }, sw: DynaSweep): void {
  const num = (k: string, d: number) => {
    const v = fx.param(k)
    return typeof v === 'number' ? v : d
  }
  sw.sense = Math.pow(10, (num('SENSE', 50) / 100) * 2) // SENSE 0-100: ×1 … ×100 on the input level
  sw.down = fx.param('DIR.') === 'DOWN'
  sw.midi = fx.param('SOURCE') === 'MIDI'
  sw.offset = num('OFFSET', 0) / 100
  sw.env.setDecay(num('DECAY', 200) / 1000)
}

/** TREMOLO: the level follows the LFO by DEPTH; PHASE (the DM7's): R that many degrees after L. */
class Tremolo extends FxBase {
  private lfo = new Lfo(this.fs)
  private depth = 0
  private phase = 0
  private el = new Eq3(this.fs)
  private er = new Eq3(this.fs)
  private cl = new CutFilters(this.fs)
  private cr = new CutFilters(this.fs)
  protected setup(): void {
    this.lfo.setFreq(this.n('FREQ.', 4))
    this.lfo.wave = this.wave()
    this.depth = this.pct('DEPTH')
    this.phase = this.n('PHASE') / 360
    this.eq3(this.el)
    this.eq3(this.er)
    this.cuts(this.cl)
    this.cuts(this.cr)
  }
  protected render(inL: Float32Array, inR: Float32Array, outL: Float32Array, outR: Float32Array, frames: number): void {
    for (let i = 0; i < frames; i++) {
      const r = this.phase ? this.lfo.peek(this.phase) : 0
      const l = this.lfo.next()
      const g = 1 - this.depth * (1 - l) * 0.5
      const h = this.phase ? 1 - this.depth * (1 - r) * 0.5 : g
      outL[i] = this.cl.run(this.el.run(inL[i] * g))
      outR[i] = this.cr.run(this.er.run(inR[i] * h))
    }
  }
  reset(): void {
    this.el.reset()
    this.er.reset()
    this.cl.reset()
    this.cr.reset()
  }
}

/** AUTO PAN core: the image moves by the LFO (DIR.: L<->R, one way, or turning around the listener to the left or right). */
class PanCore {
  lfo: Lfo
  depth = 0
  dir = 'L<->R'
  /** How far the right side runs after the left, of a cycle: 0 both follow one position (the DM7's PHASE 90). */
  late = 0
  constructor(fs: number) {
    this.lfo = new Lfo(fs)
  }
  private at(offset: number): number {
    if (this.dir === 'L->R' || this.dir === 'L<-R') {
      const ph = this.lfo.phase + offset
      const x = (ph - Math.floor(ph)) * 2 - 1
      return this.dir === 'L->R' ? x : -x
    }
    // front, right, back, left; Turn L the other way round
    return this.dir === 'Turn L' ? -this.lfo.peek(offset) : this.lfo.peek(offset)
  }
  run(l: number, r: number, out: [number, number]): void {
    const ph = this.lfo.phase
    const pos = this.at(0) * this.depth
    const other = this.late ? this.at(this.late) * this.depth : pos
    this.lfo.next()
    // equal power, -1 = left
    const m = (l + r) * 0.5
    let gl = Math.cos(((pos + 1) * Math.PI) / 4)
    let gr = Math.sin(((other + 1) * Math.PI) / 4)
    if (this.dir === 'Turn L' || this.dir === 'Turn R') {
      // turning: the far side also goes quiet (behind the listener)
      const back = 1 - 0.5 * this.depth * (1 - Math.cos(TAU * ph)) * 0.5
      gl *= back
      gr *= back
    }
    out[0] = m * gl * Math.SQRT2
    out[1] = m * gr * Math.SQRT2
  }
}

class AutoPan extends FxBase {
  private core = new PanCore(this.fs)
  private el = new Eq3(this.fs)
  private er = new Eq3(this.fs)
  private cl = new CutFilters(this.fs)
  private cr = new CutFilters(this.fs)
  private o: [number, number] = [0, 0]
  protected setup(): void {
    this.core.lfo.setFreq(this.n('FREQ.', 1))
    this.core.lfo.wave = this.wave()
    this.core.depth = this.pct('DEPTH')
    this.core.dir = this.s('DIR.', 'L<->R')
    this.core.late = (this.n('PHASE', 90) - 90) / 360
    this.eq3(this.el)
    this.eq3(this.er)
    this.cuts(this.cl)
    this.cuts(this.cr)
  }
  protected render(inL: Float32Array, inR: Float32Array, outL: Float32Array, outR: Float32Array, frames: number): void {
    for (let i = 0; i < frames; i++) {
      this.core.run(inL[i], inR[i], this.o)
      outL[i] = this.cl.run(this.el.run(this.o[0]))
      outR[i] = this.cr.run(this.er.run(this.o[1]))
    }
  }
  reset(): void {
    this.el.reset()
    this.er.reset()
    this.cl.reset()
    this.cr.reset()
  }
}

/** ROTARY: a rotary speaker; the horn (highs) and drum (lows) turn at SLOW or FAST, ACCEL sets how fast they get there. */
class Rotary extends FxBase {
  private split = new Biquad(this.fs)
  private hornD = new FracDelay(0.01 * this.fs)
  private hornPh = 0
  private drumPh = 0
  private speed = 0
  private target = 0
  private accel = 0
  private drive = 0
  private low = 1
  private high = 1
  /** DISTANCE (the X32's) 0-100: a microphone close by hears each turn deeper; 50 as the CL5's. */
  private near = 1
  protected setup(): void {
    this.split.set('lpf', 800)
    this.near = 1.5 - this.n('DISTANCE', 50) / 100
    const stop = this.s('ROTATE', 'START') === 'STOP'
    this.target = stop ? 0 : this.s('SPEED', 'SLOW') === 'FAST' ? this.n('FAST', 6) : this.n('SLOW', 0.7)
    // ACCEL 0-10: 0 slow (about 5 s), 10 almost at once
    this.accel = 1 / Math.max(1, (5 / (1 + this.n('ACCEL', 5))) * this.fs)
    this.drive = this.n('DRIVE') / 100
    this.low = this.n('LOW', 100) / 100
    this.high = this.n('HIGH', 100) / 100
  }
  protected render(inL: Float32Array, _inR: Float32Array, outL: Float32Array, outR: Float32Array, frames: number): void {
    for (let i = 0; i < frames; i++) {
      this.speed += (this.target - this.speed) * this.accel * 50
      let x = inL[i]
      if (this.drive > 0) x = shape('OVD1', x * (1 + 9 * this.drive)) / (1 + this.drive)
      const lo = this.split.run(x)
      const hi = x - lo
      this.hornPh += this.speed / this.fs
      this.drumPh += (this.speed * 0.85) / this.fs
      if (this.hornPh >= 1) this.hornPh -= 1
      if (this.drumPh >= 1) this.drumPh -= 1
      const hs = Math.sin(TAU * this.hornPh)
      const ds = Math.sin(TAU * this.drumPh)
      // the horn: Doppler (a moving delay) and level; the drum: level
      this.hornD.write(hi)
      const h = this.hornD.read(0.002 * this.fs * (1 + hs)) * this.high
      const d = lo * this.low
      const a = 0.6 * this.near * hs
      const b = 0.3 * this.near * ds
      outL[i] = h * (1 + a) * 0.6 + d * (1 + b) * 0.7
      outR[i] = h * (1 - a) * 0.6 + d * (1 - b) * 0.7
    }
  }
  reset(): void {
    this.split.reset()
    this.hornD.clear()
  }
}

/** RING MOD.: the input times an oscillator (its frequency swept by the FM LFO), or times itself (SELF). */
class RingMod extends FxBase {
  private ph = 0
  private freq = 0
  private fm = new Lfo(this.fs)
  private fmDepth = 0
  private self = false
  protected setup(): void {
    this.self = this.s('SOURCE', 'OSC') === 'SELF'
    this.freq = this.n('OSC FREQ', 440)
    this.fm.setFreq(this.n('FM FREQ.', 1))
    this.fmDepth = this.pct('FM DEPTH')
  }
  protected render(inL: Float32Array, inR: Float32Array, outL: Float32Array, outR: Float32Array, frames: number): void {
    for (let i = 0; i < frames; i++) {
      if (this.self) {
        const m = (inL[i] + inR[i]) * 0.5
        outL[i] = inL[i] * m * 4
        outR[i] = inR[i] * m * 4
        continue
      }
      const f = this.freq * (1 + this.fmDepth * this.fm.next())
      this.ph += f / this.fs
      if (this.ph >= 1) this.ph -= Math.floor(this.ph)
      const o = Math.sin(TAU * this.ph)
      outL[i] = inL[i] * o
      outR[i] = inR[i] * o
    }
  }
  reset(): void {
    this.ph = 0
  }
}

/** A resonant filter whose frequency moves (MOD.FILTER, DYNA.FILTER): TYPE, OFFSET, RESO., LEVEL. */
class SweptFilter {
  private fl: Biquad
  private fr: Biquad
  type: BiquadType = 'lpf'
  q = 0.7
  level = 1
  private last = -1
  private lastR = -1
  constructor(fs: number) {
    this.fl = new Biquad(fs)
    this.fr = new Biquad(fs)
  }
  /** m, mr: sweep positions 0-1 (40 Hz … 12 kHz). */
  run(l: number, r: number, m: number, mr: number, out: [number, number]): void {
    // coefficients only when the position has moved noticeably
    if (Math.abs(m - this.last) > 0.002) {
      this.fl.set(this.type, 40 * Math.pow(300, m), this.q)
      this.last = m
    }
    if (Math.abs(mr - this.lastR) > 0.002) {
      this.fr.set(this.type, 40 * Math.pow(300, mr), this.q)
      this.lastR = mr
    }
    out[0] = this.fl.run(l) * this.level
    out[1] = this.fr.run(r) * this.level
  }
  reset(): void {
    this.fl.reset()
    this.fr.reset()
    this.last = this.lastR = -1
  }
}

function filterType(t: string): BiquadType {
  return t === 'HPF' ? 'hpf' : t === 'BPF' ? 'bpf' : 'lpf'
}

class ModFilter extends FxBase {
  private f = new SweptFilter(this.fs)
  private lfo = new Lfo(this.fs)
  private depth = 0
  private offset = 0
  private phase = 0
  private o: [number, number] = [0, 0]
  protected setup(): void {
    this.lfo.setFreq(this.n('FREQ.', 1))
    this.depth = this.pct('DEPTH')
    this.offset = this.n('OFFSET', 50) / 100
    this.phase = this.n('PHASE') / 360
    this.f.type = filterType(this.s('TYPE', 'LPF'))
    // RESO. 0-20: Q 0.7 … 12
    this.f.q = 0.7 + this.n('RESO.') * 0.57
    this.f.level = this.n('LEVEL', 100) / 100
    this.tail = 0.1
  }
  protected render(inL: Float32Array, inR: Float32Array, outL: Float32Array, outR: Float32Array, frames: number): void {
    for (let i = 0; i < frames; i++) {
      const m = Math.min(1, Math.max(0, this.offset + this.depth * 0.5 * this.lfo.peek(0)))
      const mr = Math.min(1, Math.max(0, this.offset + this.depth * 0.5 * this.lfo.peek(this.phase)))
      this.lfo.next()
      this.f.run(inL[i], inR[i], m, mr, this.o)
      outL[i] = this.o[0]
      outR[i] = this.o[1]
    }
  }
  reset(): void {
    this.f.reset()
  }
}

class DynaFilter extends FxBase {
  private f = new SweptFilter(this.fs)
  private sw = new DynaSweep(this.fs)
  private o: [number, number] = [0, 0]
  protected setup(): void {
    sweepSetup(this, this.sw)
    this.f.type = filterType(this.s('TYPE', 'LPF'))
    this.f.q = 0.7 + this.n('RESO.') * 0.57
    this.f.level = this.n('LEVEL', 100) / 100
    this.tail = 0.1
  }
  protected render(inL: Float32Array, inR: Float32Array, outL: Float32Array, outR: Float32Array, frames: number): void {
    for (let i = 0; i < frames; i++) {
      const m = this.sw.run(inL[i], inR[i])
      this.f.run(inL[i], inR[i], m, m, this.o)
      outL[i] = this.o[0]
      outR[i] = this.o[1]
    }
  }
  reset(): void {
    this.f.reset()
  }
  param(k: string): number | string | undefined {
    return this.p[k]
  }
}

// ---------------------------------------------------------------------------
// Pitch
// ---------------------------------------------------------------------------

/** One pitch voice: shifter, then a feedback delay (DELAY, FB. GAIN). */
class PitchVoice {
  ps: PitchShift
  d: FracDelay
  time = 0
  fb = 0
  private y = 0
  constructor(fs: number) {
    this.ps = new PitchShift(fs)
    this.d = new FracDelay(1.01 * fs)
  }
  set(semis: number, cents: number): void {
    this.ps.ratio = Math.pow(2, (semis + cents / 100) / 12)
  }
  run(x: number): number {
    const v = this.ps.run(x + this.y * this.fb)
    this.d.write(v)
    this.y = this.time > 0 ? this.d.read(this.time) : v
    return this.y
  }
  reset(): void {
    this.ps.reset()
    this.d.clear()
    this.y = 0
  }
}

class HqPitch extends FxBase {
  private v = new PitchVoice(this.fs)
  private cut = new CutFilters(this.fs)
  protected setup(): void {
    this.v.set(this.n('PITCH'), this.n('FINE'))
    this.v.ps.precision(this.n('MODE', 1))
    this.cuts(this.cut)
    this.v.time = this.ms('DELAY')
    this.v.fb = Math.max(-0.95, Math.min(0.95, this.pct('FB. GAIN')))
    this.tail = this.n('DELAY') / 1000 + 0.1
  }
  protected render(inL: Float32Array, _inR: Float32Array, outL: Float32Array, outR: Float32Array, frames: number): void {
    for (let i = 0; i < frames; i++) outL[i] = outR[i] = this.cut.run(this.v.run(inL[i]))
  }
  reset(): void {
    this.v.reset()
    this.cut.reset()
  }
}

class DualPitch extends FxBase {
  private v1 = new PitchVoice(this.fs)
  private v2 = new PitchVoice(this.fs)
  private g = [0, 0, 0, 0]
  protected setup(): void {
    const voice = (v: PitchVoice, k: string) => {
      v.set(this.n('PITCH ' + k), this.n('FINE ' + k))
      v.ps.precision(this.n('MODE', 1))
      v.time = this.ms('DELAY ' + k)
      v.fb = Math.max(-0.95, Math.min(0.95, this.pct('FB. G ' + k)))
      const lvl = this.pct('LEVEL ' + k)
      const a = ((this.n('PAN ' + k) / 63 + 1) * Math.PI) / 4
      return [lvl * Math.cos(a), lvl * Math.sin(a)]
    }
    this.g = [...voice(this.v1, '1'), ...voice(this.v2, '2')]
    this.tail = Math.max(this.n('DELAY 1'), this.n('DELAY 2')) / 1000 + 0.1
  }
  protected render(inL: Float32Array, inR: Float32Array, outL: Float32Array, outR: Float32Array, frames: number): void {
    const [l1, r1, l2, r2] = this.g
    for (let i = 0; i < frames; i++) {
      const a = this.v1.run(inL[i])
      const b = this.v2.run(inR[i])
      outL[i] = a * l1 + b * l2
      outR[i] = a * r1 + b * r2
    }
  }
  reset(): void {
    this.v1.reset()
    this.v2.reset()
  }
}

// ---------------------------------------------------------------------------
// Early reflections, gate reverbs
// ---------------------------------------------------------------------------

/** Reflection patterns per TYPE: times (s at ROOMSIZE 1) and gains. */
const ER_PATTERNS: Record<string, [number, number][]> = {
  'S-Hall': erPattern(0.0061, 1.19, 0.9),
  'L-Hall': erPattern(0.0113, 1.22, 0.92),
  Random: erPattern(0.0049, 1.31, 0.85, 7),
  Revers: erPattern(0.0061, 1.19, 1.06),
  Plate: erPattern(0.0031, 1.12, 0.93),
  Spring: erPattern(0.0127, 1.05, 0.8),
  'Type-A': erPattern(0.004, 1.1, 1.0),
  'Type-B': erPattern(0.003, 1.08, 1.03),
  // the PM's Gate Reverb: C and D are the A and B of the CL5's REVERSE GATE
  'Type-C': erPattern(0.004, 1.1, 1.0),
  'Type-D': erPattern(0.003, 1.08, 1.03),
}

function erPattern(first: number, grow: number, fall: number, seed = 3): [number, number][] {
  const out: [number, number][] = []
  let t = first
  let g = 0.9
  let s = seed
  for (let k = 0; k < 19; k++) {
    s = (s * 1103515245 + 12345) >>> 0
    out.push([t, (k & 1 ? -g : g) * (0.8 + ((s >>> 8) % 100) / 500)])
    t = t * grow + 0.0007 * ((s >>> 4) % 5)
    g *= fall
  }
  return out
}

/** Early reflections: TYPE, ROOMSIZE, LIVENESS, INI. DLY, DIFF., DENSITY, ER NUM., FB GAIN, HI. RATIO, HPF, LPF. */
class ErCore {
  private d: FracDelay
  private ap: FracDelay[]
  private taps = new Float64Array(19)
  private gains = new Float64Array(19)
  private num = 19
  private pre = 0
  private fb = 0
  private diff = 0
  private damp: HiDamp
  /** LO. RATIO (the DM7's): how much of the lows feeds back. */
  private lo = 1
  private low = 0
  private y = 0
  private readonly fs: number
  constructor(fs: number) {
    this.fs = fs
    this.d = new FracDelay(1.4 * fs)
    this.ap = [new FracDelay(0.02 * fs), new FracDelay(0.02 * fs)]
    this.damp = new HiDamp(fs)
  }
  set(o: { type: string; size: number; liveness: number; preMs: number; diff: number; density: number; num: number; fb: number; hi: number; reverse?: boolean; attack?: number; spread?: number; lo?: number }): void {
    const pat = ER_PATTERNS[o.type] ?? ER_PATTERNS['S-Hall']
    this.num = Math.min(19, Math.max(1, Math.round(o.num)))
    // LIVENESS 0: the reflections die fast (dead room), 10: they stay
    const live = 0.6 + 0.04 * o.liveness
    const rev = o.type === 'Revers' || !!o.reverse
    // the X32's gated and reverse reverbs: SPREAD 0-100 crowds the reflections at the start or the end of the
    // envelope (50: as the pattern stands), ATTACK 0-30 lets them build up
    const last = pat[this.num - 1][0]
    const lean = Math.pow(4, (50 - (o.spread ?? 50)) / 50)
    const rise = (o.attack ?? 0) / 40
    for (let k = 0; k < 19; k++) {
      const at = last * Math.pow(pat[k][0] / last, lean)
      this.taps[k] = Math.min(1.35 * this.fs, (at * o.size * this.fs) / (0.5 + o.density))
      const env = rev ? Math.pow(live, this.num - 1 - k) : Math.pow(live, k)
      this.gains[k] = pat[k][1] * env * 0.6 * (rise > 0 ? Math.min(1, (0.05 + pat[k][0] / last) / rise) : 1)
    }
    this.pre = (o.preMs / 1000) * this.fs
    this.fb = Math.max(-0.9, Math.min(0.9, o.fb))
    this.diff = o.diff * 0.06
    this.damp.ratio = o.hi
    this.lo = o.lo ?? 1
  }
  run(x: number, out: [number, number]): void {
    let back = this.damp.run(this.y)
    if (this.lo < 1) {
      this.low += (back - this.low) * ((TAU * 300) / this.fs)
      back -= this.low * (1 - this.lo)
    }
    this.d.write(x + back * this.fb)
    let l = 0
    let r = 0
    for (let k = 0; k < this.num; k++) {
      const v = this.d.read(this.pre + this.taps[k]) * this.gains[k]
      if (k & 1) r += v
      else l += v
    }
    this.y = (l + r) * 0.5
    // DIFF.: an all-pass per side smears the reflections
    if (this.diff > 0) {
      l = allpass(this.ap[0], l, this.diff, 0.0071 * this.fs)
      r = allpass(this.ap[1], r, this.diff, 0.0093 * this.fs)
    }
    out[0] = l
    out[1] = r
  }
  maxTail(): number {
    let t = 0
    for (let k = 0; k < this.num; k++) t = Math.max(t, this.taps[k])
    return (this.pre + t) / this.fs
  }
  reset(): void {
    this.d.clear()
    this.ap[0].clear()
    this.ap[1].clear()
    this.y = 0
    this.low = 0
  }
}

function allpass(d: FracDelay, x: number, g: number, n: number): number {
  const b = d.read(n)
  const v = x + b * g
  d.write(v)
  return b - v * g
}

/** EARLY REF., GATE REVERB, REVERSE GATE (whose reflections grow). */
class EarlyRef extends FxBase {
  private er = new ErCore(this.fs)
  /** The X32's HiSv Freq/Gain: a high shelf before the reflections. */
  private shelf = new Biquad(this.fs)
  private readonly reverse: boolean
  constructor(fs: number, reverse = false) {
    super(fs)
    this.reverse = reverse
  }
  private cl = new CutFilters(this.fs)
  private cr = new CutFilters(this.fs)
  private o: [number, number] = [0, 0]
  protected setup(): void {
    this.er.set({
      type: this.s('TYPE', 'S-Hall'),
      size: this.n('ROOMSIZE', 2),
      liveness: this.n('LIVENESS', 5),
      preMs: this.n('INI. DLY'),
      diff: this.n('DIFF.', 10),
      density: this.pct('DENSITY', 1),
      num: this.n('ER NUM.', 19),
      fb: this.pct('FB GAIN'),
      hi: this.n('HI. RATIO', 1),
      reverse: this.reverse,
      attack: this.n('ATTACK'),
      spread: this.n('SPREAD', 50),
      lo: this.n('LO. RATIO', 1),
    })
    if (this.n('HSH G')) this.shelf.set('hshelf', this.n('HSH F', 8000), Math.SQRT1_2, this.n('HSH G'))
    else this.shelf.on = false
    this.cuts(this.cl)
    this.cuts(this.cr)
    this.tail = this.er.maxTail() + 0.1
  }
  protected render(inL: Float32Array, _inR: Float32Array, outL: Float32Array, outR: Float32Array, frames: number): void {
    for (let i = 0; i < frames; i++) {
      this.er.run(this.shelf.run(inL[i]), this.o)
      outL[i] = this.cl.run(this.o[0])
      outR[i] = this.cr.run(this.o[1])
    }
  }
  reset(): void {
    this.er.reset()
    this.shelf.reset()
    this.cl.reset()
    this.cr.reset()
  }
}

// ---------------------------------------------------------------------------
// Combinations
// ---------------------------------------------------------------------------

/** The reverb inside the combination types (reverbDsp.ts), mono in. */
function comboReverb(r: Reverb, time: number, pre: number, hi: number, diff: number, density: number, hpf: number, lpf: number): void {
  r.configure({ tone: 'hall', time: Math.max(0.3, time / 1000), preDelay: pre / 1000, hiRatio: hi, diffusion: diff, density: density / 100, hpf, lpf })
}

type ModKind = 'CHORUS' | 'FLANGE' | 'SYMPHO.' | 'PAN'

/** REV+CHORUS (parallel, REV/CHO) and REV->CHORUS (series, REV.BAL), and the FLANGE, SYMPHO. and PAN ones. */
class RevMod extends FxBase {
  private rv = new Reverb(this.fs)
  private cho = new ChorusCore(this.fs)
  private flg = new FlangeCore(this.fs)
  private sym = new SymphonicCore(this.fs)
  private pan = new PanCore(this.fs)
  private kind: ModKind
  private series: boolean
  private bal = 0.5
  private rl = new Float32Array(128)
  private rr = new Float32Array(128)
  private o: [number, number] = [0, 0]
  constructor(fs: number, kind: ModKind, series: boolean) {
    super(fs)
    this.kind = kind
    this.series = series
  }
  protected setup(): void {
    comboReverb(this.rv, this.n('REV TIME', 2000), this.n('INI. DLY'), this.n('HI. RATIO', 0.6), this.n('DIFF.', 10), this.n('DENSITY', 100), this.n('HPF'), this.n('LPF'))
    const freq = this.n('FREQ.', 1)
    if (this.kind === 'CHORUS') this.cho.set(this.fs, freq, this.wave(), this.n('MOD. DLY'), this.pct('PM DEPTH'), this.pct('AM DEPTH'))
    if (this.kind === 'FLANGE') this.flg.set(this.fs, freq, this.wave(), this.n('MOD. DLY'), this.pct('DEPTH'), this.pct('FB. GAIN'))
    if (this.kind === 'SYMPHO.') this.sym.set(this.fs, freq, this.wave(), this.n('MOD. DLY'), this.pct('DEPTH'))
    if (this.kind === 'PAN') {
      this.pan.lfo.setFreq(freq)
      this.pan.lfo.wave = this.wave()
      this.pan.depth = this.pct('DEPTH')
      this.pan.dir = this.s('DIR.', 'L<->R')
    }
    const k = this.series ? 'REV.BAL' : this.kind === 'CHORUS' ? 'REV/CHO' : this.kind === 'FLANGE' ? 'REV/FLG' : 'REV/SYM'
    this.bal = this.pct(k, 0.5)
    this.tail = this.n('INI. DLY') / 1000 + this.n('MOD. DLY') / 1000 + 0.3
  }
  private mod(l: number, r: number): void {
    if (this.kind === 'CHORUS') this.cho.run(l, r, this.o)
    else if (this.kind === 'FLANGE') this.flg.run(l, r, this.o)
    else if (this.kind === 'SYMPHO.') this.sym.run(l, r, this.o)
    else this.pan.run(l, r, this.o)
  }
  protected render(inL: Float32Array, _inR: Float32Array, outL: Float32Array, outR: Float32Array, frames: number): void {
    if (this.rl.length < frames) {
      this.rl = new Float32Array(frames)
      this.rr = new Float32Array(frames)
    }
    const rl = this.rl.subarray(0, frames)
    const rr = this.rr.subarray(0, frames)
    let silent = true
    for (let i = 0; i < frames; i++) if (inL[i] !== 0) silent = false
    this.rv.process(inL.subarray(0, frames), rl, rr, silent)
    const b = this.bal
    for (let i = 0; i < frames; i++) {
      if (this.series) {
        // REV->: the reverb through the modulation; REV.BAL: how much reverb stays as it is
        this.mod(rl[i], rr[i])
        outL[i] = rl[i] * b + this.o[0] * (1 - b)
        outR[i] = rr[i] * b + this.o[1] * (1 - b)
      } else {
        // REV+: reverb and modulated input side by side
        this.mod(inL[i], inL[i])
        outL[i] = rl[i] * b + this.o[0] * (1 - b)
        outR[i] = rr[i] * b + this.o[1] * (1 - b)
      }
    }
  }
  reset(): void {
    this.rv.reset()
    this.cho.reset()
    this.flg.reset()
    this.sym.reset()
  }
}

/** A stereo delay with one feedback tap (DELAY L/R, FB. DLY, FB. GAIN, HI. RATIO): the delay of the DELAY+/-> types. */
class ComboDelay {
  d: FracDelay
  damp: HiDamp
  tl = 0
  tr = 0
  tf = 0
  fb = 0
  constructor(fs: number) {
    this.d = new FracDelay(1.01 * fs)
    this.damp = new HiDamp(fs)
  }
  run(x: number, out: [number, number]): void {
    out[0] = this.d.read(this.tl)
    out[1] = this.d.read(this.tr)
    this.d.write(x + this.damp.run(this.d.read(this.tf)) * this.fb)
  }
  reset(): void {
    this.d.clear()
    this.damp.reset()
  }
}

/** DELAY+ER. / DELAY->ER. / DELAY+REV / DELAY->REV. */
class DelayCombo extends FxBase {
  private dl = new ComboDelay(this.fs)
  private er = new ErCore(this.fs)
  private rv = new Reverb(this.fs)
  private cl = new CutFilters(this.fs)
  private cr = new CutFilters(this.fs)
  private withRev: boolean
  private series: boolean
  private bal = 0.5
  private dly = new Float32Array(128)
  private rl = new Float32Array(128)
  private rr = new Float32Array(128)
  private o: [number, number] = [0, 0]
  private e: [number, number] = [0, 0]
  constructor(fs: number, withRev: boolean, series: boolean) {
    super(fs)
    this.withRev = withRev
    this.series = series
  }
  protected setup(): void {
    const d = this.dl
    d.tl = Math.max(0, this.ms('DELAY L') - 1)
    d.tr = Math.max(0, this.ms('DELAY R') - 1)
    d.tf = Math.max(0, this.ms('FB. DLY') - 1)
    d.fb = this.pct('FB. GAIN')
    d.damp.ratio = this.n(this.withRev ? 'DELAY HI' : 'HI. RATIO', 1)
    if (this.withRev) comboReverb(this.rv, this.n('REV TIME', 2000), this.n('INI. DLY'), this.n('REV HI', 0.6), this.n('DIFF.', 10), this.n('DENSITY', 100), 0, 0)
    else
      this.er.set({
        type: this.s('TYPE', 'S-Hall'),
        size: this.n('ROOMSIZE', 2),
        liveness: this.n('LIVENESS', 5),
        preMs: this.n('INI. DLY'),
        diff: this.n('DIFF.', 10),
        density: this.pct('DENSITY', 1),
        num: this.n('ER NUM.', 19),
        fb: 0,
        hi: 1,
      })
    this.cuts(this.cl)
    this.cuts(this.cr)
    const k = this.series ? 'DLY.BAL' : this.withRev ? 'DLY/REV' : 'DLY/ER'
    this.bal = this.pct(k, 0.5)
    this.tail = Math.max(this.n('DELAY L'), this.n('DELAY R'), this.n('FB. DLY')) / 1000 + this.n('INI. DLY') / 1000 + 0.3
  }
  protected render(inL: Float32Array, _inR: Float32Array, outL: Float32Array, outR: Float32Array, frames: number): void {
    if (this.dly.length < frames) {
      this.dly = new Float32Array(frames)
      this.rl = new Float32Array(frames)
      this.rr = new Float32Array(frames)
    }
    const b = this.bal
    // first the delays (L, R), and the second block's input: the delay (->) or the input (+)
    const second = this.dly.subarray(0, frames)
    for (let i = 0; i < frames; i++) {
      this.dl.run(inL[i], this.o)
      outL[i] = this.o[0]
      outR[i] = this.o[1]
      second[i] = this.series ? (this.o[0] + this.o[1]) * 0.5 : inL[i]
    }
    if (this.withRev) {
      let silent = true
      for (let i = 0; i < frames; i++) if (second[i] !== 0) silent = false
      this.rv.process(second, this.rl.subarray(0, frames), this.rr.subarray(0, frames), silent)
      for (let i = 0; i < frames; i++) {
        outL[i] = outL[i] * b + this.rl[i] * (1 - b)
        outR[i] = outR[i] * b + this.rr[i] * (1 - b)
      }
    } else
      for (let i = 0; i < frames; i++) {
        this.er.run(second[i], this.e)
        outL[i] = outL[i] * b + this.e[0] * (1 - b)
        outR[i] = outR[i] * b + this.e[1] * (1 - b)
      }
    for (let i = 0; i < frames; i++) {
      outL[i] = this.cl.run(outL[i])
      outR[i] = this.cr.run(outR[i])
    }
  }
  reset(): void {
    this.dl.reset()
    this.er.reset()
    this.rv.reset()
    this.cl.reset()
    this.cr.reset()
  }
}

// ---------------------------------------------------------------------------
// Distortion, amp
// ---------------------------------------------------------------------------

/** DST TYPE, DRIVE, MASTER, TONE, N. GATE. */
class DistCore {
  type = 'DST1'
  drive = 1
  master = 1
  private tone: Biquad
  private gate = 0
  private env: Envelope
  private g = 1
  constructor(fs: number) {
    this.tone = new Biquad(fs)
    this.env = new Envelope(fs)
    this.env.setDecay(0.05)
  }
  set(type: string, drive: number, master: number, tone: number, nGate: number): void {
    this.type = type
    // DRIVE 0-100: ×1 … ×300 into the curve
    this.drive = Math.pow(300, drive / 100)
    this.master = (master / 100) * (1 / Math.sqrt(this.drive)) * 2
    // TONE -10 … +10: a tilt at 1 kHz, ±10 dB
    this.tone.set('hshelf', 1000, Math.SQRT1_2, tone)
    // N. GATE 0-20: closes below -96 … -40 dBFS
    this.gate = nGate > 0 ? dbGain(-96 + nGate * 2.8) : 0
  }
  run(x: number): number {
    if (this.gate > 0) {
      const e = this.env.run(x)
      this.g += ((e >= this.gate ? 1 : 0) - this.g) * 0.01
    }
    return this.tone.run(shape(this.type, x * this.drive)) * this.master * (this.gate > 0 ? this.g : 1)
  }
  reset(): void {
    this.tone.reset()
  }
}

class Distortion extends FxBase {
  private l = new DistCore(this.fs)
  private r = new DistCore(this.fs)
  protected setup(): void {
    for (const c of [this.l, this.r]) c.set(this.s('DST TYPE', 'DST1'), this.n('DRIVE'), this.n('MASTER', 50), this.n('TONE'), this.n('N. GATE'))
  }
  protected render(inL: Float32Array, inR: Float32Array, outL: Float32Array, outR: Float32Array, frames: number): void {
    for (let i = 0; i < frames; i++) {
      outL[i] = this.l.run(inL[i])
      outR[i] = this.r.run(inR[i])
    }
  }
  reset(): void {
    this.l.reset()
    this.r.reset()
  }
}

/** What each AMP TYPE adds to the tone stack: bass, middle, bright (dB), and the cabinet's top (Hz). STK stacks, CMB combos. TODO(verify) */
const AMPS: Record<string, [number, number, number, number]> = {
  'STK-M1': [3, 0, 0, 5000], 'STK-M2': [4, 2, 1.5, 5600], THRASH: [2, -6, 2, 5400], MIDBST: [0, 6, 0, 5000],
  'CMB-PG': [-1, 1, 2, 4500], 'CMB-VR': [0, 2, 4, 6200], 'CMB-DX': [1, -1, 3, 5200], 'CMB-TW': [0, 0, 3, 5000], MINI: [-6, 3, 0, 3800], FLAT: [0, 0, 0, 5000],
}

/** AMP SIMULATE: distortion, BASS/MIDDLE/TREBLE tone stack, a speaker cabinet (CAB DEP), EQ. */
class AmpSim extends FxBase {
  private dl = new DistCore(this.fs)
  private dr = new DistCore(this.fs)
  private st: Biquad[][] = [0, 1].map(() => [new Biquad(this.fs), new Biquad(this.fs), new Biquad(this.fs), new Biquad(this.fs), new Biquad(this.fs)])
  private cab = 0
  protected setup(): void {
    const [bass, mid, bright, top] = AMPS[this.s('AMP TYPE', 'FLAT')] ?? AMPS.FLAT
    for (const c of [this.dl, this.dr]) c.set(this.s('DST TYPE', 'DST1'), this.n('DRIVE'), this.n('MASTER', 50), 0, this.n('N. GATE'))
    for (const b of this.st) {
      b[0].set('lshelf', 120, Math.SQRT1_2, ((this.n('BASS', 50) - 50) / 50) * 12 + bass)
      b[1].set('peak', 700, 0.8, ((this.n('MIDDLE', 50) - 50) / 50) * 12 + mid)
      b[2].set('hshelf', 3000, Math.SQRT1_2, ((this.n('TREBLE', 50) - 50) / 50) * 12 + bright)
      // the cabinet: no highs above about 5 kHz
      b[3].set('lpf', top, 1.2)
      if (this.n('EQ G')) b[4].set('peak', this.n('EQ F', 1000), this.n('EQ Q', 1), this.n('EQ G'))
      else b[4].on = false
    }
    this.cab = this.pct('CAB DEP', 1)
  }
  private chain(b: Biquad[], x: number): number {
    const t = b[2].run(b[1].run(b[0].run(x)))
    const c = b[3].run(t)
    return b[4].run(t + (c - t) * this.cab)
  }
  protected render(inL: Float32Array, inR: Float32Array, outL: Float32Array, outR: Float32Array, frames: number): void {
    for (let i = 0; i < frames; i++) {
      outL[i] = this.chain(this.st[0], this.dl.run(inL[i]))
      outR[i] = this.chain(this.st[1], this.dr.run(inR[i]))
    }
  }
  reset(): void {
    this.dl.reset()
    this.dr.reset()
    for (const b of this.st) for (const f of b) f.reset()
  }
}

/** DIST->DELAY: the distortion into a modulated delay; DLY.BAL: how much delay comes out. */
class DistDelay extends FxBase {
  private dist = new DistCore(this.fs)
  private core = new ModDelayCore(this.fs, 2.73)
  private bal = 0.5
  protected setup(): void {
    this.dist.set(this.s('DST TYPE', 'DST1'), this.n('DRIVE'), this.n('MASTER', 50), this.n('TONE'), this.n('N. GATE'))
    const c = this.core
    c.time = Math.max(0, this.ms('DELAY') - 1)
    c.fb = this.pct('FB. GAIN')
    c.damp.ratio = this.n('HI. RATIO', 1)
    c.lfo.setFreq(this.n('FREQ.', 1))
    c.depth = this.pct('DEPTH') * 0.005 * this.fs
    this.bal = this.pct('DLY.BAL', 0.5)
    this.tail = this.n('DELAY') / 1000 + 0.1
  }
  protected render(inL: Float32Array, _inR: Float32Array, outL: Float32Array, outR: Float32Array, frames: number): void {
    for (let i = 0; i < frames; i++) {
      const d = this.dist.run(inL[i])
      const y = this.core.run(d)
      this.core.lfo.next()
      outL[i] = outR[i] = d * (1 - this.bal) + y * this.bal
    }
  }
  reset(): void {
    this.dist.reset()
    this.core.reset()
  }
}

// ---------------------------------------------------------------------------
// Filters, FREEZE
// ---------------------------------------------------------------------------

/** MULTI FILTER: three filters side by side (TYPE, FREQ., LEVEL, RESO.). */
class MultiFilter extends FxBase {
  private f: Biquad[][] = [0, 1].map(() => [new Biquad(this.fs), new Biquad(this.fs), new Biquad(this.fs)])
  private lv = [0, 0, 0]
  protected setup(): void {
    for (let k = 0; k < 3; k++) {
      const t = filterType(this.s(`TYPE ${k + 1}`, 'LPF'))
      for (const side of this.f) side[k].set(t, this.n(`FREQ. ${k + 1}`, 1000), 0.7 + this.n(`RESO. ${k + 1}`) * 0.57)
      this.lv[k] = this.n(`LEVEL ${k + 1}`, 100) / 100
    }
    this.tail = 0.1
  }
  protected render(inL: Float32Array, inR: Float32Array, outL: Float32Array, outR: Float32Array, frames: number): void {
    const [a, b, c] = this.lv
    const [L, R] = this.f
    for (let i = 0; i < frames; i++) {
      const l = inL[i]
      const r = inR[i]
      outL[i] = L[0].run(l) * a + L[1].run(l) * b + L[2].run(l) * c
      outR[i] = R[0].run(r) * a + R[1].run(r) * b + R[2].run(r) * c
    }
  }
  reset(): void {
    for (const s of this.f) for (const f of s) f.reset()
  }
}

/**
 * FREEZE: REC records up to 5.94 s of the input (REC MODE INPUT: from when the input passes TRG
 * LVL), PLAY plays START … END, then LOOP … END LOOP NUM times, at PITCH/FINE (RM p141-142).
 */
class Freeze extends FxBase {
  private buf: Float32Array
  private len = 0
  private recPos = -1
  private play = -1
  private loops = 0
  private wasRec = false
  private wasPlay = false
  private rate = 1
  private start = 0
  private end = 0
  private loop = 0
  constructor(fs: number) {
    super(fs)
    this.buf = new Float32Array(Math.ceil(5.941 * fs))
  }
  protected setup(): void {
    const rec = this.solo.includes('REC')
    const play = this.solo.includes('PLAY')
    // a new REC press starts a new recording (INPUT mode waits for the trigger level)
    if (rec && !this.wasRec) this.recPos = this.s('REC MODE', 'MANUAL') === 'INPUT' ? -2 : 0
    if (!rec) this.recPos = -1
    this.start = this.ms('START')
    this.end = this.ms('END', 5.941) || this.buf.length
    this.loop = this.ms('LOOP')
    this.rate = Math.pow(2, (this.n('PITCH') + this.n('FINE') / 100) / 12)
    if (play && !this.wasPlay && this.s('PLY MODE', 'MOMENT') !== 'INPUT') this.startPlay()
    if (!play && this.s('PLY MODE', 'MOMENT') === 'MOMENT') this.play = -1
    this.wasRec = rec
    this.wasPlay = play
    this.tail = 0.05
  }
  private startPlay(): void {
    this.play = this.start
    this.loops = this.n('LOOP NUM')
  }
  protected render(inL: Float32Array, _inR: Float32Array, outL: Float32Array, outR: Float32Array, frames: number): void {
    const trig = dbGain(this.n('TRG LVL', -30))
    for (let i = 0; i < frames; i++) {
      const x = inL[i]
      const a = x < 0 ? -x : x
      if (this.recPos === -2 && a >= trig) this.recPos = 0
      if (this.recPos >= 0) {
        this.buf[this.recPos++] = x
        this.len = Math.max(this.len, this.recPos)
        if (this.recPos >= this.buf.length) this.recPos = -1
      }
      if (this.play < 0 && this.wasPlay && this.s('PLY MODE', 'MOMENT') === 'INPUT' && a >= trig) this.startPlay()
      let y = 0
      if (this.play >= 0) {
        const end = Math.min(this.end, this.len)
        const k = Math.floor(this.play)
        y = k < end ? this.buf[k] : 0
        this.play += this.rate
        if (this.play >= end) {
          if (this.loops > 0) {
            this.loops--
            this.play = Math.min(this.loop, end - 1)
          } else this.play = -1
        }
      }
      outL[i] = outR[i] = y
    }
    this.sounding = this.play >= 0
  }
  reset(): void {
    this.play = -1
  }
}

// ---------------------------------------------------------------------------
// Dynamics, EQ, tape
// ---------------------------------------------------------------------------

const ratioOf = (v: string, d: number) => {
  const m = /^(\d+(?:\.\d+)?):(\d+(?:\.\d+)?)$/.exec(v)
  return m ? Number(m[1]) / Number(m[2]) : v === '∞' ? 1000 : d
}

/**
 * COMP276/COMP276S (a FET compressor): INPUT drives into a fixed threshold, OUTPUT sets the
 * level, RATIO, ATTACK, RELEASE, MAKE UP, SIDE HPF (the detector ignores the lows).
 */
class Comp276 extends FxBase {
  private c = [new Compressor(this.fs), new Compressor(this.fs)]
  private hp = [new Biquad(this.fs), new Biquad(this.fs)]
  private inG = [1, 1]
  private outG = [1, 1]
  private side = [false, false]
  private readonly stereo: boolean
  constructor(fs: number, stereo: boolean) {
    super(fs)
    this.stereo = stereo
  }
  protected setup(): void {
    for (let k = 0; k < 2; k++) {
      const sfx = this.stereo ? '' : ` ${k + 1}`
      const key = (a: string, b = a) => (this.stereo ? a : b + sfx)
      const c = this.c[k]
      c.thr = -18
      c.ratio = ratioOf(this.s(key('RATIO', 'RATIO'), '4:1'), 4)
      c.knee = 2
      c.setTimes(this.n(key('ATTACK', 'ATTACK'), 1) / 1000, this.n(this.stereo ? 'RELEASE' : `RELEASE${k + 1}`, 100) / 1000)
      this.inG[k] = dbGain(this.n(key('INPUT', 'INPUT')))
      this.outG[k] = dbGain(this.n(key('OUTPUT', 'OUTPUT')))
      c.makeup = this.s(this.stereo ? 'MAKE UP' : `MAKE UP${k + 1}`, 'OFF') === 'ON' ? dbGain(-c.thr * (1 - 1 / c.ratio) * 0.5) : 1
      this.side[k] = this.s(this.stereo ? 'SIDE HPF' : `SIDEHPF${k + 1}`, 'OFF') === 'ON'
      this.hp[k].set('hpf', 150)
    }
  }
  protected render(inL: Float32Array, inR: Float32Array, outL: Float32Array, outR: Float32Array, frames: number): void {
    for (let i = 0; i < frames; i++) {
      const l = inL[i] * this.inG[0]
      const r = inR[i] * (this.stereo ? this.inG[0] : this.inG[1])
      const dl = this.side[0] ? this.hp[0].run(l) : l
      const dr = this.side[this.stereo ? 0 : 1] ? this.hp[1].run(r) : r
      if (this.stereo) {
        const g = this.c[0].gain(Math.max(Math.abs(dl), Math.abs(dr))) * this.outG[0]
        outL[i] = l * g
        outR[i] = r * g
      } else {
        outL[i] = l * this.c[0].gain(Math.abs(dl)) * this.outG[0]
        outR[i] = r * this.c[1].gain(Math.abs(dr)) * this.outG[1]
      }
    }
  }
  takeGr(): number[] {
    const a = this.c[0].takeMin()
    const b = this.c[1].takeMin()
    return this.stereo ? [a] : [a, b]
  }
  reset(): void {
    for (const c of this.c) c.reset()
    for (const h of this.hp) h.reset()
  }
}

/** COMP260/COMP260S (a VCA compressor): THRE., KNEE, ATTACK, RELEASE, RATIO, OUTPUT, ST LINK. */
class Comp260 extends FxBase {
  private c = [new Compressor(this.fs), new Compressor(this.fs)]
  private out = [1, 1]
  private link = false
  private readonly stereo: boolean
  constructor(fs: number, stereo: boolean) {
    super(fs)
    this.stereo = stereo
  }
  protected setup(): void {
    for (let k = 0; k < 2; k++) {
      const key = (a: string, b: string) => (this.stereo ? a : `${b}${k + 1}`)
      const c = this.c[k]
      c.thr = this.n(key('THRE.', 'THRE.'), -20)
      const r = this.p[key('RATIO', 'RATIO')]
      c.ratio = typeof r === 'number' ? r : r === '∞' ? 1000 : 4
      const knee = this.s(key('KNEE', 'KNEE'), 'MEDIUM')
      c.knee = knee === 'SOFT' ? 10 : knee === 'MEDIUM' ? 5 : 0
      c.setTimes(this.n(key('ATTACK', 'ATTACK'), 10) / 1000, this.n(key('RELEASE', 'RELEASE'), 100) / 1000)
      this.out[k] = dbGain(this.n(key('OUTPUT', 'OUTPUT')))
    }
    this.link = this.stereo || this.s('ST LINK', 'OFF') === 'ON'
  }
  protected render(inL: Float32Array, inR: Float32Array, outL: Float32Array, outR: Float32Array, frames: number): void {
    for (let i = 0; i < frames; i++) {
      const l = inL[i]
      const r = inR[i]
      if (this.link) {
        const g = this.c[0].gain(Math.max(Math.abs(l), Math.abs(r)))
        outL[i] = l * g * this.out[0]
        outR[i] = r * g * (this.stereo ? this.out[0] : this.out[1])
      } else {
        outL[i] = l * this.c[0].gain(Math.abs(l)) * this.out[0]
        outR[i] = r * this.c[1].gain(Math.abs(r)) * this.out[1]
      }
    }
  }
  takeGr(): number[] {
    const a = this.c[0].takeMin()
    const b = this.c[1].takeMin()
    return this.stereo ? [a] : this.link ? [a, a] : [a, b]
  }
  reset(): void {
    for (const c of this.c) c.reset()
  }
}

/** EQUALIZER601: LO, MID1-4, HI bands with their switches (types ending in 1: first order, in 2: second); INPUT, OUTPUT; TYPE DRIVE saturates a little. */
class Equalizer601 extends FxBase {
  private b: Biquad[][] = [0, 1].map(() => Array.from({ length: 6 }, () => new Biquad(this.fs)))
  private inG = 1
  private outG = 1
  private drive = false
  protected setup(): void {
    const on = (k: string) => this.s(k, 'ON') === 'ON'
    for (const side of this.b) {
      const lo = this.s('LO TYPE', 'LSH-1/2')
      if (on('LO SW')) {
        if (lo.startsWith('HPF')) side[0].set(lo === 'HPF-1' ? 'hpf1' : 'hpf', this.n('LO F', 80))
        else side[0].set(lo === 'LSH-1' ? 'lshelf1' : 'lshelf', this.n('LO F', 100), Math.SQRT1_2, this.n('LO G'))
      } else side[0].on = false
      for (let m = 1; m <= 4; m++) {
        if (on(`MID${m} SW`) && this.n(`MID${m} G`)) side[m].set('peak', this.n(`MID${m} F`, 1000), this.n(`MID${m} Q`, 1), this.n(`MID${m} G`))
        else side[m].on = false
      }
      const hi = this.s('HI TYPE', 'HSH-1/2')
      if (on('HI SW')) {
        if (hi.startsWith('LPF')) side[5].set(hi === 'LPF-1' ? 'lpf1' : 'lpf', this.n('HI F', 12000))
        else side[5].set(hi === 'HSH-1' ? 'hshelf1' : 'hshelf', this.n('HI F', 8000), Math.SQRT1_2, this.n('HI G'))
      } else side[5].on = false
    }
    this.inG = dbGain(this.n('INPUT'))
    this.outG = dbGain(this.n('OUTPUT'))
    this.drive = this.s('TYPE', 'CLEAN') === 'DRIVE'
    this.tail = 0.1
  }
  private chain(s: Biquad[], x: number): number {
    for (let k = 0; k < 6; k++) x = s[k].run(x)
    return this.drive ? Math.tanh(x * 1.5) / 1.5 : x
  }
  protected render(inL: Float32Array, inR: Float32Array, outL: Float32Array, outR: Float32Array, frames: number): void {
    for (let i = 0; i < frames; i++) {
      outL[i] = this.chain(this.b[0], inL[i] * this.inG) * this.outG
      outR[i] = this.chain(this.b[1], inR[i] * this.inG) * this.outG
    }
  }
  reset(): void {
    for (const s of this.b) for (const f of s) f.reset()
  }
}

/**
 * The decks of the OPENDECK, Swiss of 1970, 1978 and 1985 and an American of 1970: how soon the recording deck's tape
 * saturates, and the bump of the playback head (Hz, dB) and its top (dB at 10 kHz). Swss70 as it stands. TODO(verify)
 */
const DECKS: Record<string, { sat: number; bump: number; lift: number; air: number }> = {
  Swss70: { sat: 1, bump: 60, lift: 0, air: 0 },
  Swss78: { sat: 0.8, bump: 70, lift: 1, air: 0.8 },
  Swss85: { sat: 0.6, bump: 50, lift: 0.6, air: 1.6 },
  Amer70: { sat: 1.35, bump: 90, lift: 2, air: -0.8 },
}

/** OPENDECK: a tape deck. REC LVL drives the tape (soft saturation, BIAS makes it uneven), REC/REPR HI and LO shape it, the speed sets the top end, REPR LVL the output. */
class OpenDeck extends FxBase {
  private f: Biquad[][] = [0, 1].map(() => Array.from({ length: 6 }, () => new Biquad(this.fs)))
  private rec = 1
  private repr = 1
  private bias = 0
  private makeup = 1
  private sat = 1
  protected setup(): void {
    this.rec = dbGain(this.n('REC LVL'))
    this.repr = dbGain(this.n('REPR LVL'))
    this.bias = this.n('REC BIAS') * 0.2
    const top = this.s('TP SPEED', '30ips') === '15ips' ? 12000 : 18000
    this.sat = (DECKS[this.s('REC DEC')] ?? DECKS.Swss70).sat
    const play = DECKS[this.s('REPR DEC')] ?? DECKS.Swss70
    for (const s of this.f) {
      if (play.lift) s[4].set('peak', play.bump, 1, play.lift)
      else s[4].on = false
      if (play.air) s[5].set('hshelf', 10000, Math.SQRT1_2, play.air)
      else s[5].on = false
      s[0].set('hshelf', 6000, Math.SQRT1_2, this.n('REC HI'))
      s[1].set('hshelf', 6000, Math.SQRT1_2, this.n('REPR HI'))
      s[2].set('lshelf', 100, Math.SQRT1_2, this.n('REPR LO') + (this.s('TP KIND', 'New') === 'Old' ? 1.5 : 0))
      s[3].set('lpf', top, 0.7)
    }
    this.makeup = this.s('MAKE UP', 'Off') === 'On' ? 1 / Math.max(0.05, this.rec) : 1
  }
  private run(s: Biquad[], x: number): number {
    const t = s[0].run(x * this.rec) * this.sat + this.bias * 0.1
    const y = (Math.tanh(t) - Math.tanh(this.bias * 0.1)) / this.sat
    return s[5].run(s[4].run(s[3].run(s[2].run(s[1].run(y))))) * this.repr * this.makeup
  }
  protected render(inL: Float32Array, inR: Float32Array, outL: Float32Array, outR: Float32Array, frames: number): void {
    for (let i = 0; i < frames; i++) {
      outL[i] = this.run(this.f[0], inL[i])
      outR[i] = this.run(this.f[1], inR[i])
    }
  }
  reset(): void {
    for (const s of this.f) for (const f of s) f.reset()
  }
}

/**
 * M.BAND DYNA. and M.BAND COMP: three bands (L-M XOVER, M-H XOVER, SLOPE), each with its
 * compressor (and expander for DYNA.), band gains, TOTAL, a CEILING limiter; LOOKUP delays the
 * sound so the detectors see it first; SOLO buttons play one band.
 */
class MultiBand extends FxBase {
  private xl: Biquad[][] = [0, 1].map(() => [new Biquad(this.fs), new Biquad(this.fs), new Biquad(this.fs), new Biquad(this.fs)])
  private comp: Compressor[][] = [0, 1].map(() => [new Compressor(this.fs), new Compressor(this.fs), new Compressor(this.fs)])
  private exp: Compressor[][] = [0, 1].map(() => [new Compressor(this.fs), new Compressor(this.fs), new Compressor(this.fs)])
  private lim = [new Compressor(this.fs), new Compressor(this.fs)]
  private look = [new FracDelay(0.101 * this.fs), new FracDelay(0.101 * this.fs), new FracDelay(0.101 * this.fs), new FracDelay(0.101 * this.fs), new FracDelay(0.101 * this.fs), new FracDelay(0.101 * this.fs)]
  private lookN = 0
  private order2 = true
  private a1 = 0
  private a2 = 0
  /** One-pole states of the -6 dB crossovers: L low, L mid, R low, R mid. */
  private op = [0, 0, 0, 0]
  private bandG = [1, 1, 1]
  private total = 1
  private ceiling = 0
  private bandOn = [true, true, true]
  private useComp = [true, true, true]
  private useExp = false
  private useLim = false
  private readonly dyna: boolean
  constructor(fs: number, dyna: boolean) {
    super(fs)
    this.dyna = dyna
  }
  protected setup(): void {
    // SLOPE -12 dB: Linkwitz-Riley crossovers (low-pass and inverted high-pass, Q 0.5, add back up
    // flat); -6 dB: one-pole low-pass and the rest
    this.order2 = this.s('SLOPE', '-12 dB') !== '-6 dB'
    const f1 = this.n('L-M XOVER', 180)
    const f2 = this.n('M-H XOVER', 2000)
    for (const x of this.xl) {
      x[0].set('lpf', f1, 0.5)
      x[1].set('hpf', f1, 0.5)
      x[2].set('lpf', f2, 0.5)
      x[3].set('hpf', f2, 0.5)
    }
    this.a1 = Math.exp((-TAU * f1) / this.fs)
    this.a2 = Math.exp((-TAU * f2) / this.fs)
    const bands = ['LOW', 'MID', 'HI.']
    this.bandG = ['LOW GAIN', 'MID GAIN', 'HI. GAIN'].map((k) => dbGain(this.n(k)))
    this.total = dbGain(this.n('TOTAL'))
    const ceil = this.p['CEILING']
    this.ceiling = typeof ceil === 'number' ? dbGain(ceil) : 0
    const makeup = this.s('MAKE UP', 'OFF') === 'ON'
    for (let b = 0; b < 3; b++) {
      for (let side = 0; side < 2; side++) {
        const c = this.comp[side][b]
        if (this.dyna) {
          // PRESENCE + lowers the high band's threshold and raises the low band's, a dB a step (Data List); TODO(verify) how much
          c.thr = this.n('CMP.THRE') + (1 - b) * this.n('PRESENCE')
          c.ratio = ratioOf(this.s('CMP.RAT', '2:1'), 2)
          c.knee = this.n('CMP.KNEE') * 2
          c.setTimes(this.n('CMP.ATK', 10) / 1000, this.n('CMP.REL', 200) / 1000)
          const e = this.exp[side][b]
          e.expand = true
          e.thr = this.n('EXP.THRE', -54)
          e.ratio = ratioOf(this.s('EXP.RAT', '1:1'), 1)
          e.setTimes(0.001, this.n('EXP.REL', 200) / 1000)
        } else {
          c.thr = this.n(`${bands[b]} THRE`)
          c.ratio = ratioOf(this.s(`${bands[b]} RAT`, '2:1'), 2)
          c.knee = this.n(`${bands[b]} KNEE`) * 2
          c.setTimes(this.n(`${bands[b]} ATK`, 10) / 1000, this.n(`${bands[b]} REL`, 200) / 1000)
        }
        c.makeup = makeup ? dbGain(-c.thr * (1 - 1 / c.ratio) * 0.5) : 1
      }
      this.useComp[b] = this.dyna ? this.s('CMP.BYP', 'OFF') !== 'ON' : this.s(`${bands[b]} BYP`, 'OFF') !== 'ON'
    }
    this.useExp = this.dyna && this.s('EXP.BYP', 'OFF') !== 'ON'
    this.useLim = this.dyna && this.s('LIM.BYP', 'OFF') !== 'ON'
    for (const l of this.lim) {
      l.thr = this.n('LIM.THRE')
      l.ratio = 1000
      l.knee = this.n('LIM.KNEE') * 2
      l.setTimes(this.n('LIM.ATK', 1) / 1000, this.n('LIM.REL', 100) / 1000)
    }
    // SOLO buttons (RM p141): with any lit, only those bands play
    const lit = ['LOW', 'MID', 'HIGH'].map((k) => this.solo.includes(k))
    const any = lit.some((x) => x)
    this.bandOn = lit.map((x) => !any || x)
    this.lookN = this.ms('LOOKUP')
    this.tail = 0.2 + this.lookN / this.fs
  }
  private band(side: number, b: number, x: number, det: number): number {
    let g = 1
    if (this.useComp[b]) g *= this.comp[side][b].gain(det)
    if (this.useExp) g *= this.exp[side][b].gain(det)
    return x * g * this.bandG[b] * (this.bandOn[b] ? 1 : 0)
  }
  private run(side: number, x: number): number {
    const xo = this.xl[side]
    let lo: number, mid: number, hi: number
    if (this.order2) {
      lo = xo[0].run(x)
      const rest = -xo[1].run(x)
      mid = xo[2].run(rest)
      hi = -xo[3].run(rest)
    } else {
      const op = this.op
      lo = op[side * 2] = x + (op[side * 2] - x) * this.a1
      const rest = x - lo
      mid = op[side * 2 + 1] = rest + (op[side * 2 + 1] - rest) * this.a2
      hi = rest - mid
    }
    // the sound comes LOOKUP later than the detectors hear it
    const dLo = this.look[side * 3]
    const dMid = this.look[side * 3 + 1]
    const dHi = this.look[side * 3 + 2]
    dLo.write(lo)
    dMid.write(mid)
    dHi.write(hi)
    const n = this.lookN
    let y = this.band(side, 0, n > 0 ? dLo.read(n) : lo, Math.abs(lo)) + this.band(side, 1, n > 0 ? dMid.read(n) : mid, Math.abs(mid)) + this.band(side, 2, n > 0 ? dHi.read(n) : hi, Math.abs(hi))
    y *= this.total
    if (this.useLim) y *= this.lim[side].gain(Math.abs(y))
    if (this.ceiling > 0) y = y > this.ceiling ? this.ceiling : y < -this.ceiling ? -this.ceiling : y
    return y
  }
  protected render(inL: Float32Array, inR: Float32Array, outL: Float32Array, outR: Float32Array, frames: number): void {
    for (let i = 0; i < frames; i++) {
      outL[i] = this.run(0, inL[i])
      outR[i] = this.run(1, inR[i])
    }
  }
  takeGr(): number[] {
    // one meter a band: the deeper side, compressor and expander together
    return [0, 1, 2].map((b) => {
      let m = 0
      for (let side = 0; side < 2; side++) m = Math.min(m, this.comp[side][b].takeMin() + this.exp[side][b].takeMin())
      return m
    })
  }
  reset(): void {
    for (const x of this.xl) for (const f of x) f.reset()
    this.op.fill(0)
    for (const d of this.look) d.clear()
    for (const s of this.comp) for (const c of s) c.reset()
    for (const s of this.exp) for (const c of s) c.reset()
  }
}

/** The processor of an effect type, or null for the reverb types (reverbDsp.ts) and unknown names. */
export function makeFx(type: string, fs: number): FxBase | null {
  switch (type) {
    case 'MONO DELAY':
      return new MonoDelay(fs)
    case 'STEREO DELAY':
      return new StereoDelay(fs)
    case 'MOD.DELAY':
      return new ModDelay(fs)
    case 'DELAY LCR':
      return new DelayLcr(fs)
    case 'ECHO':
      return new Echo(fs)
    case 'CHORUS':
      return new Chorus(fs)
    case 'FLANGE':
      return new Flange(fs)
    case 'SYMPHONIC':
      return new Symphonic(fs)
    case 'PHASER':
      return new Phaser(fs)
    case 'DYNA.FLANGE':
      return new DynaFlange(fs)
    case 'DYNA.PHASER':
      return new DynaPhaser(fs)
    case 'HQ.PITCH':
      return new HqPitch(fs)
    case 'DUAL PITCH':
      return new DualPitch(fs)
    case 'TREMOLO':
      return new Tremolo(fs)
    case 'AUTO PAN':
      return new AutoPan(fs)
    case 'ROTARY':
      return new Rotary(fs)
    case 'RING MOD.':
      return new RingMod(fs)
    case 'MOD.FILTER':
      return new ModFilter(fs)
    case 'DYNA.FILTER':
      return new DynaFilter(fs)
    case 'EARLY REF.':
    case 'GATE REVERB':
      return new EarlyRef(fs)
    case 'REVERSE GATE':
      return new EarlyRef(fs, true)
    case 'REV+CHORUS':
      return new RevMod(fs, 'CHORUS', false)
    case 'REV->CHORUS':
      return new RevMod(fs, 'CHORUS', true)
    case 'REV+FLANGE':
      return new RevMod(fs, 'FLANGE', false)
    case 'REV->FLANGE':
      return new RevMod(fs, 'FLANGE', true)
    case 'REV+SYMPHO.':
      return new RevMod(fs, 'SYMPHO.', false)
    case 'REV->SYMPHO.':
      return new RevMod(fs, 'SYMPHO.', true)
    case 'REV->PAN':
      return new RevMod(fs, 'PAN', true)
    case 'DELAY+ER.':
      return new DelayCombo(fs, false, false)
    case 'DELAY->ER.':
      return new DelayCombo(fs, false, true)
    case 'DELAY+REV':
      return new DelayCombo(fs, true, false)
    case 'DELAY->REV':
      return new DelayCombo(fs, true, true)
    case 'DIST->DELAY':
      return new DistDelay(fs)
    case 'MULTI FILTER':
      return new MultiFilter(fs)
    case 'FREEZE':
      return new Freeze(fs)
    case 'DISTORTION':
      return new Distortion(fs)
    case 'AMP SIMULATE':
      return new AmpSim(fs)
    case 'COMP276':
      return new Comp276(fs, false)
    case 'COMP276S':
      return new Comp276(fs, true)
    case 'COMP260':
      return new Comp260(fs, false)
    case 'COMP260S':
      return new Comp260(fs, true)
    case 'EQUALIZER601':
      return new Equalizer601(fs)
    case 'OPENDECK':
      return new OpenDeck(fs)
    case 'M.BAND DYNA.':
      return new MultiBand(fs, true)
    case 'M.BAND COMP':
      return new MultiBand(fs, false)
  }
  return null
}
