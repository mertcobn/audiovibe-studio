// The processors of the virtual racks as the mixer runs them (mixWorklet.ts): one unit per rack
// side (L = unit A, R = unit B). A rack whose unit does nothing (GEQ flat, PEQ flat, OFF, BLANK)
// has no settings: the console passes its input without the mixer touching it.
//
//   31BandGEQ, Flex15GEQ  one peaking filter per raised or lowered band, at the ISO 1/3-octave
//                         frequencies (geq.ts GEQ_FREQS), Q 4.32 (one third of an octave).
//                         TODO(verify) Yamaha's GEQ band shape is not published.
//   8BandPEQ              eight peaking bands (BYPASS skips one), HPF and LPF -6/-12/-18/-24 dB/oct
//                         (1st- and 2nd-order Butterworth sections), three notches (RM p132-134).
//   PREMIUM RACK          the seven processors of premiumDsp.ts (RM p145-152).
//   Automixer             Dugan gain sharing (RM p135-137): in each group the auto channels share
//                         one gain; a channel's share is its (weighted) power over the group's sum,
//                         so one talker gets 0 dB, two equal talkers -3 dB each, and with nobody
//                         talking every channel sits at -10·log10(N) dB. The channels of one
//                         Automixer are separate rack units: each reads the others' levels of the
//                         last quantum (AutomixBus).
//
// Runs in the AudioWorkletGlobalScope too: no imports with side effects.

import { biquadMag, FilterStage, hpf1, pass2, peaking, type Biquad } from './eqDsp'
import { makePremium, type PremiumProc, type PremiumSettingsParams } from './premiumDsp'

/** ISO band centres of the GEQ, Hz (model/geq.ts GEQ_FREQS). */
export const GEQ_HZ = [20, 25, 31.5, 40, 50, 63, 80, 100, 125, 160, 200, 250, 315, 400, 500, 630, 800, 1000, 1250, 1600, 2000, 2500, 3150, 4000, 5000, 6300, 8000, 10000, 12500, 16000, 20000]
const GEQ_Q = 4.32

/** What a PEQ unit holds (model/peq.ts PeqUnit). */
export interface PeqUnitLike {
  bands: { q: number; freq: number; gain: number; bypass: boolean }[]
  hpf: { on: boolean; freq: number; slope: number }
  lpf: { on: boolean; freq: number; slope: number }
  notch: { on: boolean; q: number; freq: number }[]
}

/** One Automixer channel (model/automix.ts): its group (0-2), the mode in effect, weight in dB, the group's master MUTE. */
export interface AutomixChannelProc {
  kind: 'automix'
  ch: number
  group: number
  mode: 'man' | 'auto' | 'mute'
  weight: number
  mute: boolean
}

/** A premium processor (model/premium.ts): its type and parameters. */
export interface PremiumProcSettings {
  kind: 'premium'
  type: string
  params: PremiumSettingsParams
  /** STEREO mount: both sides run linked (the mixer gives each the louder side's level). */
  stereo?: boolean
}

/** One rack unit as the model gives it (model/rackProc.ts). */
export type RackSideProc = { kind: 'geq'; bands: number[] } | { kind: 'peq'; unit: PeqUnitLike } | PremiumProcSettings | AutomixChannelProc

/** One rack unit as the mixer runs it. */
export type RackSideSettings = { kind: 'eq'; biquads: Biquad[] } | PremiumProcSettings | AutomixChannelProc

/** Most filters one EQ unit needs: 31 GEQ bands. */
const MAX_FILTERS = 31

/** GEQ bands as filters; null when flat. Equal neighbours are corrected so each reaches its setting. */
export function geqDesign(fs: number, bands: number[]): Biquad[] | null {
  const used = bands.map((g, i) => [g, i] as const).filter(([g]) => g !== 0 && Number.isFinite(g))
  if (!used.length) return null
  // The bands overlap: a few passes lower each band's own gain by what its neighbours add at its
  // centre, so a group of raised bands is not louder than its faders (as the GEQ graph shows).
  let gains = used.map(([g]) => g)
  for (let pass = 0; pass < 4; pass++) {
    const qs = used.map(([, i], k) => peaking(fs, GEQ_HZ[i], GEQ_Q, gains[k]))
    gains = used.map(([g, i], k) => {
      let others = 0
      qs.forEach((q, j) => j !== k && (others += 20 * Math.log10(biquadMag(q, GEQ_HZ[i], fs))))
      return Math.max(-24, Math.min(24, g - others * 0.5 + (gains[k] - g) * 0.5))
    })
  }
  return used.map(([, i], k) => peaking(fs, GEQ_HZ[i], GEQ_Q, gains[k]))
}

