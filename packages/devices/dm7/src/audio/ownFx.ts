// The FX Rack's effects the CL5 has not (RM p.430-438): Space Simulator, Cross Delay, Analog Delay Modern and Retro, Rotary Speaker.
// Yamaha publishes no algorithms: every parameter does what the manual says, the tone is TODO(verify).
// Pure code without side effects: the worklet runs it. One input (the rack's), two outputs.

import { Biquad, CutFilters, Eq3, FracDelay, HiDamp, TAU } from '@audiovibe/cl5/dsp/fxBlocks'
import { FxBase } from '@audiovibe/cl5/dsp/fxTypes'
import { Reverb } from '@audiovibe/cl5/dsp/reverbDsp'

const Q = 128
/** Walls a reflection meets across the width, the height and the depth: the nearest first. */
const PATHS = [[0, 1, 0], [1, 0, 0], [0, 0, 1], [1, 1, 0], [0, 1, 1], [1, 0, 1], [1, 1, 1], [0, 2, 0], [2, 0, 0], [0, 0, 2], [2, 1, 0], [1, 0, 2], [2, 0, 1], [2, 2, 2]]
/** Metres between a wall pair's near and far reflection, per side: the listener is not in the middle. */
const OFF = [0.85, 1.15]

/** Space Simulator: the reflections of a room of Width × Height × Depth, then its reverb. */
class Space extends FxBase {
  private pre = new FracDelay(0.25 * this.fs)
  private er = new FracDelay(0.75 * this.fs)
  private late = new FracDelay(0.25 * this.fs)
  private rev = new Reverb(this.fs)
  private damp = new HiDamp(this.fs)
  private smear = [0, 1].map(() => new FracDelay(0.02 * this.fs))
  private cut = [0, 1].map(() => new CutFilters(this.fs))
  private taps: [number, number][][] = [[], []]
  private ini = 0
  private erDelay = 0
  private fb = 0
  private vary = 0
  private wet = [1, 1]
  private x = new Float32Array(Q)
  private rl = new Float32Array(Q)
  private rr = new Float32Array(Q)
  protected setup(): void {
    const dim = [this.n('WIDTH', 12), this.n('HEIGHT', 8), this.n('DEPTH', 18)]
    const canyon = this.s('SPACE') === 'Canyon'
    const walls = this.n('WALL') / 30
    // a canyon has no ceiling and few, hard echoes; a white room reflects from every side
    const paths = PATHS.filter((p) => !canyon || p[1] === 0)
    this.taps = OFF.map((side) => paths.map((p, k) => {
      const metres = Math.hypot(...p.map((n, a) => n * dim[a] * (a === 0 ? side : 1)))
      const bounces = p[0] + p[1] + p[2]
      return [Math.min(0.7 * this.fs, (metres / 343) * this.fs), ((k & 1 ? -1 : 1) * Math.pow(canyon ? 0.92 : 0.8, bounces)) / (1 + metres / 20)]
    }))
    for (const t of this.taps) {
      const e = Math.sqrt(t.reduce((a, [, g]) => a + g * g, 0))
      for (const x of t) x[1] *= 0.9 / e
    }
    this.ini = Math.max(0, this.ms('INI. DLY') - 1)
    this.erDelay = Math.max(0, this.ms('E/R DLY') - 1)
    this.fb = this.pct('FB. GAIN') * 0.9
    this.damp.ratio = this.n('HI. RATIO', 1)
    this.vary = 0.05 + walls * 0.65
    const bal = this.n('E/R BAL.') / 63
    this.wet = [Math.min(1, 1 - bal), Math.min(1, 1 + bal)]
    const size = Math.cbrt(dim[0] * dim[1] * dim[2]) / 30.2
    this.rev.configure({
      tone: canyon ? 'hall' : 'room', time: this.n('REV TIME', 2), preDelay: 0, hiRatio: this.n('HI. RATIO', 1), size: 0.3 + 1.2 * size,
      diffusion: this.n('DIFF.', 8) * (0.5 + walls / 2), density: this.n('DENSITY', 4) / 4, hpf: 0, lpf: 0,
    })
    for (const c of this.cut) this.cuts(c)
    this.tail = 1.2
  }
  protected render(inL: Float32Array, _inR: Float32Array, outL: Float32Array, outR: Float32Array, frames: number): void {
    const out = [outL, outR]
    const [early, rev] = this.wet
    for (let i = 0; i < frames; i++) {
      const y = this.pre.read(this.ini)
      this.pre.write(inL[i] + this.damp.run(y) * this.fb)
      this.er.write(y)
      for (const k of [0, 1]) {
        let v = 0
        const t = this.taps[k]
        for (let j = 0; j < t.length; j++) v += this.er.read(t[j][0]) * t[j][1]
        // rough walls scatter what they reflect
        const s = this.smear[k].read((k ? 0.0113 : 0.0087) * this.fs)
        const w = v + s * this.vary
        this.smear[k].write(w)
        out[k][i] = (s - w * this.vary) * early
      }
      this.x[i] = this.late.read(this.erDelay)
      this.late.write(y)
    }
    this.rev.process(this.x, this.rl, this.rr, false)
    for (let i = 0; i < frames; i++) {
      outL[i] = this.cut[0].run(outL[i] + this.rl[i] * rev)
      outR[i] = this.cut[1].run(outR[i] + this.rr[i] * rev)
    }
  }
  reset(): void {
    for (const d of [this.pre, this.er, this.late, ...this.smear]) d.clear()
    this.rev.reset()
    this.damp.reset()
    for (const c of this.cut) c.reset()
  }
}

