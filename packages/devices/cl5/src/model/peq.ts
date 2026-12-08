// PEQ EDIT (RM p132-134): 8BandPEQ units A and B in a GEQ or EFFECT rack. Eight bands with Q,
// FREQUENCY, GAIN and BYPASS, an HPF and an LPF (ON, frequency, -6 to -24 dB/oct) and three notch
// filters. The PEQ does not process the sound (plan §4.2).

import type { ConsoleState } from './console'
import { EQ_FREQ_MAX, EQ_FREQ_MIN, EQ_GAIN_LIMIT, EQ_Q_MAX, EQ_Q_MIN, dbStep, logStep } from './eq'
import { linkPartner, unitsOf, type GeqRef } from './geq'
import { deepCopy } from './clone'

export interface PeqBand {
  q: number
  freq: number
  gain: number
  bypass: boolean
}

export interface PeqFilter {
  on: boolean
  freq: number
  /** dB/oct: -6, -12, -18 or -24 (RM p134 1). */
  slope: number
}

export interface PeqNotch {
  on: boolean
  q: number
  freq: number
}

export interface PeqUnit {
  bands: PeqBand[]
  hpf: PeqFilter
  lpf: PeqFilter
  notch: PeqNotch[]
}

/** Attenuation select buttons (RM p134 1). */
export const PEQ_SLOPES = [-6, -12, -18, -24]

/**
 * Ranges: the manuals give none for the 8BandPEQ; the channel EQ ranges are used (RM p299:
 * 20 Hz-20 kHz, ±18 dB, Q 0.10-10.0). TODO(verify)
 */
export const PEQ_LIMITS = { freqMin: EQ_FREQ_MIN, freqMax: EQ_FREQ_MAX, gain: EQ_GAIN_LIMIT, qMin: EQ_Q_MIN, qMax: EQ_Q_MAX }

/**
 * Initial unit, from the RM p132 and p134 screenshots: Q 4.0 at 80, 160, 315, 630, 1.25k, 2.50k,
 * 5.00k and 10.0k, gains 0.0; HPF 80.0 and LPF 10.0k at -12 dB/oct; notches Q 10.0 at 100, 630
 * and 4.00k. TODO(verify): BYPASS (lit on some bands in the screenshot, taken as off) and the
 * HPF/LPF/notch ON states (off; the RM p134 screenshot turns the HPF on to show it).
 */
export function createPeqUnit(): PeqUnit {
  return {
    bands: [80, 160, 315, 630, 1250, 2500, 5000, 10000].map((freq) => ({ q: 4, freq, gain: 0, bypass: false })),
    hpf: { on: false, freq: 80, slope: -12 },
    lpf: { on: false, freq: 10000, slope: -12 },
    notch: [100, 630, 4000].map((freq) => ({ on: false, q: 10, freq })),
  }
}

export function peqOf(c: ConsoleState, r: GeqRef): PeqUnit {
  return unitsOf(c, r).peq[r.u]
}

/** Apply an edit to the unit and to the unit RACK LINK ties to it (RM p133 9). */
export function editPeq(c: ConsoleState, r: GeqRef, fn: (u: PeqUnit) => void): void {
  fn(peqOf(c, r))
  const p = linkPartner(c, r)
  if (p) fn(peqOf(c, p))
}

export type PeqKnob = 'q' | 'freq' | 'gain'

export function turnPeqBand(u: PeqUnit, band: number, knob: PeqKnob, detents: number, fine: boolean): void {
  const b = u.bands[band]
  if (knob === 'gain') b.gain = dbStep(b.gain, detents, fine, -PEQ_LIMITS.gain, PEQ_LIMITS.gain)
  else if (knob === 'freq') b.freq = logStep(b.freq, detents, fine, PEQ_LIMITS.freqMin, PEQ_LIMITS.freqMax)
  else b.q = logStep(b.q, detents, fine, PEQ_LIMITS.qMin, PEQ_LIMITS.qMax)
}

export function turnPeqFilter(f: PeqFilter, detents: number, fine: boolean): void {
  f.freq = logStep(f.freq, detents, fine, PEQ_LIMITS.freqMin, PEQ_LIMITS.freqMax)
}

export function turnNotch(n: PeqNotch, knob: 'q' | 'freq', detents: number, fine: boolean): void {
  if (knob === 'freq') n.freq = logStep(n.freq, detents, fine, PEQ_LIMITS.freqMin, PEQ_LIMITS.freqMax)
  else n.q = logStep(n.q, detents, fine, PEQ_LIMITS.qMin, PEQ_LIMITS.qMax)
}

/**
 * PEQ FLAT (RM p133 A): every band gain to 0 dB and the HPF, LPF and notch ON buttons off; the
 * other values stay.
 */
export function flatPeq(u: PeqUnit): void {
  for (const b of u.bands) b.gain = 0
  u.hpf.on = false
  u.lpf.on = false
  for (const n of u.notch) n.on = false
}

/** Approximate response in dB at frequency f, for the graph (RM p132 1). */
export function peqResponse(u: PeqUnit, f: number): number {
  let db = 0
  for (const b of u.bands) {
    if (b.bypass || b.gain === 0) continue
    const x = Math.log2(f / b.freq)
    db += b.gain * Math.exp(-(x * x) * b.q * b.q * 2)
  }
  const hx = Math.log2(f / u.hpf.freq)
  if (u.hpf.on && hx < 0) db += -u.hpf.slope * hx
  const lx = Math.log2(f / u.lpf.freq)
  if (u.lpf.on && lx > 0) db += u.lpf.slope * lx
  for (const n of u.notch) {
    if (!n.on) continue
    const x = Math.log2(f / n.freq)
    db -= 30 * Math.exp(-(x * x) * n.q * n.q * 2)
  }
  return db
}

/** COPY / PASTE / COMPARE and the PEQ library carry the whole unit (RM p133 6-8). */
export function applyPeq(c: ConsoleState, r: GeqRef, s: PeqUnit): void {
  editPeq(c, r, (u) => Object.assign(u, deepCopy(s)))
}

/** DEFAULT (RM p132 5). */
export function defaultPeq(c: ConsoleState, r: GeqRef): void {
  applyPeq(c, r, createPeqUnit())
}
