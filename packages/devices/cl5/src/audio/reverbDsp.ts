// The reverb of the effect racks (Mert, 15th session: "reverb çalışsın", tone does not matter, it
// must never distort or drop out). A small Freeverb-type stereo reverb: a pre-delay (INI. DLY),
// eight damped comb filters and four all-pass filters per side, with the comb feedback set from
// REV TIME (time to fall 60 dB). Four tones by effect type: HALL (large, darker), ROOM (small),
// STAGE (between them, brighter than the hall), PLATE (dense, brighter). Mono in (the rack's inputs summed, model/reverb.ts), stereo out.
// The real REV-X and REVERB algorithms are not modelled; their parameters act on this one
// (RM p261-262): HI. RATIO and LO. RATIO set how long the highs and the lows below LO.FREQ ring
// against REV TIME (a filter in each comb loop), DIFF. the all-pass diffusion, ROOM SIZE the delay
// lengths, DENSITY how many combs run, E/R DLY and E/R BAL. a set of early reflections and the
// delay between them and the reverb, HPF/LPF the reverb sound, GATE LVL/ATTACK/HOLD/DECAY a gate
// opened by the input level. Missing parameters keep the tone's own sound.
//
// Pure code without side effects: the mixing worklet (mixWorklet.ts) runs it.

export type ReverbTone = 'hall' | 'room' | 'stage' | 'plate'

export interface ReverbSettings {
  tone: ReverbTone
  /** REV TIME, seconds. */
  time: number
  /** INI. DLY, seconds. */
  preDelay: number
  /** HI. RATIO: decay time of the highs against REV TIME, 0.1-1 (missing: the tone's damping). */
  hiRatio?: number
  /** LO. RATIO: decay time of the lows against REV TIME, 0.1-2.4 (the X32's Lo Mult to 10); LO.FREQ, Hz (missing: 1, 200 Hz). */
  loRatio?: number
  loFreq?: number
  /** DIFF., 0-10 (missing: the tone's). */
  diffusion?: number
  /** ROOM SIZE as a scale of the delay lengths, about 0.3-1.3 (missing: 1). */
  size?: number
  /** DENSITY, 0-1: share of the combs that run (missing: all). */
  density?: number
  /** E/R DLY, seconds: the reverb starts this long after the early reflections. */
  erDelay?: number
  /** E/R BAL., 0-1: 0 reverb only, 1 early reflections only (missing: 0). */
  erBal?: number
  /** HPF, LPF of the reverb sound, Hz (0 or missing: THRU). */
  hpf?: number
  lpf?: number
  /** Gate on the reverb sound, opened by the input: level dB, attack, hold, decay in seconds. */
  gate?: { level: number; attack: number; hold: number; decay: number } | null
  /**
   * REV-X DECAY, the envelope of the reverb (RM Data List: 0-53): how slowly the late reverb swells in
   * after a sound starts, seconds (0 or missing: at once). TODO(verify) against a real REV-X.
   */
  envelope?: number
}

/** Freeverb's tuning at 44.1 kHz (Jezar at Dreampoint, public domain). */
const COMBS = [1116, 1188, 1277, 1356, 1422, 1491, 1557, 1617]
const ALLPASSES = [556, 441, 341, 225]
const SPREAD = 23

/** Size (delay lengths), damping in the comb loops, all-pass feedback and output low-pass per tone. */
/** makeUp: dB at REV TIME 1 s and dB per decade of REV TIME, measured (reverbDsp.test.ts): the damping loses more the longer the tail. */
const TONES: Record<ReverbTone, { size: number; damp: number; diffusion: number; lowpass: number; makeUp: [number, number] }> = {
  hall: { size: 1.0, damp: 0.42, diffusion: 0.5, lowpass: 6500, makeUp: [6, 4.8] },
  room: { size: 0.55, damp: 0.3, diffusion: 0.5, lowpass: 9000, makeUp: [5.5, 4.7] },
  // "designed for vocals" (RM Effect Type List): between hall and room, brighter than the hall. TODO(verify)
  stage: { size: 0.82, damp: 0.34, diffusion: 0.56, lowpass: 8000, makeUp: [6, 4.8] },
  plate: { size: 0.72, damp: 0.08, diffusion: 0.62, lowpass: 0, makeUp: [1.3, 4] },
}

