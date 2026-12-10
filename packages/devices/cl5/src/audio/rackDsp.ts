// The processors of the virtual racks as the mixer runs them (mixWorklet.ts): one unit per rack
// side (L = unit A, R = unit B). A rack whose unit does nothing (GEQ flat, PEQ flat, OFF, BLANK)
// has no settings: the console passes its input without the mixer touching it.
//
//   31BandGEQ, Flex15GEQ  one peaking filter per raised or lowered band, at the ISO 1/3-octave
//                         frequencies (geq.ts GEQ_FREQS), Q 4.32 (one third of an octave).
//                         TODO(verify) Yamaha's GEQ band shape is not published.
//   8BandPEQ              eight peaking bands (BYPASS skips one), HPF and LPF -6/-12/-18/-24 dB/oct
//                         (1st- and 2nd-order Butterworth sections), three notches (RM p132-134).
//
// Runs in the AudioWorkletGlobalScope too: no imports with side effects.

import { biquadMag, FilterStage, hpf1, pass2, peaking, type Biquad } from './eqDsp'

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

/** One rack unit as the model gives it (model/rackProc.ts). */
export type RackSideProc = { kind: 'geq'; bands: number[] } | { kind: 'peq'; unit: PeqUnitLike }

/** One rack unit as the mixer runs it. */
export type RackSideSettings = { kind: 'eq'; biquads: Biquad[] }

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
  const biquads = p.kind === 'geq' ? geqDesign(fs, p.bands) : peqDesign(fs, p.unit)
  return biquads ? { kind: 'eq', biquads: biquads.slice(0, MAX_FILTERS) } : null
}

/** One rack unit in the mixer. */
export class RackSide {
  private s: RackSideSettings | null = null
  private eq = new FilterStage(MAX_FILTERS)
  private designed = false
  readonly fs: number

  constructor(fs: number) {
    this.fs = fs
  }

  get active(): boolean {
    return this.s !== null
  }

  /** True while its filters still ring after the input stopped. */
  get ringing(): boolean {
    return this.s !== null && this.eq.ringing
  }

  set(s: RackSideSettings | null): void {
    this.s = s
    if (!s) {
      this.eq.reset()
      this.designed = false
      return
    }
    this.eq.set(s.biquads, 1, !this.designed)
    this.designed = true
  }

  process(x: Float32Array, out: Float32Array, frames: number): void {
    if (!this.s) {
      if (out !== x) out.set(x.subarray(0, frames))
      return
    }
    this.eq.process(x, out, frames)
  }
}
