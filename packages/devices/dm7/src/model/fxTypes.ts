// The FX Rack's plug-ins: parameters, their steps and texts, and the tempo (RM p.250, 348-352, 430-444). Starting values the
// manual does not show are usable ones: TODO(verify). Sound: audio/rackParams.ts.

import { NOTE_VALUES, syncValue } from '@audiovibe/cl5/model/effect'

export interface FxParam { name: string; unit: string; min: number; max: number; def: number; log?: boolean; step?: number
  /** The value is a place in this list. */
  values?: string[]
  /** One step under (HPF) or over (LPF) the range the filter is Thru, kept as 0. */
  thru?: 'low' | 'high'
  /** The NOTE parameter that sets it from the tempo while Sync is on (RM p.434-438). */
  note?: string }
/** `synced`: always at the tempo, without a Sync switch (Tempo Cross Delay). */
export interface FxType { family: FxFamily; params: FxParam[]; synced?: boolean }
export type FxFamily = 'rev' | 'er' | 'mdly' | 'dly' | 'pong' | 'lcr' | 'crs' | 'flng' | 'phas' | 'pit' | 'pan' | 'trem' | 'space' | 'gate' | 'cross' | 'echo' | 'bbd' | 'sym' | 'rot'

const P = (name: string, unit: string, min: number, max: number, def: number, log = false, step?: number): FxParam => ({ name, unit, min, max, def, log, step })
const CUTS = [P('HPF', 'Hz', 20, 500, 40, true), P('LPF', 'Hz', 1000, 20000, 16000, true)]
const rev = (time: number, size: number, ini: number) => ({ family: 'rev' as FxFamily, params: [P('Rev Time', 's', 0.3, 10, time, true), P('Ini. Dly', 'ms', 0, 200, ini, false, 1), P('Hi. Ratio', '', 0.1, 1, 0.6, false, 0.05), P('Room Size', '', 0, 100, size, false, 1), ...CUTS] })

const L = (name: string, values: string[], def: string): FxParam => ({ name, unit: '', min: 0, max: values.length - 1, def: values.indexOf(def), step: 1, values })
/** HPF and LPF with the manual's ranges. */
const cuts = (hpf: number, lpf: number): FxParam[] => [{ ...P('HPF', 'Hz', 21.2, 8000, hpf, true), thru: 'low' }, { ...P('LPF', 'Hz', 50, 16000, lpf, true), thru: 'high' }]
const RM_CUTS = cuts(0, 0)
const MIX = P('Mix', '%', 0, 100, 100, false, 1)
const by = (note: string, p: FxParam): FxParam => ({ ...p, note })
/** The notes *1-*14 of the manual (p.443-444): the CL5's. */
const NOTES = NOTE_VALUES.map(([n]) => n)
const NO_NOTE = '----'
const ONOFF = ['OFF', 'ON']
/** Sync and the NOTEs of a delay. */
const sync = (...notes: string[]): FxParam[] => [L('Sync', ONOFF, 'OFF'), ...notes.map((n) => L(n, [NO_NOTE, ...NOTES], '1/4'))]
/** Sync and the NOTE of a modulation. Auto Pan and Tremolo: in the list of types with tap tempo (RM p.351), without Sync in their tables. */
const LFO = [L('Sync', ONOFF, 'OFF'), L('Note', NOTES, '1/1')]
/** Gate Reverb and Reverse Gate have the same parameters (RM p.431, 433). */
const gate = (type: string): FxType => ({ family: 'gate', params: [L('Type', ['Type-A', 'Type-B'], type), P('Room Size', '', 0.1, 20, 2, false, 0.1), P('Liveness', '', 0, 10, 5, false, 1), P('Ini. Dly', 'ms', 0.1, 200, 10, false, 1), P('Diffusion', '', 0, 10, 8, false, 1), P('Density', '', 0, 3, 3, false, 1), P('FB. Gain', '%', -99, 99, 0, false, 1),
  P('Lo. Ratio', '', 0.1, 1, 1, false, 0.05), P('Hi. Ratio', '', 0.1, 1, 0.7, false, 0.05), ...RM_CUTS, MIX] })
/** The manual has no table for the Tempo Cross Delay: TODO(verify) that the rest is the Cross Delay's. */
const CROSS = [P('FB. Gain', '%', -99, 99, 40, false, 1), L('Type', ['R first', 'L first', 'L cross R', 'R first 2', 'L first 2'], 'L first'), P('Hi. Ratio', '', 0.1, 1, 0.8, false, 0.05), ...RM_CUTS, MIX]

