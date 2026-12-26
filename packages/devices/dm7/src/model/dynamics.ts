// The dynamics types of DYN1 and DYN2 (RM p.68) on the CL5's dynamics code (dynDsp.ts), and which parameters each shows.
// TODO(verify) Yamaha publishes neither the curves nor the ranges: Comp 260 is an RMS compressor with the six knees, FET Limiter a
// fast ∞:1 one whose fixed threshold is driven by its Input, Diode Bridge Comp a soft RMS one.

import type { Draft } from 'immer'
import type { DynKind, DynSettings } from '@audiovibe/cl5/dsp/dynDsp'
import { pass2 } from '@audiovibe/cl5/dsp/eqDsp'
import type { Dm7State, Dynamics } from './state'

const COMMON = ['Legacy Comp', 'Comp 260', 'Gate', 'De-Esser', 'Expander', 'Ducking'] as const
/** FET Limiter and Diode Bridge Comp only on DYN2 of input channels (RM p.66). */
export const DYN_TYPES = { dyn1: [...COMMON] as string[], dyn2: [...COMMON, 'FET Limiter', 'Diode Bridge Comp'] as string[] }

export type DynParam = 'threshold' | 'ratio' | 'range' | 'attack' | 'hold' | 'release' | 'knee' | 'gain' | 'freq'
const COMP: DynParam[] = ['threshold', 'ratio', 'attack', 'release', 'gain', 'knee']
/** What each type shows, in screen order; the first is what the graph's touch takes. */
export const DYN_PARAMS: Record<string, DynParam[]> = {
  'Legacy Comp': COMP, 'Comp 260': COMP, Gate: ['threshold', 'range', 'attack', 'hold', 'release'], Ducking: ['threshold', 'range', 'attack', 'hold', 'release'],
  Expander: ['threshold', 'ratio', 'attack', 'release', 'gain', 'knee'], 'De-Esser': ['threshold', 'freq'],
  'FET Limiter': ['threshold', 'attack', 'release', 'gain'], 'Diode Bridge Comp': ['threshold', 'ratio', 'attack', 'release', 'gain'],
}
export const paramsOf = (d: Dynamics): DynParam[] => DYN_PARAMS[d.type] ?? COMP
/** Lets through what is over the threshold, the graph's orange shape; the others turn it down. */
export const gateLike = (d: Pick<Dynamics, 'type'>): boolean => d.type === 'Gate' || d.type === 'Expander'
const KNEES = ['Hard', 'Soft-1', 'Soft-2', 'Soft-3', 'Soft-4', 'Soft-5']
/** Label and value as the screen prints them; Gate and Ducking call their release Decay, the FET Limiter's threshold is its Input. */
export function dynText(d: Dynamics, p: DynParam): [string, string] {
  switch (p) {
    case 'threshold': return d.type === 'FET Limiter' ? ['Input', (-20 - d.threshold).toFixed(0)] : ['Threshold', d.threshold.toFixed(0)]
    case 'ratio': return ['Ratio', d.ratio >= 100 ? '∞:1' : `${d.ratio.toFixed(1)}:1`]
    case 'range': return ['Range', d.range.toFixed(0)]
    case 'attack': return ['Attack', `${d.attack.toFixed(0)}ms`]
    case 'hold': return ['Hold', `${d.hold.toFixed(0)}ms`]
    case 'release': return [d.type === 'Gate' || d.type === 'Ducking' ? 'Decay' : 'Release', `${d.release.toFixed(0)}ms`]
    case 'knee': return ['Knee', KNEES[Math.round(d.knee)] ?? 'Hard']
    case 'gain': return ['Gain', d.gain.toFixed(1)]
    case 'freq': return ['Freq', d.freq >= 1000 ? `${(d.freq / 1000).toFixed(2)}k` : d.freq.toFixed(0)]
  }
}
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))
const RATIOS = [1, 1.1, 1.3, 1.5, 1.7, 2, 2.5, 3, 3.5, 4, 5, 6, 8, 10, 20, 100]
/** One parameter turned n detents. */
export function turnDyn(d: Dynamics, p: DynParam, n: number): void {
  const log = (v: number, lo: number, hi: number) => clamp(Math.round(v * Math.pow(2, n / 12) * 10) / 10, lo, hi)
  switch (p) {
    case 'threshold': d.threshold = clamp(d.threshold + (d.type === 'FET Limiter' ? -n : n), -54, 0); return
    case 'ratio': { const i = RATIOS.findIndex((r) => r >= d.ratio - 1e-6); d.ratio = RATIOS[clamp((i < 0 ? RATIOS.length - 1 : i) + n, 0, RATIOS.length - 1)]; return }
    case 'range': d.range = clamp(d.range + n, -60, 0); return
    case 'attack': d.attack = clamp(d.attack + n, 0, 120); return
    case 'hold': d.hold = clamp(d.hold + n * 5, 0, 2000); return
    case 'release': d.release = log(d.release, 5, 4000); return
    case 'knee': d.knee = clamp(Math.round(d.knee) + n, 0, 5); return
    case 'gain': d.gain = clamp(Math.round((d.gain + n * 0.5) * 2) / 2, -18, 18); return
    case 'freq': d.freq = clamp(Math.round(d.freq * Math.pow(2, n / 12)), 1000, 12500)
  }
}
export function stepDynType(d: Draft<Dm7State>, ch: number, k: 'dyn1' | 'dyn2'): void {
  const x = d.channels[ch][k]
  const list = DYN_TYPES[k]
  x.type = list[(list.indexOf(x.type) + 1) % list.length]
}

const KIND: Record<string, DynKind> = { Gate: 'GATE', Ducking: 'DUCKING', Expander: 'EXPANDER', 'De-Esser': 'DE-ESSER' }
/** As the worklet runs it; null while off. */
export function dynSettings(d: Dynamics, fs: number): DynSettings | null {
  if (!d.on) return null
  const type = KIND[d.type] ?? 'COMPRESSOR'
  const sec = (ms: number) => ms / 1000
  const s: DynSettings = { type, threshold: d.threshold, range: d.range, ratio: d.ratio >= 100 ? Infinity : d.ratio, knee: Math.round(d.knee), width: 0, outGain: type === 'COMPRESSOR' || type === 'EXPANDER' ? d.gain : 0, attack: sec(d.attack), hold: sec(d.hold), decay: sec(d.release), release: sec(d.release), filter: null }
  if (d.type === 'De-Esser') return { ...s, attack: 0.001, release: 0.05, filter: pass2(fs, d.freq, true) }
  if (d.type === 'Comp 260') return { ...s, rms: true }
  if (d.type === 'FET Limiter') return { ...s, ratio: Infinity, knee: 0, attack: Math.max(0.00002, sec(d.attack) / 100) }
  if (d.type === 'Diode Bridge Comp') return { ...s, rms: true, knee: 4 }
  return s
}
