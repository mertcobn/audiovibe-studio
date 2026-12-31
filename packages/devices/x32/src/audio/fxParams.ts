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
  /** mono: a type of one input, which hears both sides. */
  | { kind: 'fx'; settings: FxSettings; mono?: boolean }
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
/** Types whose MIX knob blends dry and effect here (the others use it inside settingsOf). */
const MIXED = new Set<FxType>(['DLY', 'CRS', 'FLNG', 'PHAS', 'PIT', 'FILT', 'ROTA', 'D/CR', 'D/FL', 'D/RV', 'CR/R', 'FL/R', 'MODD', 'CMB'])

export function fxRun(f: FxSlot, fs = 44100): FxRun {
  const run = settingsOf(f, fs)
  const p = f.params
  // the MIX knob of a type that has one (the Dimensional Chorus: its DRY switch)
  const at = MIXED.has(f.type) ? FX_DEFS[f.type].params.findIndex((x) => x.name === 'Mix') : -1
  const mix = f.type === 'DIMC' && p[1] === 1 ? (p[2] === 1 ? 0.5 : 1) : at >= 0 ? pct(p[at], 100) : undefined
  return mix === undefined ? run : { ...run, mix }
}

const fx = (type: string, params: FxSettings['params']): Extract<FxRun, { kind: 'fx' }> => ({ kind: 'fx', settings: { kind: 'fx', type, params } })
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
/** LO CUT at its lowest (10 Hz) passes everything. */
const loCut = (hz: number) => (hz <= 10 ? 0 : hz)

/** The delay of Delay / Chorus and Delay / Flanger: TIME, PATTERN, FEED HC, FEED. */
function patternDelay(p: number[]): FxRun {
  const r = p[0] * PATTERNS[p[1] % PATTERNS.length]
  return ins({ type: 'taps', ms: [p[0], r], feed: p[3] / 100, cross: p[1] >= PATTERNS.length, mono: false, lo: 0, hi: 0, feedHi: p[2], depth: 0, rate: 0, taps: [{ ms: p[0], l: 1, r: 0 }, { ms: r, l: 0, r: 1 }] })
}
/** The chorus and flanger inside the combination types: one DEPTH and DELAY for both sides, no cuts of their own. */
const comboChorus = (n: (name: string) => number): FxRun => ins({ type: 'chorus', rate: n('Speed'), depth: [n('Depth') / 100, n('Depth') / 100], ms: [n('Delay'), n('Delay')], phase: n('Phase') / 360, wave: n('Wave') / 100, spread: 0, lo: 0, hi: 0 })
const comboFlanger = (n: (name: string) => number, feed: string): FxRun => ins({ type: 'flanger', rate: n('Speed'), depth: [n('Depth') / 100, n('Depth') / 100], ms: [n('Delay'), n('Delay')], phase: n('Phase') / 360, feed: n(feed) / 100, feedLo: 0, feedHi: 0, lo: 0, hi: 0 })
/** SPREAD 0-50 of the reverbs: from one sound on both sides to all of its width. */
const widen = (spread: number): FxRun => ins({ type: 'matrix', drive: 0, ll: 0.5 + spread / 100, lr: 0.5 - spread / 100, rl: 0.5 - spread / 100, rr: 0.5 + spread / 100 })
const taps = (list: { ms: number; l: number; r: number }[], depth = 0, rate = 0): FxRun => ins({ type: 'taps', ms: [1, 1], feed: 0, cross: false, mono: false, lo: 0, hi: 0, feedHi: 0, depth, rate, taps: list })