/** FX Rack plug-ins (RM p.350-352) the site plays; parameters and ranges of the newer ones as in the manual (p.430-438). */
export const FX_TYPES: Record<string, FxType> = {
  'HD Hall': rev(2.6, 70, 30), 'HD Room': rev(1.2, 40, 10), 'HD Plate': rev(1.8, 50, 15),
  'R3 Hall': rev(2.4, 65, 25), 'R3 Room': rev(1.0, 35, 8), 'R3 Plate': rev(1.6, 45, 12),
  'Reverb N2 Hall': rev(2.8, 75, 30), 'Reverb N2 Room': rev(1.1, 40, 10), 'Reverb N2 Stage': rev(2.0, 60, 20),
  'Early Ref.': { family: 'er', params: [P('Room Size', '', 0, 100, 40, false, 1), P('Ini. Dly', 'ms', 0, 200, 10, false, 1), P('Hi. Ratio', '', 0.1, 1, 0.7, false, 0.05), P('Diffusion', '', 0, 10, 5, false, 1), ...CUTS] },
  'Mono Delay': { family: 'mdly', params: [by('Note', P('Delay', 'ms', 1, 2700, 350, true, 1)), P('FB. Gain', '%', 0, 90, 30, false, 1), P('Mix Bal.', '%', 0, 100, 100, false, 1), P('Hi. Ratio', '', 0.1, 1, 0.8, false, 0.05), ...CUTS, ...sync('Note')] },
  'Stereo Delay': { family: 'dly', params: [by('Note L', P('Delay L', 'ms', 1, 1350, 333, true, 1)), by('Note R', P('Delay R', 'ms', 1, 1350, 500, true, 1)), P('FB. Gain', '%', 0, 90, 30, false, 1), P('Hi. Ratio', '', 0.1, 1, 0.8, false, 0.05), ...CUTS, ...sync('Note L', 'Note R')] },
  'Ping Pong Delay': { family: 'pong', params: [by('Note', P('Delay', 'ms', 1, 1350, 250, true, 1)), P('FB. Gain', '%', 0, 90, 40, false, 1), P('Mix Bal.', '%', 0, 100, 100, false, 1), P('Hi. Ratio', '', 0.1, 1, 0.8, false, 0.05), ...CUTS, ...sync('Note')] },
  'Delay LCR': { family: 'lcr', params: [by('Note L', P('Delay L', 'ms', 1, 2700, 250, true, 1)), by('Note C', P('Delay C', 'ms', 1, 2700, 500, true, 1)), by('Note R', P('Delay R', 'ms', 1, 2700, 375, true, 1)), P('FB. Gain', '%', 0, 90, 20, false, 1), ...CUTS, ...sync('Note L', 'Note C', 'Note R')] },
  Chorus: { family: 'crs', params: [by('Note', P('Freq.', 'Hz', 0.05, 10, 0.5, true)), P('PM Depth', '%', 0, 100, 40, false, 1), P('Mod. Dly', 'ms', 0.5, 50, 10, true), P('AM Depth', '%', 0, 100, 0, false, 1), ...CUTS, ...LFO] },
  Flanger: { family: 'flng', params: [by('Note', P('Freq.', 'Hz', 0.05, 10, 0.5, true)), P('Depth', '%', 0, 100, 50, false, 1), P('Mod. Dly', 'ms', 0.5, 20, 2, true), P('FB. Gain', '%', -90, 90, 40, false, 1), ...CUTS, ...LFO] },
  Phaser: { family: 'phas', params: [by('Note', P('Freq.', 'Hz', 0.05, 10, 0.5, true)), P('Depth', '%', 0, 100, 50, false, 1), P('Stage', '', 2, 12, 6, false, 2), P('FB. Gain', '%', -90, 90, 30, false, 1), P('Offset', '', 0, 100, 20, false, 1), P('Phase', '°', 0, 180, 90, false, 1), ...LFO] },
  'HQ.Pitch': { family: 'pit', params: [P('Pitch', 'st', -12, 12, 0, false, 1), P('Fine', 'ct', -50, 50, 10, false, 1), P('Delay', 'ms', 1, 100, 10, true, 1), P('FB. Gain', '%', 0, 90, 0, false, 1), ...CUTS] },
  'Auto Pan': { family: 'pan', params: [by('Note', P('Freq.', 'Hz', 0.05, 10, 1, true)), P('Depth', '%', 0, 100, 80, false, 1), P('Mix Bal.', '%', 0, 100, 100, false, 1), P('Phase', '°', 0, 180, 90, false, 1), ...CUTS, ...LFO] },
  Tremolo: { family: 'trem', params: [by('Note', P('Freq.', 'Hz', 0.05, 10, 4, true)), P('Depth', '%', 0, 100, 60, false, 1), P('Mix Bal.', '%', 0, 100, 100, false, 1), P('Phase', '°', 0, 180, 0, false, 1), ...CUTS, ...LFO] },
  'Space Simulator': { family: 'space', params: [P('Rev Time', 's', 0.3, 30, 2.5, true), P('Width', 'm', 0.5, 30.2, 12, true), P('Height', 'm', 0.5, 30.2, 8, true), P('Depth', 'm', 0.5, 30.2, 18, true), P('Wall Vary', '', 0, 30, 15, false, 1), L('Space Type', ['Canyon', 'White Room'], 'White Room'),
    P('Ini. Dly', 'ms', 0.1, 200, 10, false, 1), P('Hi. Ratio', '', 0.1, 1, 0.6, false, 0.05), P('Diffusion', '', 0, 10, 8, false, 1), P('Density', '', 0, 4, 3, false, 1), P('E/R Delay', 'ms', 0.1, 200, 20, false, 1), P('ER/Rev Bal.', 'E/R', -63, 63, 0, false, 1), P('FB. Gain', '%', -99, 99, 0, false, 1), ...RM_CUTS, MIX] },
  'Gate Reverb': gate('Type-A'),
  'Reverse Gate': gate('Type-B'),
  'Cross Delay': { family: 'cross', params: [by('Note L>R', P('Delay L>R', 'ms', 1, 1638.3, 250, true, 1)), by('Note R>L', P('Delay R>L', 'ms', 1, 1638.3, 250, true, 1)), ...CROSS, ...sync('Note L>R', 'Note R>L')] },
  'Tempo Cross Delay': { family: 'cross', synced: true, params: [by('Note L>R', P('Delay L>R', 'ms', 1, 1638.3, 500, true, 1)), by('Note R>L', P('Delay R>L', 'ms', 1, 1638.3, 500, true, 1)), ...CROSS, L('Note L>R', NOTES, '1/4'), L('Note R>L', NOTES, '1/4')] },
  // starting values: the manual's picture of its window (RM p.250)
  Echo: { family: 'echo', params: [by('Note L', P('Delay L', 'ms', 1, 1350, 179, true, 1)), by('Note R', P('Delay R', 'ms', 1, 1350, 119.3, true, 1)), by('Note FBL', P('FB. Dly L', 'ms', 1, 1350, 179, true, 1)), by('Note FBR', P('FB. Dly R', 'ms', 1, 1350, 179, true, 1)),
    P('FB. Gain L', '%', -99, 99, 30, false, 1), P('FB. Gain R', '%', -99, 99, -30, false, 1), P('XFB. Gain', '%', -99, 99, 25, false, 1), P('Hi. Ratio', '', 0.1, 1, 0.7, false, 0.05), ...cuts(30, 11800), MIX, ...sync('Note L', 'Note R', 'Note FBL', 'Note FBR')] },
  'Analog Delay Modern': { family: 'bbd', params: [P('Delay', 'ms', 50, 1000, 400, true, 1), P('FB. Gain', '%', -99, 99, 35, false, 1), P('Input Level', '', 0, 100, 80, false, 1), L('Type', ['Urban', 'Dub', 'Narrow', 'Soft', 'Dark'], 'Urban'), MIX] },
  'Analog Delay Retro': { family: 'bbd', params: [P('Delay', 'ms', 25, 800, 300, true, 1), P('FB. Gain', '%', -99, 99, 35, false, 1), P('Input Level', '', 0, 100, 80, false, 1), L('Type', ['Mellow', 'Dub', 'Narrow', 'Soft', 'Dark'], 'Mellow'), MIX] },
  Symphonic: { family: 'sym', params: [by('Note', P('Freq.', 'Hz', 0.05, 10, 0.8, true)), P('Depth', '%', 0, 100, 50, false, 1), P('Mod. Dly', 'ms', 1, 500, 10, true), MIX, ...LFO] },
  'Rotary Speaker': { family: 'rot', params: [P('Rotor Slow', 'Hz', 0, 2.65, 0.6, false, 0.05), P('Horn Slow', 'Hz', 0, 2.65, 0.7, false, 0.05), P('Rotor Fast', 'Hz', 2.69, 39.7, 5.7, true), P('Horn Fast', 'Hz', 2.69, 39.7, 6.7, true), P('Accel Rotor', '', 0, 100, 40, false, 1), P('Accel Horn', '', 0, 100, 70, false, 1),
    P('Drive Rotor', '', 0, 100, 50, false, 1), P('Drive Horn', '', 0, 100, 50, false, 1), P('Rotor/Horn', '', 0, 100, 50, false, 1), P('LSF Freq', 'Hz', 21.2, 8000, 200, true), P('LSF Gain', 'dB', -12, 12, 0, false, 0.5), P('HSF Freq', 'Hz', 50, 16000, 4000, true), P('HSF Gain', 'dB', -12, 12, 0, false, 0.5),
    P('Mic L-R Angle', '°', 0, 180, 120, false, 1), L('Speed', ['Slow', 'Fast'], 'Slow'), MIX] },
}

