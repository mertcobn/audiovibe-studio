// The dynamics' settings in the CL5 DSP's terms: one place for the sound (audio/params.ts) and the graphs (ui/Windows.tsx).

import { DYN_RATIOS, dynCurve, dynSettings, type DynKind, type DynSettings } from '@audiovibe/cl5/dsp/dynDsp'
import type { Dynamics } from './state'

const KIND: Record<string, DynKind> = { 'LEGACY COMP': 'COMPRESSOR', COMP260: 'COMPRESSOR', GATE: 'GATE', DUCKING: 'DUCKING', EXPANDER: 'EXPANDER', 'DE-ESSER': 'DE-ESSER' }

/** null while it is off. */
export function dynSettingsOf(d: Dynamics, fs: number): DynSettings | null {
  const ratio = DYN_RATIOS.reduce((a, r, i) => (Math.abs(Math.min(r, 1000) - d.ratio) < Math.abs(Math.min(DYN_RATIOS[a], 1000) - d.ratio) ? i : a), 0)
  return dynSettings({
    on: d.on, type: KIND[d.type] ?? 'COMPRESSOR', threshold: d.threshold, range: d.range < -72 ? -Infinity : d.range,
    attack: d.attack, hold: d.hold, decay: d.release, release: d.release, ratio, outGain: d.gain, knee: d.knee, width: 0,
    freq: d.freq, deType: 'BPF', q: d.q, keyFilter: { type: null, q: 1, freq: 1000 },
  }, fs)
}
/** Output level for each input level, dB: the graph, drawn whether it is on or not. */
export function dynLine(d: Dynamics, levels: readonly number[]): number[] {
  const set = dynSettingsOf({ ...d, on: true }, 48000)!
  return levels.map((x) => dynCurve(set, x))
}