function settingsOf(f: FxSlot, fs: number): FxRun {
  const p = f.params
  const one = DUALS[f.type]
  if (one) {
    const n = FX_DEFS[one].params.length
    return { kind: 'dual', ms: f.type === 'FACM', a: fxRun({ ...f, type: one, params: p.slice(0, n) }, fs), b: fxRun({ ...f, type: one, params: p.slice(n) }, fs) }
  }
  const named = (name: string) => p[FX_DEFS[f.type].params.findIndex((x) => x.name === name)]
  const n = (name: string) => named(name) ?? FX_DEFS[f.type].params.find((x) => x.name === name)?.def ?? 0
  switch (f.type) {
    case 'CHAM':
      return bigReverb(p, 'hall', [p[14] / 100, p[15] / 100])
    case 'ROOM':
    case 'RPLT':
      // Rich Plate: ATTACK in place of SHAPE (UM p.21)
      return bigReverb(f.type === 'RPLT' ? [...p.slice(0, 10), p[10] * 2.5, ...p.slice(11)] : p, f.type === 'RPLT' ? 'plate' : 'room', [p[14] / 100, p[15] / 100], true)
    case 'VREV': {
      const rev: FxRun = { kind: 'rev', settings: { tone: 'plate', preDelay: p[0] / 1000, time: p[1], loRatio: p[8], loFreq: 300, hiRatio: p[9], erBal: p[4] === 0 ? 0.35 : 0, hpf: p[6], lpf: hiCut(p[7]) } }
      return { kind: 'chain', level: p[5], runs: [ins({ type: 'matrix', drive: p[3] === 1 ? 1.5 : 0, ll: 1, lr: 0, rl: 0, rr: 1 }), rev, taps([{ ms: 0, l: 1, r: 1 }], (p[2] / 100) * 1.5, 1.1)] }
    }
    case 'VRM': {
      const frozen = p[12] === 1
      // HI MULT over 1: everything rings by it, and what lies below 1.5 kHz is held back to LO MULT
      const long = frozen ? 1 : Math.max(1, p[7])
      const rev: FxRun = { kind: 'rev', settings: { tone: 'room', preDelay: p[0] / 1000, time: frozen ? 1000 : p[1] * long, size: 0.3 + p[2] / 100, density: p[3] / 30, loRatio: frozen ? 1 : p[6] / long, loFreq: long > 1 ? 1500 : 200, hiRatio: frozen ? 1 : Math.min(1, p[7]), hpf: p[8], lpf: hiCut(p[9]) } }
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
        b: ins({ type: 'matrix', drive: 0, ll: 1, lr: 0, rl: 0, rr: 1 }), dry: 1, feed: 0, ga: 1, gb: p[14] === 1 ? 1 : 0,
      }
    }
    case 'D/CR':
      return { kind: 'pair', a: patternDelay(p), b: comboChorus(n), dry: 1, feed: p[4] / 100, ...balance(p[5]) }
    case 'D/FL':
      return { kind: 'pair', a: patternDelay(p), b: comboFlanger(n, 'FL Feed'), dry: 1, feed: p[4] / 100, ...balance(p[5]) }
    case 'MODD': {
      const r = p[0] * [1, 1 / 2, 2 / 3, 3 / 2][p[1]]
      const [tone, size, time] = ([['room', 0.4, 0.15], ['room', 1, 0.3], ['hall', 1, 0.5]] as [ReverbTone, number, number][])[p[8]]
      const serial = p[7] === 1
      return {
        kind: 'pair', ...balance(p[11]), dry: serial ? 0 : 1, feed: serial ? 1 : 0,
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
    case 'AMBI': {
      const rev: FxRun = {
        kind: 'rev',
        level: n('Level'),
        settings: {
          tone: TONE[f.type],
          preDelay: n('Pre Delay') / 1000,
          time: n('Decay'),
          size: 0.3 + (n('Size') / 100) * (f.type === 'AMBI' ? 0.5 : 1),
          hiRatio: hiRatio(n('Damping')),
          diffusion: n('Diffuse') / 3,
          loRatio: f.type === 'AMBI' ? 1 : n('Bass Mult'),
          loFreq: f.type === 'PLAT' ? n('X-Over') : undefined,
          hpf: n('Lo Cut'),
          lpf: hiCut(n('Hi Cut')),
          envelope: f.type === 'HALL' ? n('Shape') / 1000 : 0,
        },
      }
      // the tail's modulation: Mod Speed (Hall, Plate), Modulate (Ambience)
      const depth = f.type === 'AMBI' ? n('Modulate') / 100 : f.type === 'PLAT' ? n('Mod Depth') / 50 : 0.3
      const rate = f.type === 'AMBI' ? 0.6 : 0.1 + n('Mod Speed') / 50
      return { kind: 'chain', runs: [rev, taps([{ ms: 0, l: 1, r: 1 }], depth * 0.5, rate), ...(f.type === 'HALL' ? [widen(n('Spread'))] : [])], level: f.type === 'AMBI' ? n('Level') + 20 * Math.log10(Math.max(0.05, n('Tail Gain') / 50)) : n('Level') }
    }
    case 'DLY': {
      // FACTOR L/R of TIME; OFFSET L/R moves the right side against the left (UM p.21)
      const t = n('Time')
      const off = n('Offset L/R')
      const l = Math.max(1, t * FACTORS[n('Factor L')] - Math.min(0, off))
      const r = Math.max(1, t * FACTORS[n('Factor R')] + Math.max(0, off))
      const mode = n('Mode')
      return ins({ type: 'taps', ms: [l, r], feed: Math.min(0.95, n('Feed L') / 100), feedR: Math.min(0.95, n('Feed R') / 100), cross: mode === 1, mono: mode === 2, lo: loCut(n('Lo Cut')), hi: n('Hi Cut'), feedHi: hiCut(n('Feed Hi Cut')), feedLo: loCut(n('Feed Lo Cut')), depth: 0, rate: 0, taps: [{ ms: l, l: 1, r: 0 }, { ms: r, l: 0, r: 1 }] })
    }
    case '3TAP': {
      const t = n('Time')
      const stage = (ms: number, gain: number, pan: number) => ({ ms, l: (gain / 100) * Math.min(1, 1 - pan / 100), r: (gain / 100) * Math.min(1, 1 + pan / 100) })
      return {
        kind: 'pair', dry: 1, feed: 0, ga: 1, gb: n('Dry') === 1 ? 1 : 0,
        a: ins({ type: 'taps', ms: [t, t], feed: n('Feed') / 100, cross: n('X-Feed') === 1, mono: n('Mono') === 1, lo: loCut(n('Lo Cut')), hi: n('Hi Cut'), feedHi: 0, depth: 0, rate: 0, taps: [stage(t, n('Gain Base'), n('Pan Base')), stage(t * FACTORS[n('Factor A')], n('Gain A'), n('Pan A')), stage(t * FACTORS[n('Factor B')], n('Gain B'), n('Pan B'))] }),
        b: ins({ type: 'matrix', drive: 0, ll: 1, lr: 0, rl: 0, rr: 1 }),
      }
    }
    case 'CRS':
      return ins({ type: 'chorus', rate: n('Speed'), depth: [n('Depth L') / 100, n('Depth R') / 100], ms: [n('Delay L'), n('Delay R')], phase: n('Phase') / 360, wave: n('Wave') / 100, spread: n('Spread') / 100, lo: loCut(n('Lo Cut')), hi: hiCut(n('Hi Cut')) })
    case 'FLNG':
      return ins({ type: 'flanger', rate: n('Speed'), depth: [n('Depth L') / 100, n('Depth R') / 100], ms: [n('Delay L'), n('Delay R')], phase: n('Phase') / 360, feed: n('Feed') / 100, feedLo: loCut(n('Feed Lo Cut')), feedHi: hiCut(n('Feed Hi Cut')), lo: loCut(n('Lo Cut')), hi: hiCut(n('Hi Cut')) })
    case 'PHAS':
      return ins({ type: 'phaser', rate: n('Speed'), depth: n('Depth') / 100, reso: n('Reso') / 100, base: 100 * Math.pow(40, n('Base') / 50), stages: Math.round(n('Stages')), wave: n('Wave') / 50, phase: n('Phase') / 360, env: n('Env Mod') / 100, attack: n('Attack'), hold: n('Hold'), release: n('Release') })
    case 'PIT': {
      const side = fx('HQ.PITCH', { PITCH: n('Semi'), FINE: n('Cent'), DELAY: n('Delay'), 'FB. GAIN': 0, HPF: loCut(n('Lo Cut')), LPF: hiCut(n('Hi Cut')) })
      return { kind: 'dual', a: side, b: side }
    }
    case 'PAN':
      // PHASE 0: both sides together (tremolo); 180: against each other (panner)
      return ins({ type: 'tremolo', rate: n('Speed'), depth: n('Depth') / 100, phase: n('Phase') / 360, wave: (n('Wave') + 50) / 100, envSpeed: n('Env Speed') / 100, envDepth: n('Env Depth') / 100, attack: n('Attack'), hold: n('Hold'), release: n('Release') })
    case 'GATE':
    case 'RVRS': {
      const gate = f.type === 'GATE'
      const room = (n('Decay') - 140) / 43 + 1
      return { ...fx(gate ? 'GATE REVERB' : 'REVERSE GATE', { TYPE: 'Type-A', 'INI. DLY': n('Pre Delay'), ROOMSIZE: room, 'ER NUM.': gate ? Math.min(19, Math.round(n('Density') * 0.38)) : 19, LIVENESS: gate ? 5 : n('Rise') / 5, 'DIFF.': n('Diffuse') / 3, DENSITY: 100, 'HI. RATIO': 1, 'FB GAIN': 0, HPF: loCut(n('Lo Cut')), LPF: 0, 'HSH F': n('HiSv Freq'), 'HSH G': n('HiSv Gain'), SPREAD: n('Spread'), ATTACK: gate ? n('Attack') : 0 }), mono: true, level: n('Level') }
    }
    case 'DIMC': {
      // MODE 1-4 deepen the chorus; ACTIVE off: only the dry sound
      const on = [3, 4, 5, 6].filter((k) => p[k] === 1).length
      if (n('Active') !== 1 || !on) return ins({ type: 'matrix', drive: 0, ll: 1, lr: 0, rl: 0, rr: 1 })
      const run = fx('SYMPHONIC', { 'FREQ.': 0.25 + on * 0.15, DEPTH: 15 + on * 15, 'MOD. DLY': 10, WAVE: 'Tri' })
      // MODE M: one sound in, the same on both outputs
      return n('Mode') === 1 ? run : { kind: 'chain', runs: [widen(0), { ...run, mix: n('Dry') === 1 ? 0.5 : 1 }, widen(0)] }
    }
    case 'FILT':
      return ins({ type: 'mood', rate: n('Speed'), depth: n('Depth') / 100, reso: n('Reso') / 100, base: n('Base'), mode: n('Mode'), wave: n('Wave'), phase: n('Phase') / 360, env: n('Env Mod') / 100, attack: n('Attack'), release: n('Release'), drive: n('Drive') / 100, steep: n('4 Pole') === 1, side: n('Side Chain') === 1 })
    case 'ROTA':
      return { ...fx('ROTARY', { SLOW: n('Lo Speed'), FAST: n('Hi Speed'), ACCEL: n('Accel') / 10, DRIVE: 0, SPEED: n('Speed') === 1 ? 'FAST' : 'SLOW', ROTATE: n('Stop') === 1 ? 'STOP' : 'START', LOW: Math.min(100, 100 - n('Balance')), HIGH: Math.min(100, 100 + n('Balance')), DISTANCE: n('Distance') }), mono: true }
    case 'D/RV':
      return { kind: 'pair', a: patternDelay(p), b: chamber(n), dry: 1, feed: p[4] / 100, ...balance(p[5]) }
    case 'CR/R':
      return { kind: 'pair', a: comboChorus(n), b: chamber(n), dry: 1, feed: 0, ...balance(n('Balance')) }
    case 'FL/R':
      return { kind: 'pair', a: comboFlanger(n, 'Feed'), b: chamber(n), dry: 1, feed: 0, ...balance(n('Balance')) }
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
      return ins({ type: 'limit', input: n('Input Gain'), output: n('Out Gain'), squeeze: n('Squeeze'), knee: n('Knee'), attack: n('Attack'), release: n('Release'), link: n('Stereo Link') === 1, auto: n('Auto Gain') === 1 })
    default:
      // the dual types are made of the others above
      throw new Error(`no settings for ${f.type}`)
    case 'DRV2':
      return { ...ins({ type: 'tube', drive: n('Drive') / 100, even: n('Even Ear') / 50, odd: n('Odd Ear') / 50, lo: n('Lo Cut') <= 20 ? 0 : n('Lo Cut'), hi: hiCut(n('Hi Cut')), low: n('Lo Gain'), lowHz: n('Lo Freq'), high: n('Hi Gain'), highHz: n('Hi Freq') }), level: n('Gain') }
    case 'AMP2':
      return ins({ type: 'amp', preamp: n('Preamp'), buzz: n('Buzz'), punch: n('Punch'), crunch: n('Crunch'), drive: n('Drive'), low: n('Low'), high: n('High'), level: n('Level'), cabinet: n('Cabinet') === 1 })
  }
}

/** A BALANCE knob of the X32, -100 (first effect) to +100 (second). */
const balance = (v: number) => between((v + 100) / 2)

/** The chamber reverb of the combination types: PRE DELAY, DECAY, SIZE, DAMPING, LO CUT. */
const chamber = (n: (name: string) => number): FxRun => ({ kind: 'rev', settings: { tone: 'hall', preDelay: n('Pre Delay') / 1000, time: n('Decay'), size: 0.3 + n('Size') / 100, hiRatio: hiRatio(n('Damping')), hpf: n('Lo Cut') } })

/** Room and Chamber (16 parameters): the reverb, its spin and spread, and two reflections or echoes. */
function bigReverb(p: number[], tone: ReverbTone, gains: [number, number], echo = false): FxRun {
  const rev: FxRun = { kind: 'rev', settings: { tone, preDelay: p[0] / 1000, time: p[1], size: 0.3 + p[2] / 100, hiRatio: hiRatio(p[3]), diffusion: p[4] / 10, loRatio: p[8], hpf: p[6], lpf: hiCut(p[7]), envelope: p[10] / 1000 } }
  // an ECHO FEED repeats after its ECHO DELAY, upside down below 0; with no delay there is nothing to repeat
  const loop = (k: 0 | 1) => (echo && p[12 + k] >= 5 ? Math.max(-0.95, Math.min(0.95, gains[k])) : 0)
  return {
    kind: 'pair', dry: 1, feed: 0, ga: 1, gb: 1, level: p[5],
    a: ins({ type: 'taps', ms: [Math.max(1, p[12]), Math.max(1, p[13])], feed: loop(0), feedR: loop(1), cross: false, mono: false, lo: 0, hi: 0, feedHi: 0, depth: 0, rate: 0, taps: [{ ms: p[12], l: gains[0], r: 0 }, { ms: p[13], l: 0, r: gains[1] }] }),
    b: { kind: 'chain', runs: [rev, taps([{ ms: 0, l: 1, r: 1 }], p[11] / 100, 0.8), widen(p[9])] },
  }
}

function enhancer(p: number[], spread: number, out: number, solo: number): FxRun {
  return ins({ type: 'enhance', bass: p[0], bassHz: freqKnob(p[1], 60, 300), mid: p[2], midQ: 0.3 + p[3] / 10, hi: p[4], hiHz: freqKnob(p[5], 2000, 12000), spread, out, solo: solo === 1 })
}
