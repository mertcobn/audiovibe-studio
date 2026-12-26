// An X32 effect slot as the CL5's effect code runs it (reverbDsp / fxTypes): the X32's six parameters
// turned into that code's settings. Pure: the tests and the main thread run it, the worklet gets the result.

import type { ReverbSettings, ReverbTone } from '@audiovibe/cl5/dsp/reverbDsp'
import type { FxSettings } from '@audiovibe/cl5/dsp/fxTypes'
import { geqDesign } from '@audiovibe/cl5/dsp/rackDsp'
import { peaking } from '@audiovibe/cl5/dsp/eqDsp'
import { FACTORS, FX_DEFS, GEQ_BANDS, MULTI_RATIOS, PATTERNS, type FxSlot, type FxType } from '../model/fx'
import type { InsertSettings } from './insertFx'

export type FxRun = (
  | { kind: 'rev'; settings: ReverbSettings }
  | { kind: 'fx'; settings: FxSettings }
  /** The insert processors: insertFx.ts makes them. */
  | { kind: 'ins'; settings: InsertSettings }
  /** One per side (A left, B right), or on the sides' sum and difference. */
  | { kind: 'dual'; a: FxRun; b: FxRun; ms?: boolean }
  /** Two side by side at gains ga and gb; the second hears the sound × dry and the first × feed. */
  | { kind: 'pair'; a: FxRun; b: FxRun; dry: number; feed: number; ga: number; gb: number }
  | { kind: 'chain'; runs: FxRun[] }
) & {
  /** Of the effect, dB. */
  level?: number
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
  const mix = { DLY: pct(p[6], 100), '3TAP': pct(p[6], 100), CRS: pct(p[6], 100), FLNG: pct(p[6], 50), PHAS: pct(p[6], 50), PIT: pct(p[6], 100), DIMC: pct(p[3], 50), FILT: pct(p[5], 100), ROTA: pct(p[5], 100), 'D/CR': pct(p[9], 100), 'D/FL': pct(p[10], 100), MODD: pct(p[12], 100), CMB: pct(p[11], 100) }[f.type as string]
  return mix === undefined ? run : { ...run, mix }
}

const fx = (type: string, params: FxSettings['params']): FxRun => ({ kind: 'fx', settings: { kind: 'fx', type, params } })
const ins = (settings: InsertSettings): FxRun => ({ kind: 'ins', settings })
/** The Ultimo's ATTACK (20-800 µs) and RELEASE (50-1100 ms) knobs, 1-7: up is faster, as on the 1176. */
const ultimo = (v: number, slow: number, fast: number) => slow * Math.pow(fast / slow, (v - 1) / 6)

/** Types with a set of knobs per side, and the type each side is. */
const DUALS: Partial<Record<FxType, FxType>> = { GEQD: 'GEQ2', TEQD: 'TEQ', DESD: 'DES2', P1AD: 'P1A2', PQ5D: 'PQ5', FACD: 'FAC', FACM: 'FAC', CMBD: 'CMB', LECD: 'LEC2', ULCD: 'ULC2', EXCD: 'EXC', AMPD: 'AMP2', DRVD: 'DRV2' }

/** A BALANCE knob between two effects, 0-100: both full in the middle. */
const between = (v: number) => ({ ga: Math.min(1, 2 - v / 50), gb: Math.min(1, v / 50) })
/** 1-50 of the enhancer's frequency knobs. */
const freqKnob = (v: number, lo: number, hi: number) => lo * Math.pow(hi / lo, (v - 1) / 49)
const peaks = (fs: number, list: [f: number, q: number, db: number][]) => list.filter((x) => x[2] !== 0).map(([f, q, db]) => peaking(fs, f, q, db))
const kilo = (s: string) => (s.endsWith('k') ? Number(s.slice(0, -1)) * 1000 : Number(s))
const hiCut = (hz: number) => (hz >= 19999 ? 0 : hz)

/** The delay of Delay / Chorus and Delay / Flanger: TIME, PATTERN, FEED HC, FEED. */
function patternDelay(p: number[]): FxRun {
  const r = p[0] * PATTERNS[p[1] % PATTERNS.length]
  return ins({ type: 'taps', ms: [p[0], r], feed: p[3] / 100, cross: p[1] >= PATTERNS.length, mono: false, lo: 0, hi: 0, feedHi: p[2], depth: 0, rate: 0, taps: [{ ms: p[0], l: 1, r: 0 }, { ms: r, l: 0, r: 1 }] })
}
const taps = (list: { ms: number; l: number; r: number }[], depth = 0, rate = 0): FxRun => ins({ type: 'taps', ms: [1, 1], feed: 0, cross: false, mono: false, lo: 0, hi: 0, feedHi: 0, depth, rate, taps: list })