export const FX_TYPE_NAMES = Object.keys(FX_TYPES)
export const fxDefaults = (type: string): number[] => (FX_TYPES[type]?.params ?? []).map((p) => p.def)

/** One FX parameter n detents along (log parameters in 1/24 octave steps). */
export function stepFx(spec: FxParam, v: number, n: number): number {
  if (spec.thru && v === 0) {
    if (spec.thru === 'low' ? n <= 0 : n >= 0) return 0
    return stepFx(spec, spec.thru === 'low' ? spec.min : spec.max, n + (n > 0 ? -1 : 1))
  }
  const next = spec.log ? v * Math.pow(2, n / 24) : v + n * (spec.step ?? (spec.max - spec.min) / 100)
  if (spec.thru === 'low' ? n < 0 && v <= spec.min : spec.thru === 'high' && n > 0 && v >= spec.max) return 0
  let r = Math.round(next * 100) / 100
  if (r === v) r = Math.round((v + Math.sign(n) * 0.01) * 100) / 100
  return Math.min(spec.max, Math.max(spec.min, r))
}

/** A value as the window writes it. */
export function fxText(p: FxParam, v: number): string {
  if (p.values) return p.values[v] ?? ''
  if (p.thru && v === 0) return 'Thru'
  if (p.unit === 'E/R') return v === 0 ? 'E=R' : v < 0 ? `E${-v}>R` : `E<R${v}`
  if (v >= 1000 && p.unit === 'Hz') return `${(v / 1000).toFixed(1)} kHz`
  const n = Math.abs(v) < 10 && v % 1 ? v.toFixed(2) : p.unit === 'ms' && v % 1 ? v.toFixed(1) : String(Math.round(v))
  return `${n} ${p.unit}`.trim()
}