/** 1st-order low-pass (-6 dB/oct), bilinear transform. */
function lpf1(fs: number, f: number): Biquad {
  const k = Math.tan((Math.PI * Math.min(Math.max(f, 10), fs * 0.49)) / fs)
  return [k / (1 + k), k / (1 + k), 0, (k - 1) / (k + 1), 0]
}

/** Cookbook notch. */
function notch(fs: number, f: number, q: number): Biquad {
  const w = (2 * Math.PI * Math.min(Math.max(f, 10), fs * 0.49)) / fs
  const alpha = Math.sin(w) / (2 * Math.max(q, 0.1))
  const a0 = 1 + alpha
  const cw = Math.cos(w)
  return [1 / a0, (-2 * cw) / a0, 1 / a0, (-2 * cw) / a0, (1 - alpha) / a0]
}

/** HPF/LPF at -6 … -24 dB/oct as 1st- and 2nd-order sections. */
function slopeFilters(fs: number, f: number, slope: number, high: boolean): Biquad[] {
  const order = Math.max(1, Math.min(4, Math.round(-slope / 6)))
  const out: Biquad[] = []
  for (let k = 0; k < Math.floor(order / 2); k++) out.push(pass2(fs, f, high))
  if (order % 2) out.push(high ? hpf1(fs, f) : lpf1(fs, f))
  return out
}

/** The filters of an 8BandPEQ unit; null when it changes nothing. */
export function peqDesign(fs: number, u: PeqUnitLike): Biquad[] | null {
  const out: Biquad[] = []
  if (u.hpf.on) out.push(...slopeFilters(fs, u.hpf.freq, u.hpf.slope, true))
  if (u.lpf.on) out.push(...slopeFilters(fs, u.lpf.freq, u.lpf.slope, false))
  for (const b of u.bands) if (!b.bypass && b.gain !== 0) out.push(peaking(fs, b.freq, b.q, Math.max(-18, Math.min(18, b.gain))))
  for (const n of u.notch) if (n.on) out.push(notch(fs, n.freq, n.q))
  return out.length ? out : null
}

/** Response of a filter list in dB (the GEQ and PEQ graphs). */
export function cascadeDb(qs: Biquad[], f: number, fs: number): number {
  let m = 1
  for (const q of qs) m *= biquadMag(q, f, fs)
  return 20 * Math.log10(m)
}

/** A rack unit's settings for the mixer; null: the unit passes its input untouched. */
export function rackSideSettings(p: RackSideProc | null, fs: number): RackSideSettings | null {
  if (!p) return null
  if (p.kind === 'premium' || p.kind === 'automix') return p
  const biquads = p.kind === 'geq' ? geqDesign(fs, p.bands) : peqDesign(fs, p.unit)
  return biquads ? { kind: 'eq', biquads: biquads.slice(0, MAX_FILTERS) } : null
}

/** Channels of the Automixer (16ch module). */
export const AUTOMIX_CH = 16
/** Level below which a channel counts as silent, power (-90 dBFS): with nobody talking the shares are equal. */
const AUTOMIX_FLOOR = 1e-9

/** What the channels of one mixer's Automixer share: each channel's weighted power and when it last ran. */
export class AutomixBus {
  power = new Float64Array(AUTOMIX_CH)
  group = new Int8Array(AUTOMIX_CH).fill(-1)
  /** Frame count when the channel last ran in auto mode (-1: never). */
  seen = new Float64Array(AUTOMIX_CH).fill(-1)
  /** Each channel's automix gain now (the gain meters). */
  gain = new Float32Array(AUTOMIX_CH).fill(1)
  frame = 0
  /** Called once per render quantum, before any channel runs. */
  tick(frames: number): void {
    this.frame += frames
  }
  /** The share of channel ch: sqrt(its power over the sum of its group's auto channels that ran lately). */
  share(ch: number): number {
    const g = this.group[ch]
    let sum = 0
    for (let k = 0; k < AUTOMIX_CH; k++) if (this.group[k] === g && this.seen[k] >= this.frame - 512) sum += this.power[k] + AUTOMIX_FLOOR
    return sum > 0 ? Math.sqrt((this.power[ch] + AUTOMIX_FLOOR) / sum) : 1
  }
}