/** Cross Delay and Tempo Cross Delay: what is heard on one side comes back on the other. TYPE: where the input goes in; "2" takes both
 * inputs (TODO(verify): the manual says only "the input channel selection"), the same here, as the rack has one. */
class Cross extends FxBase {
  private d = [0, 1].map(() => new FracDelay(1.66 * this.fs))
  private damp = [0, 1].map(() => new HiDamp(this.fs))
  private cut = [0, 1].map(() => new CutFilters(this.fs))
  private time = [0, 0]
  private into = [0, 0]
  private fb = 0
  protected setup(): void {
    // line 0 is heard on the left: the way from right to left
    this.time = [Math.max(0, this.ms('R>L') - 1), Math.max(0, this.ms('L>R') - 1)]
    const type = this.s('TYPE')
    this.into = [type.startsWith('R first') ? 0 : 1, type.startsWith('L first') ? 0 : 1]
    this.fb = this.pct('FB. GAIN')
    for (const k of [0, 1]) {
      this.damp[k].ratio = this.n('HI. RATIO', 1)
      this.cuts(this.cut[k])
    }
    this.tail = (this.n('R>L') + this.n('L>R')) / 1000 + 0.1
  }
  protected render(inL: Float32Array, _inR: Float32Array, outL: Float32Array, outR: Float32Array, frames: number): void {
    for (let i = 0; i < frames; i++) {
      const l = this.d[0].read(this.time[0])
      const r = this.d[1].read(this.time[1])
      this.d[0].write(inL[i] * this.into[0] + this.damp[0].run(r) * this.fb)
      this.d[1].write(inL[i] * this.into[1] + this.damp[1].run(l) * this.fb)
      outL[i] = this.cut[0].run(l)
      outR[i] = this.cut[1].run(r)
    }
  }
  reset(): void {
    for (const x of [...this.d, ...this.damp, ...this.cut]) if (x instanceof FracDelay) x.clear(); else x.reset()
  }
}

/** Low and high limit, Hz, and the drive of each character. */
const BBD: Record<string, [number, number, number]> = {
  Urban: [60, 7000, 0.5], Mellow: [80, 3600, 0.9], Dub: [180, 2600, 1.8], Narrow: [500, 2400, 0.8], Soft: [60, 3200, 0.3], Dark: [40, 1700, 0.6],
}
/** Analog Delay Modern (long BBD) and Retro (short BBD: a duller, unsteady repeat). */
class Bbd extends FxBase {
  private d = new FracDelay(1.05 * this.fs)
  private r = new FracDelay(0.02 * this.fs)
  private hp = new Biquad(this.fs)
  private lp = new Biquad(this.fs)
  private at = 0
  private time = 0
  private fb = 0
  private gain = 1
  private drive = 1
  private sway = 0
  private ph = 0
  protected setup(): void {
    const [lo, hi, drive] = BBD[this.s('TYPE', 'Urban')] ?? BBD.Urban
    const retro = this.s('BBD') === 'Retro'
    this.time = Math.max(1, this.ms('DELAY', 0.4) - 1)
    if (!this.at) this.at = this.time
    this.fb = this.pct('FB. GAIN')
    this.gain = this.n('INPUT', 80) / 80
    this.drive = drive * (retro ? 1.3 : 1)
    this.sway = retro ? 0.0006 * this.fs : 0
    this.hp.set('hpf', lo)
    this.lp.set('lpf', hi * (retro ? 0.8 : 1))
    this.tail = this.n('DELAY', 400) / 1000 + 0.1
  }
  protected render(inL: Float32Array, _inR: Float32Array, outL: Float32Array, outR: Float32Array, frames: number): void {
    for (let i = 0; i < frames; i++) {
      this.at += (this.time - this.at) * 0.0004
      this.ph = (this.ph + 0.9 / this.fs) % 1
      const y = this.lp.run(this.hp.run(this.d.read(Math.max(0, this.at + this.sway * Math.sin(TAU * this.ph)))))
      const x = inL[i] * this.gain + y * this.fb
      this.d.write(Math.tanh(x * this.drive) / this.drive)
      this.r.write(y)
      outL[i] = y
      outR[i] = this.r.read(0.009 * this.fs)
    }
  }
  reset(): void {
    this.d.clear()
    this.r.clear()
    this.hp.reset()
    this.lp.reset()
  }
}