/** Longest pre-delay (INI. DLY of the REVERB types, RM Data List) plus the longest E/R DLY and early reflection. */
const MAX_PRE_DELAY = 0.5
const MAX_ER = 0.1 + 0.08
/** Early reflections: times (s, before ROOM SIZE) and gains, alternating sides. */
const ER_TAPS: [number, number][] = [
  [0.0043, 0.84],
  [0.0101, -0.62],
  [0.0167, 0.53],
  [0.0229, -0.41],
  [0.0311, 0.35],
  [0.0397, -0.27],
  [0.0503, 0.21],
  [0.0613, -0.15],
]
/** Comb feedback never reaches 1: even REV TIME 99 s stays stable. */
const MAX_FEEDBACK = 0.9995
/** Output limit: an effect return fed back into its own effect (RM p138 NOTE) cannot run away. */
const LIMIT = 4

class Comb {
  buf: Float32Array
  i = 0
  store = 0
  feedback = 0.8
  damp = 0.3
  /** LO. RATIO: the lows below LO.FREQ (one-pole) get this extra loop gain − 1 (0: none). */
  low = 0
  lowStore = 0
  constructor(n: number) {
    this.buf = new Float32Array(n)
  }
  clear() {
    this.buf.fill(0)
    this.store = 0
    this.lowStore = 0
  }
}

class Allpass {
  buf: Float32Array
  i = 0
  constructor(n: number) {
    this.buf = new Float32Array(n)
  }
}

class Side {
  combs: Comb[]
  allpasses: Allpass[]
  lp = 0
  constructor(scale: number, extra: number) {
    this.combs = COMBS.map((n) => new Comb(Math.max(1, Math.round((n + extra) * scale))))
    this.allpasses = ALLPASSES.map((n) => new Allpass(Math.max(1, Math.round((n + extra) * scale))))
  }
}

export class Reverb {
  private fs: number
  private settings: ReverbSettings | null = null
  private left!: Side
  private right!: Side
  private pre: Float32Array
  private preW = 0
  /** Pre-delay in samples: current (glides) and target. */
  private preNow = 0
  private preTarget = 0
  private inGain = 0
  private diffusion = 0.5
  private lpCoef = 0
  /** Combs that run per side (DENSITY). */
  private combsOn = COMBS.length
  private lowCoef = 0
  /** Reverb input: after E/R DLY (samples, beyond INI. DLY); early reflections: taps and their mix. */
  private erDelay = 0
  private erBal = 0
  private erTaps: Float64Array = new Float64Array(0)
  private erGains: Float64Array = new Float64Array(0)
  /** Output filters (biquads per side: b0 b1 b2 a1 a2 and two states each). */
  private hp: Float64Array | null = null
  private lp: Float64Array | null = null
  private filt = new Float64Array(8)
  /** Gate: open level (linear), attack/decay steps per sample, hold samples; detector and gain now. */
  private gate: { open: number; att: number; dec: number; hold: number } | null = null
  private gateEnv = 0
  private gateGain = 1
  private gateHeld = 0
  /** REV-X DECAY: input envelope (fast: follows the input; slow: rises over `swell`), per-sample coefficients. */
  private envFast = 0
  private envSlow = 0
  private swell = 0
  private envRel = 0
  /** Render blocks since the input and the tail went silent. */
  private quiet = 0
  /** True while there is anything to compute (input or a ringing tail). */
  active = false

  constructor(sampleRate: number) {
    this.fs = sampleRate
    this.pre = new Float32Array(Math.ceil((MAX_PRE_DELAY + MAX_ER) * sampleRate) + 2)
  }

