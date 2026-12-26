// An X32 effect slot as the CL5's effect code runs it (reverbDsp / fxTypes): the X32's six parameters
// turned into that code's settings. Pure: the tests and the main thread run it, the worklet gets the result.

import type { ReverbSettings, ReverbTone } from '@audiovibe/cl5/dsp/reverbDsp'
import type { FxSettings } from '@audiovibe/cl5/dsp/fxTypes'
import { geqDesign } from '@audiovibe/cl5/dsp/rackDsp'
import type { FxSlot } from '../model/fx'
import type { InsertSettings } from './insertFx'

export type FxRun = (
  | { kind: 'rev'; settings: ReverbSettings }
  | { kind: 'fx'; settings: FxSettings }
  /** The insert processors: insertFx.ts makes them. */
  | { kind: 'ins'; settings: InsertSettings }
) & {
  /** Dry / wet, 0-1 (none: all effect). */
  mix?: number
}

const TONE: Record<string, ReverbTone> = { HALL: 'hall', PLAT: 'plate', ROOM: 'room', AMBI: 'room' }

/** Hi damping frequency (1-20 kHz) as the reverb's HI. RATIO (0.1-1). */
const hiRatio = (hz: number) => Math.min(1, Math.max(0.1, 0.1 + (0.9 * Math.log(hz / 1000)) / Math.log(20)))

const pct = (v: number | undefined, d: number) => (v ?? d) / 100

export function fxRun(f: FxSlot, fs = 44100): FxRun {
  const run = settingsOf(f, fs)
  const p = f.params
  const mix = { DLY: pct(p[6], 100), '3TAP': pct(p[6], 100), CRS: pct(p[6], 100), FLNG: pct(p[6], 50), PHAS: pct(p[6], 50), PIT: pct(p[6], 100), DIMC: pct(p[3], 50), FILT: pct(p[5], 100), ROTA: pct(p[5], 100) }[f.type as string]
  return mix === undefined ? run : { ...run, mix }
}

const fx = (type: string, params: FxSettings['params']): FxRun => ({ kind: 'fx', settings: { kind: 'fx', type, params } })
const ins = (settings: InsertSettings): FxRun => ({ kind: 'ins', settings })
/** The Ultimo's ATTACK (20-800 µs) and RELEASE (50-1100 ms) knobs, 1-7: up is faster, as on the 1176. */
const ultimo = (v: number, slow: number, fast: number) => slow * Math.pow(fast / slow, (v - 1) / 6)