/** Rotary Speaker: horn (highs) and rotor (lows) with speeds, run-up times and depths of their own, heard by two microphones. */
class RotarySpeaker extends FxBase {
  private split = new Biquad(this.fs)
  private line = [0, 1].map(() => new FracDelay(0.012 * this.fs))
  private eq = [0, 1].map(() => new Eq3(this.fs))
  /** Rotor, horn. */
  private speed = [0, 0]
  private want = [0, 0]
  private accel = [0, 0]
  private ph = [0, 0]
  private depth = [0, 0]
  private level = [1, 1]
  private angle = 0
  private started = false
  protected setup(): void {
    this.split.set('lpf', 800)
    const fast = this.s('SPEED') === 'Fast'
    for (const [k, id] of ['ROTOR', 'HORN'].entries()) {
      this.want[k] = this.n(`${id} ${fast ? 'FAST' : 'SLOW'}`)
      // 0: about 8 s to the new speed, 100: 0.1 s
      this.accel[k] = 1 / (8 * Math.pow(0.0125, this.n(`ACCEL ${id}`) / 100) * 0.33 * this.fs)
      this.depth[k] = this.n(`DRIVE ${id}`) / 100
    }
    if (!this.started) this.speed = [...this.want]
    this.started = true
    const bal = this.n('BALANCE', 50) / 50
    this.level = [Math.min(1, 2 - bal), Math.min(1, bal)]
    this.angle = this.n('ANGLE') / 720
    for (const e of this.eq) this.eq3(e)
    this.tail = 0.1
  }
  protected render(inL: Float32Array, _inR: Float32Array, outL: Float32Array, outR: Float32Array, frames: number): void {
    const { ph, depth, level } = this
    for (let i = 0; i < frames; i++) {
      for (const k of [0, 1]) {
        this.speed[k] += (this.want[k] - this.speed[k]) * this.accel[k]
        ph[k] += this.speed[k] / this.fs
        if (ph[k] >= 1) ph[k] -= 1
      }
      const lo = this.split.run(inL[i])
      this.line[0].write(lo)
      this.line[1].write(inL[i] - lo)
      for (const side of [0, 1]) {
        let y = 0
        for (const k of [0, 1]) {
          const s = Math.sin(TAU * (ph[k] + (side ? this.angle : -this.angle)))
          // nearer: louder and earlier (Doppler); the heavy rotor moves the pitch less
          y += this.line[k].read((k ? 0.0012 : 0.0006) * this.fs * (1.5 - s * depth[k])) * (1 + (k ? 0.75 : 0.5) * depth[k] * s) * level[k]
        }
        const o = this.eq[side].run(y * 0.9)
        if (side) outR[i] = o
        else outL[i] = o
      }
    }
  }
  reset(): void {
    this.split.reset()
    for (const d of this.line) d.clear()
    for (const e of this.eq) e.reset()
  }
}

export function makeDm7Fx(type: string, fs: number): FxBase | null {
  switch (type) {
    case 'SPACE': return new Space(fs)
    case 'CROSS': return new Cross(fs)
    case 'BBD': return new Bbd(fs)
    case 'ROTARY SPEAKER': return new RotarySpeaker(fs)
  }
  return null
}
