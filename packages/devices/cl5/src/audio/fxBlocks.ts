// Building blocks of the effect types (fxTypes.ts): delay lines, LFOs, filters, envelope
// followers, a pitch shifter, a waveshaper and a compressor. Pure code without side effects: the
// mixing worklet runs it, so nothing here allocates after construction or configure().

export const TAU = 2 * Math.PI

/** A delay line read at a fractional position (linear interpolation). */
export class FracDelay {
  readonly buf: Float32Array
  private w = 0
  constructor(maxSamples: number) {
    this.buf = new Float32Array(Math.max(4, Math.ceil(maxSamples) + 2))
  }
  write(v: number): void {
    this.buf[this.w] = v
    this.w = this.w + 1 === this.buf.length ? 0 : this.w + 1
  }
  /** The sample written `d` samples before the last write (d ≥ 1 reads the previous ones; 0 the last). */
  read(d: number): number {
    const len = this.buf.length
    if (d > len - 2) d = len - 2
    if (d < 0) d = 0
    let p = this.w - 1 - d
    while (p < 0) p += len
    // -1e-12 + len rounds to len
    if (p >= len) p -= len
    const i = Math.floor(p)
    const f = p - i
    const a = this.buf[i]
    const b = this.buf[i + 1 === len ? 0 : i + 1]
    // reading backwards in time: i is older than i + 1
    return a + (b - a) * f
  }
  clear(): void {
    this.buf.fill(0)
  }
}

export type Wave = 'sine' | 'tri' | 'square'

/** A low-frequency oscillator, -1 … 1. */
export class Lfo {
  phase = 0
  inc = 0
  wave: Wave = 'sine'
  private readonly fs: number
  constructor(fs: number) {
    this.fs = fs
  }
  setFreq(hz: number): void {
    this.inc = Math.max(0, hz) / this.fs
  }
  /** Value at the current phase plus `offset` (0-1 of a cycle), then advance. */
  next(offset = 0): number {
    const v = lfoValue(this.wave, this.phase + offset)
    this.phase += this.inc
    if (this.phase >= 1) this.phase -= 1
    return v
  }
  peek(offset: number): number {
    return lfoValue(this.wave, this.phase + offset)
  }
}

export function lfoValue(wave: Wave, ph: number): number {
  ph -= Math.floor(ph)
  if (wave === 'tri') return ph < 0.5 ? 4 * ph - 1 : 3 - 4 * ph
  if (wave === 'square') return ph < 0.5 ? 1 : -1
  return Math.sin(TAU * ph)
}

/** The types ending in 1 are first order: 6 dB/oct, and shelves that turn over gently. */
export type BiquadType = 'lpf' | 'hpf' | 'bpf' | 'notch' | 'peak' | 'lshelf' | 'hshelf' | 'allpass' | 'lpf1' | 'hpf1' | 'lshelf1' | 'hshelf1'

/** One biquad (RBJ cookbook), direct form I with its own state. */
export class Biquad {
  b0 = 1
  b1 = 0
  b2 = 0
  a1 = 0
  a2 = 0
  private x1 = 0
  private x2 = 0
  private y1 = 0
  private y2 = 0
  on = false
  private readonly fs: number
  constructor(fs: number) {
    this.fs = fs
  }