  /** New settings. A new tone rebuilds the filters (the caller crossfades from another Reverb, mixWorklet.ts). */
  configure(s: ReverbSettings): void {
    const old = this.settings
    if (!old || old.tone !== s.tone || (old.size ?? 1) !== (s.size ?? 1)) {
      const t = TONES[s.tone]
      const scale = (t.size * Math.min(1.5, Math.max(0.2, s.size ?? 1)) * this.fs) / 44100
      this.left = new Side(scale, 0)
      this.right = new Side(scale, SPREAD)
      this.diffusion = t.diffusion
      this.lpCoef = t.lowpass ? Math.exp((-2 * Math.PI * t.lowpass) / this.fs) : 0
      this.active = false
      this.quiet = 0
    }
    const t = TONES[s.tone]
    const time = Math.max(0.05, s.time)
    if (s.diffusion !== undefined) this.diffusion = 0.1 + 0.06 * Math.min(10, Math.max(0, s.diffusion))
    else this.diffusion = t.diffusion
    this.combsOn = s.density === undefined ? COMBS.length : Math.max(2, Math.round(2 + 6 * Math.min(1, Math.max(0, s.density))))
    const loRatio = Math.min(10, Math.max(0.1, s.loRatio ?? 1))
    this.lowCoef = Math.exp((-2 * Math.PI * Math.min(18000, Math.max(20, s.loFreq ?? 200))) / this.fs)
    let energy = 0
    for (const side of [this.left, this.right])
      side.combs.forEach((c, k) => {
        // a comb of N samples loses 60 dB in REV TIME: g^(time*fs/N) = 0.001
        const g = Math.min(MAX_FEEDBACK, Math.pow(10, (-3 * c.buf.length) / (time * this.fs)))
        c.feedback = g
        if (s.hiRatio !== undefined) {
          // the highs ring HI. RATIO × REV TIME: loop gain at the top g^(1/h) = g·(1−d)/(1+d)
          const r = Math.pow(g, 1 / Math.min(1, Math.max(0.1, s.hiRatio)) - 1)
          c.damp = (1 - r) / (1 + r)
        } else c.damp = t.damp
        // the lows ring LO. RATIO × REV TIME: loop gain g^(1/l) there, never past MAX_FEEDBACK
        c.low = loRatio === 1 ? 0 : Math.min(MAX_FEEDBACK, Math.pow(g, 1 / loRatio)) / g - 1
        if (side === this.left && k < this.combsOn) energy += 1 / (1 - c.feedback * c.feedback)
      })
    // about the input's level at the output, whatever REV TIME: white noise in gives the same RMS out
    const decade = Math.log10(Math.min(30, Math.max(0.3, time)))
    this.inGain = Math.pow(10, (t.makeUp[0] + t.makeUp[1] * decade) / 20) / Math.sqrt(energy)
    this.preTarget = Math.min(MAX_PRE_DELAY, Math.max(0, s.preDelay)) * this.fs
    if (!old) this.preNow = this.preTarget
    this.erDelay = Math.round(Math.min(0.1, Math.max(0, s.erDelay ?? 0)) * this.fs)
    this.erBal = Math.min(1, Math.max(0, s.erBal ?? 0))
    const size = Math.min(1.5, Math.max(0.2, s.size ?? 1)) * t.size
    this.erTaps = Float64Array.from(ER_TAPS, ([d]) => Math.round(d * size * this.fs))
    this.erGains = Float64Array.from(ER_TAPS, ([, g]) => g)
    const hpf = s.hpf && s.hpf > 0 ? s.hpf : 0
    const lpf = s.lpf && s.lpf > 0 && s.lpf < this.fs * 0.45 ? s.lpf : 0
    this.hp = hpf ? biquad(this.fs, hpf, true) : null
    this.lp = lpf ? biquad(this.fs, lpf, false) : null
    const ev = s.envelope && Number.isFinite(s.envelope) ? Math.min(0.5, Math.max(0, s.envelope)) : 0
    this.swell = ev > 0 ? 1 - Math.exp(-1 / (ev * this.fs)) : 0
    this.envRel = Math.exp(-1 / (0.3 * this.fs))
    const gt = s.gate
    if (gt && Number.isFinite(gt.level)) {
      const step = (sec: number) => 1 / Math.max(1, sec * this.fs)
      this.gate = { open: Math.pow(10, gt.level / 20), att: step(gt.attack), dec: step(gt.decay), hold: Math.round(Math.max(0, gt.hold) * this.fs) }
    } else {
      this.gate = null
      this.gateGain = 1
    }
    this.settings = { ...s }
  }

