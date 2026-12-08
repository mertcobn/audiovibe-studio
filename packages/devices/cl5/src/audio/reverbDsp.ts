// The reverb of the effect racks (Mert, 15th session: "reverb çalışsın", tone does not matter, it
// must never distort or drop out). A small Freeverb-type stereo reverb: a pre-delay (INI. DLY),
// eight damped comb filters and four all-pass filters per side, with the comb feedback set from
// REV TIME (time to fall 60 dB). Three tones by effect type: HALL (large, darker), ROOM (small),
// PLATE (dense, brighter). Mono in (the rack's inputs summed, model/reverb.ts), stereo out.
// The real REV-X and REVERB algorithms and their other parameters are not modelled.
//
// Pure code without side effects: the mixing worklet (mixWorklet.ts) runs it.

export type ReverbTone = 'hall' | 'room' | 'plate'

export interface ReverbSettings {
  tone: ReverbTone
  /** REV TIME, seconds. */
  time: number
  /** INI. DLY, seconds. */
  preDelay: number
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
  plate: { size: 0.72, damp: 0.08, diffusion: 0.62, lowpass: 0, makeUp: [1.3, 4] },
}

/** Longest pre-delay (INI. DLY of the REVERB types, RM Data List). */
const MAX_PRE_DELAY = 0.5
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
  constructor(n: number) {
    this.buf = new Float32Array(n)
  }
  clear() {
    this.buf.fill(0)
    this.store = 0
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
  /** Render blocks since the input and the tail went silent. */
  private quiet = 0
  /** True while there is anything to compute (input or a ringing tail). */
  active = false

  constructor(sampleRate: number) {
    this.fs = sampleRate
    this.pre = new Float32Array(Math.ceil(MAX_PRE_DELAY * sampleRate) + 2)
  }

  /** New settings. A new tone rebuilds the filters (the caller crossfades from another Reverb, mixWorklet.ts). */
  configure(s: ReverbSettings): void {
    const old = this.settings
    if (!old || old.tone !== s.tone) {
      const t = TONES[s.tone]
      const scale = (t.size * this.fs) / 44100
      this.left = new Side(scale, 0)
      this.right = new Side(scale, SPREAD)
      this.diffusion = t.diffusion
      this.lpCoef = t.lowpass ? Math.exp((-2 * Math.PI * t.lowpass) / this.fs) : 0
      this.active = false
      this.quiet = 0
    }
    const t = TONES[s.tone]
    const time = Math.max(0.05, s.time)
    let energy = 0
    for (const side of [this.left, this.right])
      for (const c of side.combs) {
        // a comb of N samples loses 60 dB in REV TIME: g^(time*fs/N) = 0.001
        c.feedback = Math.min(MAX_FEEDBACK, Math.pow(10, (-3 * c.buf.length) / (time * this.fs)))
        c.damp = t.damp
        if (side === this.left) energy += 1 / (1 - c.feedback * c.feedback)
      }
    // about the input's level at the output, whatever REV TIME: white noise in gives the same RMS out
    const decade = Math.log10(Math.min(30, Math.max(0.3, time)))
    this.inGain = Math.pow(10, (t.makeUp[0] + t.makeUp[1] * decade) / 20) / Math.sqrt(energy)
    this.preTarget = Math.min(MAX_PRE_DELAY, Math.max(0, s.preDelay)) * this.fs
    if (!old) this.preNow = this.preTarget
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
    let peak = 0
    for (let n = 0; n < frames; n++) {
      // pre-delay with a gliding, interpolated read: changing INI. DLY does not click
      pre[this.preW] = input[n]
      this.preNow += (this.preTarget - this.preNow) * 0.0005
      let rp = this.preW - this.preNow
      if (rp < 0) rp += preLen
      const i0 = Math.floor(rp)
      const f = rp - i0
      const x = (pre[i0] * (1 - f) + pre[i0 + 1 >= preLen ? 0 : i0 + 1] * f) * g
      this.preW = this.preW + 1 >= preLen ? 0 : this.preW + 1
      const l = runSide(L, x, diff, lpc)
      const r = runSide(R, x, diff, lpc)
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
      if (++this.quiet * frames > this.preNow + 2 * this.left.combs[COMBS.length - 1].buf.length + 4 * frames) this.reset()
    } else this.quiet = 0
  }
}

function runSide(s: Side, x: number, diff: number, lpc: number): number {
  let out = 0
  const combs = s.combs
  for (let k = 0; k < combs.length; k++) {
    const c = combs[k]
    const y = c.buf[c.i]
    c.store = y * (1 - c.damp) + c.store * c.damp
    let w = x + c.store * c.feedback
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