  set(type: BiquadType, f: number, q = Math.SQRT1_2, gainDb = 0): void {
    f = Math.min(this.fs * 0.45, Math.max(10, f))
    q = Math.max(0.05, q)
    const w = (TAU * f) / this.fs
    const cw = Math.cos(w)
    const sw = Math.sin(w)
    const A = Math.pow(10, gainDb / 40)
    const alpha = sw / (2 * q)
    let b0: number, b1: number, b2: number, a0: number, a1: number, a2: number
    switch (type) {
      case 'lpf':
        b0 = (1 - cw) / 2; b1 = 1 - cw; b2 = b0; a0 = 1 + alpha; a1 = -2 * cw; a2 = 1 - alpha
        break
      case 'hpf':
        b0 = (1 + cw) / 2; b1 = -(1 + cw); b2 = b0; a0 = 1 + alpha; a1 = -2 * cw; a2 = 1 - alpha
        break
      case 'bpf':
        b0 = alpha; b1 = 0; b2 = -alpha; a0 = 1 + alpha; a1 = -2 * cw; a2 = 1 - alpha
        break
      case 'notch':
        b0 = 1; b1 = -2 * cw; b2 = 1; a0 = 1 + alpha; a1 = -2 * cw; a2 = 1 - alpha
        break
      case 'allpass':
        b0 = 1 - alpha; b1 = -2 * cw; b2 = 1 + alpha; a0 = 1 + alpha; a1 = -2 * cw; a2 = 1 - alpha
        break
      case 'peak':
        b0 = 1 + alpha * A; b1 = -2 * cw; b2 = 1 - alpha * A; a0 = 1 + alpha / A; a1 = -2 * cw; a2 = 1 - alpha / A
        break
      case 'lshelf': {
        const s = 2 * Math.sqrt(A) * (sw / (2 * Math.SQRT1_2))
        b0 = A * (A + 1 - (A - 1) * cw + s); b1 = 2 * A * (A - 1 - (A + 1) * cw); b2 = A * (A + 1 - (A - 1) * cw - s)
        a0 = A + 1 + (A - 1) * cw + s; a1 = -2 * (A - 1 + (A + 1) * cw); a2 = A + 1 + (A - 1) * cw - s
        break
      }
      case 'hshelf': {
        const s = 2 * Math.sqrt(A) * (sw / (2 * Math.SQRT1_2))
        b0 = A * (A + 1 + (A - 1) * cw + s); b1 = -2 * A * (A - 1 + (A + 1) * cw); b2 = A * (A + 1 + (A - 1) * cw - s)
        a0 = A + 1 - (A - 1) * cw + s; a1 = 2 * (A - 1 - (A + 1) * cw); a2 = A + 1 - (A - 1) * cw - s
        break
      }
      default: {
        // first order, bilinear
        const k = Math.tan(w / 2)
        b2 = a2 = 0
        if (type === 'lpf1') { b0 = b1 = k; a0 = 1 + k; a1 = k - 1 }
        else if (type === 'hpf1') { b0 = 1; b1 = -1; a0 = 1 + k; a1 = k - 1 }
        else if (type === 'lshelf1') { b0 = 1 + k * A; b1 = k * A - 1; a0 = 1 + k / A; a1 = k / A - 1 }
        else { b0 = A + k; b1 = k - A; a0 = 1 / A + k; a1 = k - 1 / A }
      }
    }
    this.b0 = b0 / a0
    this.b1 = b1 / a0
    this.b2 = b2 / a0
    this.a1 = a1 / a0
    this.a2 = a2 / a0
    this.on = true
  }

  run(x: number): number {
    if (!this.on) return x
    const y = this.b0 * x + this.b1 * this.x1 + this.b2 * this.x2 - this.a1 * this.y1 - this.a2 * this.y2
    this.x2 = this.x1
    this.x1 = x
    this.y2 = this.y1
    this.y1 = y > 1e6 || y < -1e6 || y !== y ? 0 : y
    return this.y1
  }

  reset(): void {
    this.x1 = this.x2 = this.y1 = this.y2 = 0
  }
}

/** HPF and LPF of an effect ("THRU": off), 12 dB/oct. */
export class CutFilters {
  hp: Biquad
  lp: Biquad
  constructor(fs: number) {
    this.hp = new Biquad(fs)
    this.lp = new Biquad(fs)
  }
  set(hpf: number | undefined, lpf: number | undefined): void {
    if (hpf && hpf > 0) this.hp.set('hpf', hpf)
    else this.hp.on = false
    if (lpf && lpf > 0) this.lp.set('lpf', lpf)
    else this.lp.on = false
  }
  run(x: number): number {
    return this.lp.run(this.hp.run(x))
  }
  reset(): void {
    this.hp.reset()
    this.lp.reset()
  }
}