  /** Silence and an empty tail (a rack whose reverb is removed). */
  reset(): void {
    if (!this.settings) return
    for (const side of [this.left, this.right]) {
      side.combs.forEach((c) => c.clear())
      side.allpasses.forEach((a) => a.buf.fill(0))
      side.lp = 0
    }
    this.pre.fill(0)
    this.filt.fill(0)
    this.gateEnv = 0
    this.envFast = 0
    this.envSlow = 0
    this.gateGain = this.gate ? 0 : 1
    this.gateHeld = 0
    // nothing is in the pre-delay now: it may jump to its target
    this.preNow = this.preTarget
    this.active = false
    this.quiet = 0
  }

  /**
   * One block: `input` (mono) → `outL`, `outR`. `silentIn` says the input is all zero; after the
   * tail has died away nothing is computed and the outputs are zero.
   */
  process(input: Float32Array, outL: Float32Array, outR: Float32Array, silentIn: boolean): void {
    const frames = input.length
    if (!this.settings || (silentIn && !this.active)) {
      outL.fill(0)
      outR.fill(0)
      return
    }
    this.active = true
    const pre = this.pre
    const preLen = pre.length
    const g = this.inGain
    const diff = this.diffusion
    const lpc = this.lpCoef
    const L = this.left
    const R = this.right
    const on = this.combsOn
    const lowC = this.lowCoef
    const erBal = this.erBal
    const revGain = 1 - erBal
    const erD = this.erDelay
    const taps = this.erTaps
    const gains = this.erGains
    const hp = this.hp
    const lp = this.lp
    const z = this.filt
    const gate = this.gate
    let peak = 0
    for (let n = 0; n < frames; n++) {
      // pre-delay with a gliding, interpolated read: changing INI. DLY does not click
      pre[this.preW] = input[n]
      this.preNow += (this.preTarget - this.preNow) * 0.0005
      let rp = this.preW - this.preNow - erD
      if (rp < 0) rp += preLen
      if (rp < 0) rp += preLen
      const i0 = Math.floor(rp)
      const f = rp - i0
      const x = (pre[i0] * (1 - f) + pre[i0 + 1 >= preLen ? 0 : i0 + 1] * f) * g
      let l = 0
      let r = 0
      if (revGain > 0) {
        l = runSide(L, x, diff, lpc, on, lowC) * revGain
        r = runSide(R, x, diff, lpc, on, lowC) * revGain
        if (this.swell > 0) {
          // REV-X DECAY: the late reverb swells in as a slow envelope catches up with the input's
          const a = input[n] < 0 ? -input[n] : input[n]
          this.envFast = a > this.envFast ? a : this.envFast * this.envRel
          this.envSlow += (this.envFast - this.envSlow) * this.swell
          if (this.envSlow > this.envFast) this.envSlow = this.envFast
          const k = this.envFast > 1e-9 ? this.envSlow / this.envFast : 1
          l *= k
          r *= k
        }
      }
      if (erBal > 0) {
        // early reflections after INI. DLY, alternating L and R
        const base = this.preW - Math.round(this.preNow)
        for (let k = 0; k < taps.length; k++) {
          let p = base - taps[k]
          while (p < 0) p += preLen
          const v = pre[p] * gains[k] * erBal
          if (k & 1) r += v
          else l += v
        }
      }
      this.preW = this.preW + 1 >= preLen ? 0 : this.preW + 1
      if (hp) {
        l = runBiquad(hp, z, 0, l)
        r = runBiquad(hp, z, 2, r)
      }
      if (lp) {
        l = runBiquad(lp, z, 4, l)
        r = runBiquad(lp, z, 6, r)
      }
      if (gate) {
        // the input opens the gate; it stays open HOLD, then closes over DECAY
        const a = input[n] < 0 ? -input[n] : input[n]
        this.gateEnv = a > this.gateEnv ? a : this.gateEnv * 0.9995
        if (this.gateEnv >= gate.open) {
          this.gateHeld = gate.hold
          this.gateGain = Math.min(1, this.gateGain + gate.att)
        } else if (this.gateHeld > 0) this.gateHeld--
        else this.gateGain = Math.max(0, this.gateGain - gate.dec)
        l *= this.gateGain
        r *= this.gateGain
      }
      outL[n] = l
      outR[n] = r
      const a = (l < 0 ? -l : l) + (r < 0 ? -r : r)
      if (a > peak || a !== a) peak = a
    }
    // a broken number (NaN compares false) never reaches the mixer: start again from silence
    if (!(peak < LIMIT * 8)) {
      this.reset()
      outL.fill(0)
      outR.fill(0)
      return
    }
    // quiet for longer than the pre-delay and the longest comb can still hold a sound
    if (silentIn && peak < 1e-6) {
      if (++this.quiet * frames > this.preNow + this.erDelay + 2 * this.left.combs[COMBS.length - 1].buf.length + 4 * frames) this.reset()
    } else this.quiet = 0
  }
}