/** One Automixer channel in the mixer. */
class AutomixUnit {
  s: AutomixChannelProc | null = null
  private env = 0
  g = 1
  private readonly fs: number
  private readonly bus: AutomixBus
  constructor(fs: number, bus: AutomixBus) {
    this.fs = fs
    this.bus = bus
  }
  process(x: Float32Array, out: Float32Array, frames: number): void {
    const s = this.s!
    const bus = this.bus
    let e = 0
    for (let i = 0; i < frames; i++) e += x[i] * x[i]
    e /= frames
    // level detector: about 30 ms
    this.env += (e - this.env) * (1 - Math.exp(-frames / (0.03 * this.fs)))
    let target = 1
    if (s.mute || s.mode === 'mute') target = 0
    else if (s.mode === 'auto') {
      bus.power[s.ch] = this.env * Math.pow(10, s.weight / 10)
      bus.group[s.ch] = s.group
      bus.seen[s.ch] = bus.frame
      target = bus.share(s.ch)
    }
    if (s.mode !== 'auto') bus.seen[s.ch] = -1
    // the gain glides: 5 ms; the master MUTE fades out in 0.5 s (RM p137)
    const c = 1 - Math.exp(-1 / ((s.mute ? 0.12 : 0.005) * this.fs))
    let g = this.g
    for (let i = 0; i < frames; i++) {
      g += (target - g) * c
      out[i] = x[i] * g
    }
    this.g = g < 1e-6 && target === 0 ? 0 : g
    bus.gain[s.ch] = this.g
  }
  reset(): void {
    this.env = 0
    this.g = 1
  }
}

/** One rack unit in the mixer. */
/** One rack unit in the mixer. */
export class RackSide {
  private s: RackSideSettings | null = null
  private eq = new FilterStage(MAX_FILTERS)
  private designed = false
  private prem: PremiumProc | null = null
  private premType = ''
  private auto: AutomixUnit | null = null
  /** Frames since the input last had sound (premium and automix units: their tail). */
  private quiet = 0
  /** Peaks of the input and output since the last meter reading (premium and automix units). */
  private inPk = 0
  private outPk = 0
  readonly fs: number
  private readonly bus: AutomixBus | null

  constructor(fs: number, bus: AutomixBus | null = null) {
    this.fs = fs
    this.bus = bus
  }

  get active(): boolean {
    return this.s !== null
  }

  /** True while its filters still ring after the input stopped. */
  get ringing(): boolean {
    if (!this.s) return false
    if (this.s.kind === 'eq') return this.eq.ringing
    return this.quiet < 0.3 * this.fs
  }

  set(s: RackSideSettings | null): void {
    this.s = s
    if (!s || s.kind !== 'eq') {
      this.eq.reset()
      this.designed = false
    }
    if (!s || s.kind !== 'premium') {
      this.prem = null
      this.premType = ''
    }
    if (!s) return
    if (s.kind === 'premium') {
      if (!this.prem || this.premType !== s.type) {
        this.prem = makePremium(s.type, this.fs)
        this.premType = s.type
      }
      this.prem?.configure(s.params)
      return
    }
    if (s.kind === 'automix') {
      if (!this.bus) return
      if (!this.auto) this.auto = new AutomixUnit(this.fs, this.bus)
      this.auto.s = s
      return
    }
    this.eq.set(s.biquads, 1, !this.designed)
    this.designed = true
  }

  /** A premium unit of a STEREO mount: linked to the pair's level (premiumDsp.ts setLink). */
  get stereo(): boolean {
    return this.s?.kind === 'premium' && !!this.s.stereo && !!this.prem
  }

  setLink(abs: Float32Array | null, mid: Float32Array | null): void {
    this.prem?.setLink(abs, mid)
  }

  process(x: Float32Array, out: Float32Array, frames: number): void {
    const s = this.s
    if (!s || (s.kind === 'premium' && !this.prem) || (s.kind === 'automix' && !this.auto)) {
      if (out !== x) out.set(x.subarray(0, frames))
      return
    }
    if (s.kind === 'eq') return this.eq.process(x, out, frames)
    let sound = false
    for (let i = 0; i < frames && !sound; i++) if (x[i] !== 0) sound = true
    this.quiet = sound ? 0 : this.quiet + frames
    let pk = this.inPk
    for (let i = 0; i < frames; i++) {
      const a = x[i] < 0 ? -x[i] : x[i]
      if (a > pk) pk = a
    }
    this.inPk = pk
    if (s.kind === 'premium') this.prem!.process(x, out, frames)
    else this.auto!.process(x, out, frames)
    pk = this.outPk
    for (let i = 0; i < frames; i++) {
      const a = out[i] < 0 ? -out[i] : out[i]
      if (a > pk) pk = a
    }
    this.outPk = pk
  }

  /** A Dynamic EQ's band gains now, dB (0 for any other unit). */
  bandGains(): [number, number] {
    return this.s?.kind === 'premium' && this.prem ? this.prem.bandGains() : [0, 0]
  }

  /**
   * The meters since the last call: gain reduction (dB ≤ 0: a premium processor's compressors, or
   * an Automixer channel's automix gain), input and output peak (linear).
   */
  takeMeters(): [number, number, number] {
    const s = this.s
    let gr = 0
    if (s?.kind === 'premium' && this.prem) gr = this.prem.takeGr()
    else if (s?.kind === 'automix' && this.auto) gr = this.auto.g > 0 ? 20 * Math.log10(this.auto.g) : -120
    const m: [number, number, number] = [gr, this.inPk, this.outPk]
    this.inPk = 0
    this.outPk = 0
    return m
  }
}