/** The LSH, EQ and HSH bands of the modulation effects (flat at 0 dB: skipped). */
export class Eq3 {
  ls: Biquad
  pk: Biquad
  hs: Biquad
  constructor(fs: number) {
    this.ls = new Biquad(fs)
    this.pk = new Biquad(fs)
    this.hs = new Biquad(fs)
  }
  set(p: { lsF?: number; lsG?: number; eqF?: number; eqG?: number; eqQ?: number; hsF?: number; hsG?: number }): void {
    if (p.lsG) this.ls.set('lshelf', p.lsF ?? 100, Math.SQRT1_2, p.lsG)
    else this.ls.on = false
    if (p.eqG) this.pk.set('peak', p.eqF ?? 1000, p.eqQ ?? 1, p.eqG)
    else this.pk.on = false
    if (p.hsG) this.hs.set('hshelf', p.hsF ?? 8000, Math.SQRT1_2, p.hsG)
    else this.hs.on = false
  }
  run(x: number): number {
    return this.hs.run(this.pk.run(this.ls.run(x)))
  }
  reset(): void {
    this.ls.reset()
    this.pk.reset()
    this.hs.reset()
  }
}

/**
 * HI. RATIO in a feedback loop: the highs (above about 3 kHz) come back with ratio × the
 * feedback gain, the lows with all of it.
 */
export class HiDamp {
  private lp = 0
  private a: number
  ratio = 1
  constructor(fs: number) {
    this.a = Math.exp((-TAU * 3000) / fs)
  }
  run(x: number): number {
    if (this.ratio >= 1) return x
    this.lp = x + (this.lp - x) * this.a
    return this.lp + (x - this.lp) * this.ratio
  }
  reset(): void {
    this.lp = 0
  }
}

/** Envelope follower: instant attack, release over `decay` seconds (DYNA. types' DECAY). */
export class Envelope {
  env = 0
  private rel = 0.999
  private readonly fs: number
  constructor(fs: number) {
    this.fs = fs
  }
  setDecay(sec: number): void {
    this.rel = Math.exp(-1 / Math.max(1, sec * this.fs))
  }
  run(x: number): number {
    const a = x < 0 ? -x : x
    this.env = a > this.env ? a : this.env * this.rel
    return this.env
  }
}

/**
 * Pitch shifter: two read heads sweep through a delay line at the pitch ratio, crossfaded with a
 * raised-cosine window so the jumps are not heard (a delay-line shifter, 60 ms window; `precision`).
 */
export class PitchShift {
  private d: FracDelay
  private pos = 0
  private win: number
  private readonly fs: number
  ratio = 1
  constructor(fs: number) {
    this.fs = fs
    this.win = Math.round(0.06 * fs)
    this.d = new FracDelay(this.win * 2 + 4)
  }
  /** MODE 1-10, the precision: a longer window holds the pitch truer, low notes above all, and comes later (60 to 120 ms). */
  precision(mode: number): void {
    const win = Math.round((0.06 + (Math.min(10, Math.max(1, mode)) - 1) * (0.06 / 9)) * this.fs)
    this.pos *= win / this.win
    this.win = win
  }
  run(x: number): number {
    this.d.write(x)
    if (this.ratio === 1) return x
    // the read position moves at (1 − ratio) samples per sample through the window
    this.pos += 1 - this.ratio
    const w = this.win
    if (this.pos >= w) this.pos -= w
    if (this.pos < 0) this.pos += w
    const p2 = this.pos + w / 2 >= w ? this.pos - w / 2 : this.pos + w / 2
    const g1 = 0.5 - 0.5 * Math.cos((TAU * this.pos) / w)
    const g2 = 0.5 - 0.5 * Math.cos((TAU * p2) / w)
    return this.d.read(this.pos) * g1 + this.d.read(p2) * g2
  }
  reset(): void {
    this.d.clear()
    this.pos = 0
  }
}