/** A 2nd-order Butterworth high- or low-pass (cookbook, Q 1/√2): b0 b1 b2 a1 a2. */
function biquad(fs: number, f: number, high: boolean): Float64Array {
  const w = (2 * Math.PI * f) / fs
  const cw = Math.cos(w)
  const alpha = Math.sin(w) * Math.SQRT1_2
  const a0 = 1 + alpha
  const b0 = (high ? (1 + cw) / 2 : (1 - cw) / 2) / a0
  return Float64Array.of(b0, (high ? -(1 + cw) : 1 - cw) / a0, b0, (-2 * cw) / a0, (1 - alpha) / a0)
}

function runBiquad(c: Float64Array, z: Float64Array, k: number, v: number): number {
  const o = c[0] * v + z[k]
  z[k] = c[1] * v - c[3] * o + z[k + 1]
  z[k + 1] = c[2] * v - c[4] * o
  return o
}

function runSide(s: Side, x: number, diff: number, lpc: number, on: number, lowC: number): number {
  let out = 0
  const combs = s.combs
  for (let k = 0; k < on; k++) {
    const c = combs[k]
    const y = c.buf[c.i]
    c.store = y * (1 - c.damp) + c.store * c.damp
    let fb = c.store
    if (c.low !== 0) {
      // LO. RATIO: the lows of the loop get their own gain
      c.lowStore = fb + (c.lowStore - fb) * lowC
      fb += c.lowStore * c.low
    }
    let w = x + fb * c.feedback
    if (w > LIMIT) w = LIMIT
    else if (w < -LIMIT) w = -LIMIT
    c.buf[c.i] = w
    if (++c.i >= c.buf.length) c.i = 0
    out += y
  }
  const aps = s.allpasses
  for (let k = 0; k < aps.length; k++) {
    const a = aps[k]
    // a true all-pass (Schroeder): v = x + g·v[n−N], y = −g·v + v[n−N]; the level stays the same
    const b = a.buf[a.i]
    const v = out + b * diff
    a.buf[a.i] = v
    out = b - v * diff
    if (++a.i >= a.buf.length) a.i = 0
  }
  if (lpc) {
    s.lp = out + (s.lp - out) * lpc
    out = s.lp
  }
  if (out > LIMIT) return LIMIT
  if (out < -LIMIT) return -LIMIT
  return out
}