function settingsOf(f: FxSlot, fs: number): FxRun {
  const p = f.params
  switch (f.type) {
    case 'HALL':
    case 'PLAT':
    case 'ROOM':
    case 'AMBI':
      return {
        kind: 'rev',
        settings: {
          tone: TONE[f.type],
          preDelay: p[0] / 1000,
          time: p[1],
          size: 0.3 + (p[2] / 100) * (f.type === 'AMBI' ? 0.5 : 1),
          hiRatio: hiRatio(p[3]),
          hpf: p[4],
          lpf: p[5] >= 19999 ? 0 : p[5],
        },
      }
    case 'DLY':
      return { kind: 'fx', settings: { kind: 'fx', type: 'STEREO DELAY', params: { 'DELAY L': p[0], 'DELAY R': p[1], 'FB. G L': p[2], 'FB. G R': p[3], HPF: p[4], LPF: p[5] } } }
    case '3TAP':
      return { kind: 'fx', settings: { kind: 'fx', type: 'DELAY LCR', params: { 'DELAY L': p[0], 'DELAY C': p[1], 'DELAY R': p[2], 'FB. DLY': p[2], 'FB. GAIN': p[3], 'LEVEL L': 100, 'LEVEL C': 100, 'LEVEL R': 100, HPF: p[4], LPF: p[5] } } }
    case 'CRS':
      return { kind: 'fx', settings: { kind: 'fx', type: 'CHORUS', params: { 'FREQ.': p[0], 'PM DEPTH': p[1], 'MOD. DLY': p[2], 'AM DEPTH': p[3], HPF: p[4], LPF: p[5] } } }
    case 'FLNG':
      return { kind: 'fx', settings: { kind: 'fx', type: 'FLANGE', params: { 'FREQ.': p[0], DEPTH: p[1], 'MOD. DLY': p[2], 'FB. GAIN': p[3], HPF: p[4], LPF: p[5] } } }
    case 'PHAS':
      return { kind: 'fx', settings: { kind: 'fx', type: 'PHASER', params: { 'FREQ.': p[0], DEPTH: p[1], STAGE: String(Math.round(p[2])), 'FB. GAIN': p[3], OFFSET: p[4], PHASE: p[5] } } }
    case 'PIT':
      return { kind: 'fx', settings: { kind: 'fx', type: 'HQ.PITCH', params: { PITCH: p[0], FINE: p[1], DELAY: p[2], 'FB. GAIN': p[3], HPF: p[4], LPF: p[5] } } }
    case 'PAN':
      return { kind: 'fx', settings: { kind: 'fx', type: p[2] >= 0.5 ? 'AUTO PAN' : 'TREMOLO', params: { 'FREQ.': p[0], DEPTH: p[1] } } }
    case 'GATE':
    case 'RVRS': {
      const gate = f.type === 'GATE'
      return fx(gate ? 'GATE REVERB' : 'REVERSE GATE', { TYPE: 'Type-A', 'INI. DLY': p[0], ROOMSIZE: p[1], 'ER NUM.': gate ? p[2] : 19, LIVENESS: gate ? 5 : p[2], 'DIFF.': p[3], DENSITY: 100, 'HI. RATIO': 1, 'FB GAIN': 0, HPF: p[4], LPF: p[5] })
    }
    case 'DIMC':
      return fx('SYMPHONIC', { 'FREQ.': p[0], DEPTH: p[1], 'MOD. DLY': p[2], WAVE: 'Tri' })
    case 'FILT':
      return fx('MOD.FILTER', { 'FREQ.': p[0], DEPTH: p[1], 'RESO.': p[2], OFFSET: p[3], TYPE: ['LPF', 'HPF', 'BPF'][p[4]] ?? 'LPF', PHASE: 0, LEVEL: 100 })
    case 'ROTA':
      return fx('ROTARY', { SLOW: p[0], FAST: p[1], ACCEL: p[2], DRIVE: p[3], SPEED: p[4] === 1 ? 'FAST' : 'SLOW', ROTATE: p[4] === 2 ? 'STOP' : 'START', LOW: 100, HIGH: 100 })
    case 'D/RV':
      return fx('DELAY+REV', { 'DELAY L': p[0], 'DELAY R': p[0], 'FB. DLY': p[0], 'FB. GAIN': p[1], 'DELAY HI': 0.7, 'DLY/REV': p[2], 'REV TIME': p[3] * 1000, 'INI. DLY': p[4], 'REV HI': 0.6, 'DIFF.': 10, DENSITY: 100, LPF: p[5] })
    case 'CR/R':
      return fx('REV+CHORUS', { 'FREQ.': p[0], 'PM DEPTH': p[1], 'AM DEPTH': 0, 'MOD. DLY': 10, 'REV/CHO': p[2], 'REV TIME': p[3] * 1000, 'INI. DLY': p[4], 'HI. RATIO': 0.6, 'DIFF.': 10, DENSITY: 100, LPF: p[5] })
    case 'FL/R':
      return fx('REV+FLANGE', { 'FREQ.': p[0], DEPTH: p[1], 'MOD. DLY': 2, 'FB. GAIN': 40, 'REV/FLG': p[2], 'REV TIME': p[3] * 1000, 'INI. DLY': p[4], 'HI. RATIO': 0.6, 'DIFF.': 10, DENSITY: 100, LPF: p[5] })
    case 'GEQ2':
      return ins({ type: 'eq', biquads: geqDesign(fs, p.slice(0, 31)) ?? [], gain: Math.pow(10, (p[31] ?? 0) / 20) })
    case 'P1A2':
      return ins({ type: 'premium', name: 'EQ-1A', gain: p[8], params: { IN: 'ON', 'LOW FREQUENCY': ['20', '30', '60', '100'][p[0]], 'LOW BOOST': p[1], 'LOW ATTEN': p[2], 'HIGH FREQUENCY': ['3k', '4k', '5k', '8k', '10k', '12k', '16k'][p[3]], 'HIGH BOOST': p[4], 'BAND WIDTH': p[5], 'ATTEN SEL': ['5k', '10k', '20k'][p[6]], 'HIGH ATTEN': p[7] } })
    case 'LEC2':
      return ins({ type: 'premium', name: 'Opt-2A', gain: p[3], params: { GAIN: p[0], 'PEAK REDUCTION': p[1], RATIO: p[2] === 1 ? 20 : 3 } })
    case 'ULC2':
      return ins({ type: 'premium', name: 'U76', gain: 0, params: { INPUT: p[0], OUTPUT: p[1], ATTACK: ultimo(p[2], 0.8, 0.02), RELEASE: ultimo(p[3], 1100, 50), RATIO: ['4', '8', '12', '20', 'ALL'][p[4]] } })
    case 'DES2':
      return ins({ type: 'deess', low: p[0], high: p[1], male: p[2] === 1 })
    case 'WAVD':
      return ins({ type: 'wave', attack: p[0], sustain: p[1], gain: p[2] })
    case 'LIM':
      return ins({ type: 'limit', input: p[0], output: p[1], squeeze: p[2], knee: p[3], attack: p[4], release: p[5] })
    case 'DRV2':
      return fx('DISTORTION', { DRIVE: p[0], MASTER: p[1], TONE: p[2], 'DST TYPE': ['OVD1', 'OVD2', 'CRUNCH'][p[3]] ?? 'OVD1', 'N. GATE': 0 })
    case 'AMP2':
      return fx('AMP SIMULATE', { DRIVE: p[0], BASS: p[1], MIDDLE: p[2], TREBLE: p[3], MASTER: p[4], 'AMP TYPE': 'CMB-TW', 'DST TYPE': 'CRUNCH', 'CAB DEP': p[5] === 1 ? 0 : 100, 'N. GATE': 0 })
  }
}