/** Whether the tempo reaches it: the Tempo field of its window. */
export const fxHasTempo = (type: string): boolean => !!FX_TYPES[type]?.params.some((p) => p.note)

/** While Sync is on, the delay times and speeds follow the tempo: note × 4 × 60 / BPM, or BPM / 60 / (note × 4) for a speed. */
export function syncFx(f: { type: string; params: number[] }, bpm: number): void {
  const t = FX_TYPES[f.type]
  if (!t || !(t.synced || f.params[t.params.findIndex((p) => p.name === 'Sync')] === 1)) return
  t.params.forEach((p, k) => {
    const at = t.params.findIndex((q) => q.name === p.note)
    const note = NOTE_VALUES.find(([n]) => n === t.params[at]?.values?.[f.params[at]])
    if (!p.note || !note) return
    f.params[k] = Math.min(p.max, Math.max(p.min, syncValue(p.unit === 'Hz' ? 'FREQ' : 'DELAY', note[1], bpm)))
  })
}

/** A saved rack's parameters as its type has them: each in its range, the ones it lacks at their starting value. */
export function repairFxParams(type: string, raw: unknown): number[] {
  const list: unknown[] = Array.isArray(raw) ? raw : []
  const t = FX_TYPES[type]
  if (!t) return [0, 0, 0, 0, 0, 0]
  return t.params.map((p, k) => {
    const v = list[k]
    if (typeof v !== 'number' || !Number.isFinite(v)) return p.def
    if (p.thru && v === 0) return 0
    const r = Math.min(p.max, Math.max(p.min, v))
    return p.values ? Math.round(r) : r
  })
}