function settingsOf(f: FxSlot, fs: number): FxRun {
  const p = f.params
  const one = DUALS[f.type]
  if (one) {
    const n = FX_DEFS[one].params.length
    return { kind: 'dual', ms: f.type === 'FACM', a: fxRun({ ...f, type: one, params: p.slice(0, n) }, fs), b: fxRun({ ...f, type: one, params: p.slice(n) }, fs) }
  }
  const named = (name: string) => p[FX_DEFS[f.type].params.findIndex((x) => x.name === name)]
  switch (f.type) {
    case 'CHAM': {
      const rev: FxRun = { kind: 'rev', settings: { tone: 'hall', preDelay: p[0] / 1000, time: p[1], size: 0.3 + p[2] / 100, hiRatio: hiRatio(p[3]), diffusion: p[4] / 3, loRatio: p[8], hpf: p[6], lpf: hiCut(p[7]), envelope: p[10] / 1000 } }
      const wide = 0.5 + p[9] / 100
      return {
        kind: 'pair', dry: 1, feed: 0, ga: 1, gb: 1, level: p[5],
        a: taps([{ ms: p[12], l: p[14] / 100, r: 0 }, { ms: p[13], l: 0, r: p[15] / 100 }]),
        b: { kind: 'chain', runs: [rev, taps([{ ms: 0, l: 1, r: 1 }], p[11] / 100, 0.8), ins({ type: 'matrix', drive: 0, ll: wide, lr: 1 - wide, rl: 1 - wide, rr: wide })] },
      }
    }
    case 'VREV': {
      const rev: FxRun = { kind: 'rev', settings: { tone: 'plate', preDelay: p[0] / 1000, time: p[1], loRatio: p[8], loFreq: 300, hiRatio: p[9], erBal: p[4] === 0 ? 0.35 : 0, hpf: p[6], lpf: hiCut(p[7]) } }
      return { kind: 'chain', level: p[5], runs: [ins({ type: 'matrix', drive: p[3] === 1 ? 1.5 : 0, ll: 1, lr: 0, rl: 0, rr: 1 }), rev, taps([{ ms: 0, l: 1, r: 1 }], (p[2] / 100) * 1.5, 1.1)] }
    }
    case 'VRM': {
      const frozen = p[12] === 1
      const rev: FxRun = { kind: 'rev', settings: { tone: 'room', preDelay: p[0] / 1000, time: frozen ? 1000 : p[1], size: 0.3 + p[2] / 100, density: p[3] / 30, loRatio: frozen ? 1 : p[6], hiRatio: frozen ? 1 : p[7], hpf: p[8], lpf: hiCut(p[9]) } }
      return { kind: 'pair', dry: frozen ? 0 : 1, feed: 0, ga: frozen ? 0 : 1, gb: 1, level: p[5], a: taps([{ ms: p[10], l: p[4] / 100, r: 0 }, { ms: p[11], l: 0, r: p[4] / 100 }]), b: rev }
    }
    case '4TAP': {
      const at = (i: number) => p[0] * FACTORS[p[i]]
      // the stages lean to one side and the other in turn, the later ones less
      const stage = (ms: number, gain: number, side: number) => {
        const s = (p[5] / 6) * side
        return { ms, l: (gain / 100) * Math.min(1, 1 - s), r: (gain / 100) * Math.min(1, 1 + s) }
      }
      return {
        kind: 'pair', a: ins({ type: 'taps', ms: [p[0], p[0]], feed: p[2] / 100, cross: p[12] === 1, mono: p[13] === 1, lo: p[3], hi: p[4], feedHi: 0, depth: 0, rate: 0, taps: [stage(p[0], p[1], -1), stage(at(6), p[7], 1), stage(at(8), p[9], -0.5), stage(at(10), p[11], 0.5)] }),
        b: ins({ type: 'matrix', drive: 0, ll: 1, lr: 0, rl: 0, rr: 1 }), dry: 1, feed: 0, ga: 1, gb: p[14] / 100,
      }
    }
    case 'D/CR':
      return { kind: 'pair', a: patternDelay(p), b: fx('CHORUS', { 'FREQ.': p[6], 'PM DEPTH': p[7], 'MOD. DLY': p[8], 'AM DEPTH': 0 }), dry: 1, feed: p[4] / 100, ...between(p[5]) }
    case 'D/FL':
      return { kind: 'pair', a: patternDelay(p), b: fx('FLANGE', { 'FREQ.': p[6], DEPTH: p[7], 'MOD. DLY': p[8], 'FB. GAIN': p[9] }), dry: 1, feed: p[4] / 100, ...between(p[5]) }
    case 'MODD': {
      const r = p[0] * [1, 1 / 2, 2 / 3, 3 / 2][p[1]]
      const [tone, size, time] = ([['room', 0.4, 0.15], ['room', 1, 0.3], ['hall', 1, 0.5]] as [ReverbTone, number, number][])[p[8]]
      const serial = p[7] === 1
      return {
        kind: 'pair', ...between(p[11]), dry: serial ? 0 : 1, feed: serial ? 1 : 0,
        a: ins({ type: 'taps', ms: [p[0], r], feed: p[2] / 100, cross: false, mono: false, lo: p[3], hi: p[4], feedHi: 0, depth: p[5] * 0.04, rate: p[6], taps: [{ ms: p[0], l: 1, r: 0 }, { ms: r, l: 0, r: 1 }] }),
        b: { kind: 'rev', settings: { tone, size, preDelay: 0, time: p[9] * time, hiRatio: hiRatio(p[10]) } },
      }
    }
    case 'TEQ':
      return ins({ type: 'eq', biquads: geqDesign(fs, p.slice(0, 31)) ?? [], gain: Math.pow(10, (p[31] ?? 0) / 20) })
    case 'PQ5': {
      const hz = (i: number) => kilo(FX_DEFS.PQ5.params[i].opts![p[i]])
      return ins({ type: 'eq', biquads: peaks(fs, [[hz(0), 0.8, p[1]], [hz(2), 0.8, -p[3]], [hz(4), 0.8, p[5]]]), gain: Math.pow(10, p[6] / 20) })
    }
    case 'FAC':
      return ins({ type: 'fair', input: p[0], threshold: p[1], time: p[2], bias: p[3], gain: p[4], balance: p[5] })
    case 'CMB':
      return ins({ type: 'multiband', attack: p[0], release: p[2] === 1 ? 300 : p[1], xover: p[3], steep: p[4] === 1, ratio: MULTI_RATIOS[p[5]], threshold: p[6], gain: p[7], sbc: p[8] === 1, speed: p[9], solo: p[10], bands: [0, 1, 2, 3, 4].map((b) => ({ threshold: p[12 + b], gain: p[17 + b] })) })
    case 'ENH':
      return enhancer(p.slice(0, 6), p[6], p[7], p[8])
    case 'ENHD':
      return { kind: 'dual', a: enhancer(p.slice(0, 6), 0, p[6], p[7]), b: enhancer(p.slice(8, 14), 0, p[14], p[15]) }
    case 'EXC':
      return ins({ type: 'excite', tune: p[0], peak: p[1], fill: p[2], timbre: p[3], harmonics: p[4], mix: p[5], solo: p[6] === 1 })
    case 'IMG':
      return ins({ type: 'image', balance: p[0], monoPan: p[1], stereoPan: p[2], shelf: p[3], shelfHz: p[4], shelfQ: p[5], out: p[6] })
    case 'EDI':
      return ins({ type: 'edison', msIn: p[0] === 1, msOut: p[1] === 1, spread: p[2], lowSpread: p[3], balance: p[4], center: p[5], out: p[6] })
    case 'SON': {
      const side = (k: number) => ins({ type: 'maximize', low: p[k], process: p[k + 1], out: p[k + 2] })
      return { kind: 'dual', a: side(0), b: side(3) }
    }
    case 'SUB': {
      const side = (k: number) => ins({ type: 'octave', hz: [100, 250, 600][p[k]], dry: p[k + 1], oct1: p[k + 2], oct2: p[k + 3] })
      return { kind: 'dual', a: side(0), b: side(4) }
    }
    case 'PITD': {
      const side = (s: string): FxRun => ({ ...fx('HQ.PITCH', { PITCH: named(`${s} Semi`), FINE: named(`${s} Cent`), DELAY: named(`${s} Delay`), 'FB. GAIN': 0 }), level: named(`${s} Gain`), mix: named(`${s} Mix`) / 100 })
      const pan = (s: string) => [Math.min(1, 1 - named(`${s} Pan`) / 100), Math.min(1, 1 + named(`${s} Pan`) / 100)]
      const [ll, lr] = pan('A')
      const [rl, rr] = pan('B')
      return { kind: 'chain', runs: [{ kind: 'dual', a: side('A'), b: side('B') }, ins({ type: 'matrix', drive: 0, ll, lr, rl, rr })] }
    }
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
      return ins({ type: 'eq', biquads: peaks(fs, GEQ_BANDS.map((hz, i) => [hz, 4.32, p[i]])), gain: Math.pow(10, (p[31] ?? 0) / 20) })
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
    default:
      // the dual types are made of the others above
      throw new Error(`no settings for ${f.type}`)
    case 'DRV2':
      return fx('DISTORTION', { DRIVE: p[0], MASTER: p[1], TONE: p[2], 'DST TYPE': ['OVD1', 'OVD2', 'CRUNCH'][p[3]] ?? 'OVD1', 'N. GATE': 0 })
    case 'AMP2':
      return fx('AMP SIMULATE', { DRIVE: p[0], BASS: p[1], MIDDLE: p[2], TREBLE: p[3], MASTER: p[4], 'AMP TYPE': 'CMB-TW', 'DST TYPE': 'CRUNCH', 'CAB DEP': p[5] === 1 ? 0 : 100, 'N. GATE': 0 })
  }
}

function enhancer(p: number[], spread: number, out: number, solo: number): FxRun {
  return ins({ type: 'enhance', bass: p[0], bassHz: freqKnob(p[1], 60, 300), mid: p[2], midQ: 0.3 + p[3] / 10, hi: p[4], hiHz: freqKnob(p[5], 2000, 12000), spread, out, solo: solo === 1 })
}