export type DistType = 'DST1' | 'DST2' | 'OVD1' | 'OVD2' | 'CRUNCH'

/** Distortion curves: DST hard, OVD soft, CRUNCH asymmetric (DST TYPE). */
export function shape(type: string, x: number): number {
  switch (type) {
    case 'DST1':
      return x > 1 ? 1 : x < -1 ? -1 : x * (1.5 - 0.5 * x * x)
    case 'DST2':
      return x > 0.7 ? 0.7 + 0.3 * Math.tanh((x - 0.7) * 3) : x < -0.7 ? -0.7 + 0.3 * Math.tanh((x + 0.7) * 3) : x
    case 'OVD2':
      return x / (1 + Math.abs(x))
    case 'CRUNCH':
      return x >= 0 ? Math.tanh(x) : Math.tanh(x * 0.6) / 0.6 * 0.8
    default: // OVD1
      return Math.tanh(x)
  }
}

/**
 * A feed-forward compressor (also expander below its threshold with ratio < 1): threshold and
 * knee in dB, attack/release in seconds; gain computed per sample from a peak detector.
 */
export class Compressor {
  thr = 0
  ratio = 1
  knee = 0
  makeup = 1
  expand = false
  private att = 0
  private rel = 0
  private gDb = 0
  private env = 0
  /** Linear level where the knee starts, for the threshold and knee it was worked out for. */
  private kneeLin = 0
  private kneeFor = NaN
  /** Lowest gain since the last read, dB (for meters). */
  minDb = 0
  private readonly fs: number
  constructor(fs: number) {
    this.fs = fs
  }
  /** The lowest gain since the last read (dB ≤ 0); the next read starts again. */
  takeMin(): number {
    const m = this.minDb
    this.minDb = 0
    return m
  }
  setTimes(attack: number, release: number): void {
    this.att = Math.exp(-1 / Math.max(1, attack * this.fs))
    this.rel = Math.exp(-1 / Math.max(1, release * this.fs))
  }
  /** Gain (linear) for a detector level `lvl` (linear peak). */
  gain(lvl: number): number {
    // the detector holds the peaks and falls with RELEASE: a tone is measured at its peak level
    this.env = lvl > this.env ? lvl : this.env * this.rel
    // under the knee with no reduction left: nothing to compute
    if (!this.expand && this.gDb === 0) {
      if (this.kneeFor !== this.thr + this.knee * 1000) {
        this.kneeFor = this.thr + this.knee * 1000
        this.kneeLin = Math.pow(10, (this.thr - this.knee / 2) / 20)
      }
      if (this.env < this.kneeLin) return this.makeup
    }
    const db = this.env > 1e-9 ? 20 * Math.log10(this.env) : -180
    const over = db - this.thr
    let target = 0
    if (this.expand) {
      if (over < 0) target = Math.max(-80, over * (this.ratio - 1))
    } else if (this.ratio > 1) {
      const k = this.knee
      if (k > 0 && over > -k / 2 && over < k / 2) target = ((1 / this.ratio - 1) * (over + k / 2) ** 2) / (2 * k)
      else if (over >= k / 2) target = over * (1 / this.ratio - 1)
    }
    // the gain falls with ATTACK and comes back with RELEASE
    const c = target < this.gDb ? this.att : this.rel
    this.gDb = target + (this.gDb - target) * c
    // back within a hair of no reduction: exactly none (the fast path above takes over)
    if (target === 0 && this.gDb > -1e-4) this.gDb = 0
    if (this.gDb < this.minDb) this.minDb = this.gDb
    return Math.pow(10, this.gDb / 20) * this.makeup
  }
  reset(): void {
    this.gDb = 0
    this.env = 0
  }
}

/** Linear gain of a dB value; -Infinity and below -180 dB are silence. */
export const dbGain = (db: number): number => (db <= -180 ? 0 : Math.pow(10, db / 20))
