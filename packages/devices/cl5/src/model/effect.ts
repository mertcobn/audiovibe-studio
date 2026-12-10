// Effects in the EFFECT racks (RM p137-144): parameters per effect type, knob steps, tempo
// synchronization, EFFECT TYPE changes. The mixer makes the sound (rackEffect.ts, audio/fxTypes.ts).

import { EFFECT_PARAMS } from './effectData'
import { RATIOS } from './dynamics'

// ---------------------------------------------------------------------------
// Effect types (RM p260-261 Effect Type List)
// ---------------------------------------------------------------------------

export interface EffectType {
  /** Title shown in bold on the rack (library item title). */
  title: string
  type: string
  /** 1IN/2OUT or 2IN/2OUT on the rack container (RM p139). */
  ins: 1 | 2
}

const fxType = (title: string, type: string, ins: 1 | 2): EffectType => ({ title, type, ins })

/**
 * The 54 effect types (RM p260-261). Inputs from the Data List descriptions ("One input, two
 * output…"); MONO DELAY reads [1IN/2OUT] on the RM p125 screenshot. TODO(verify): inputs of the
 * COMP276/260, EQUALIZER601, OPENDECK and M.BAND types (taken as two). Type names with "->" as
 * on the RM p140 EFFECT TYPE screenshot; the titles print without the arrow glyph in the PDF
 * text ("RevChorus") and are written "Rev->Chorus". TODO(verify) titles
 */
export const EFFECT_TYPES: EffectType[] = [
  fxType('REV-X Hall', 'REV-X HALL', 2),
  fxType('REV-X Room', 'REV-X ROOM', 2),
  fxType('REV-X Plate', 'REV-X PLATE', 2),
  fxType('Reverb Hall', 'REVERB HALL', 1),
  fxType('Reverb Room', 'REVERB ROOM', 1),
  fxType('Reverb Stage', 'REVERB STAGE', 1),
  fxType('Reverb Plate', 'REVERB PLATE', 1),
  fxType('Stereo Reverb', 'ST REVERB', 2),
  fxType('Early Ref.', 'EARLY REF.', 1),
  fxType('Gate Reverb', 'GATE REVERB', 1),
  fxType('Reverse Gate', 'REVERSE GATE', 1),
  fxType('Mono Delay', 'MONO DELAY', 1),
  fxType('Stereo Delay', 'STEREO DELAY', 2),
  fxType('Mod.Delay', 'MOD.DELAY', 1),
  fxType('Delay LCR', 'DELAY LCR', 1),
  fxType('Echo', 'ECHO', 2),
  fxType('Chorus', 'CHORUS', 2),
  fxType('Flange', 'FLANGE', 2),
  fxType('Symphonic', 'SYMPHONIC', 2),
  fxType('Phaser', 'PHASER', 2),
  fxType('Dyna.Flange', 'DYNA.FLANGE', 2),
  fxType('Dyna.Phaser', 'DYNA.PHASER', 2),
  fxType('HQ. Pitch', 'HQ.PITCH', 1),
  fxType('Dual Pitch', 'DUAL PITCH', 2),
  fxType('Tremolo', 'TREMOLO', 2),
  fxType('Auto Pan', 'AUTO PAN', 2),
  fxType('Rotary', 'ROTARY', 1),
  fxType('Ring Mod.', 'RING MOD.', 2),
  fxType('Mod.Filter', 'MOD.FILTER', 2),
  fxType('Dyna.Filter', 'DYNA.FILTER', 2),
  fxType('Rev+Chorus', 'REV+CHORUS', 1),
  fxType('Rev->Chorus', 'REV->CHORUS', 1),
  fxType('Rev+Flange', 'REV+FLANGE', 1),
  fxType('Rev->Flange', 'REV->FLANGE', 1),
  fxType('Rev+Sympho.', 'REV+SYMPHO.', 1),
  fxType('Rev->Sympho.', 'REV->SYMPHO.', 1),
  fxType('Rev->Pan', 'REV->PAN', 1),
  fxType('Delay+Er.', 'DELAY+ER.', 1),
  fxType('Delay->Er.', 'DELAY->ER.', 1),
  fxType('Delay+Rev', 'DELAY+REV', 1),
  fxType('Delay->Rev', 'DELAY->REV', 1),
  fxType('Dist->Delay', 'DIST->DELAY', 1),
  fxType('Multi Filter', 'MULTI FILTER', 2),
  fxType('Freeze', 'FREEZE', 1),
  fxType('Distortion', 'DISTORTION', 1),
  fxType('Amp Simulate', 'AMP SIMULATE', 1),
  fxType('Comp276', 'COMP276', 2),
  fxType('Comp276S', 'COMP276S', 2),
  fxType('Comp260', 'COMP260', 2),
  fxType('Comp260S', 'COMP260S', 2),
  fxType('Equalizer601', 'EQUALIZER601', 2),
  fxType('OpenDeck', 'OPENDECK', 2),
  fxType('M.Band Dyna.', 'M.BAND DYNA.', 2),
  fxType('M.Band Comp', 'M.BAND COMP', 2),
]

export function effectType(type: string): EffectType {
  return EFFECT_TYPES.find((t) => t.type === type) ?? EFFECT_TYPES[0]
}

/** HQ.PITCH and FREEZE only in racks 1, 3, 5 and 7 (RM p140 NOTE). */
export function effectAllowed(type: string, rack: number): boolean {
  return rack % 2 === 1 || (type !== 'HQ.PITCH' && type !== 'FREEZE')
}


/** Note values of the NOTE parameters (RM p143), as fractions of a whole note. */
export const NOTE_VALUES: [string, number][] = [
  ['1/48', 1 / 48],
  ['1/24', 1 / 24],
  ['1/16', 1 / 16],
  ['1/12', 1 / 12],
  ['3/32', 3 / 32],
  ['1/8', 1 / 8],
  ['1/6', 1 / 6],
  ['3/16', 3 / 16],
  ['1/4', 1 / 4],
  ['3/8', 3 / 8],
  ['1/2', 1 / 2],
  ['3/4', 3 / 4],
  ['1/1', 1],
  ['2/1', 2],
]

const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']
/** MIDI TRG of FREEZE: OFF, C1-C6, ALL (RM p270). */
const MIDI_TRG = ['OFF', ...Array.from({ length: 61 }, (_, i) => `${NOTE_NAMES[i % 12]}${1 + Math.floor(i / 12)}`), 'ALL']

// ---------------------------------------------------------------------------
// Ranges → knob positions
// ---------------------------------------------------------------------------

export type ParamValue = number | string

export type ParamSpec =
  | { kind: 'list'; values: string[] }
  | {
      kind: 'num'
      /** First and last value as printed (a Q range runs from wide to narrow: "10.0-0.10"). */
      from: number
      to: number
      decimals: number
      unit: string
      log: boolean
      /** Named values before and after the range ("THRU, 21.2 Hz-8.00 kHz", "OFF, -60 to 0 dB"). */
      pre: string[]
      post: string[]
      /** Printed in seconds ("0.3-99.0 s"): kept in ms, shown in s with this many decimals. */
      seconds?: number
    }

const RATIO_LABEL = (r: number) => `${r}:1`

/** One end of a numeric range: value, decimals, unit ("22.0 Hz", "8.00 kHz", "-12.0 dB", "R63"). */
function parseEnd(s: string): { v: number; dec: number; unit: string } | null {
  const m = /^([+-]?\d+(?:\.(\d+))?)\s*([a-zA-Z%°]*)$/.exec(s.trim())
  if (!m) return null
  return { v: Number(m[1]), dec: m[2]?.length ?? 0, unit: m[3] }
}

/** Times are kept in ms and frequencies in Hz. */
function normalize(e: { v: number; dec: number; unit: string }): { v: number; dec: number; unit: string } {
  if (e.unit === 'kHz') return { v: e.v * 1000, dec: Math.max(0, e.dec - 3), unit: 'Hz' }
  if (e.unit === 's') return { v: e.v * 1000, dec: Math.max(0, e.dec - 3), unit: 'ms' }
  return e
}

/** Turn a Data List range string into a knob spec. */
export function parseRange(range: string): ParamSpec {
  if (range === 'NOTES') return { kind: 'list', values: NOTE_VALUES.map(([n]) => n) }
  if (range === 'MIDITRG') return { kind: 'list', values: MIDI_TRG }
  if (range === 'L63 to R63') return { kind: 'num', from: -63, to: 63, decimals: 0, unit: 'pan', log: false, pre: [], post: [] }
  // Ratios "1:1 to 20:1": the ratio steps of the dynamics (RM p299). TODO(verify) steps
  const ratio = /^1:1 to (\d+):1$/.exec(range)
  if (ratio) return { kind: 'list', values: RATIOS.filter((r) => r <= Number(ratio[1])).map(RATIO_LABEL) }
  // "OFF/ON", "Sine/Tri"
  if (range.includes('/') && !/\d/.test(range)) return { kind: 'list', values: range.split(/\s*\/\s*/) }
  const parts = range.split(/\s*,\s*/)
  const rangeIdx = parts.findIndex((p) => /\d.*(?:-|to)\s*[+-]?\d/.test(p))
  if (rangeIdx < 0) return { kind: 'list', values: parts }
  const m = /^(.+?)\s*(?:\bto\b|(?<=[\d%a-zA-Z])-)\s*(.+)$/.exec(parts[rangeIdx])
  const a = m && parseEnd(m[1])
  const b = m && parseEnd(m[2])
  if (!a || !b) return { kind: 'list', values: parts }
  const unitA = a.unit || b.unit
  const na = normalize({ ...a, unit: unitA })
  const nb = normalize(b)
  const unit = nb.unit || na.unit
  const lo = Math.min(na.v, nb.v)
  const hi = Math.max(na.v, nb.v)
  // Frequencies, Q and times spanning two decades or more are stepped geometrically
  const log = lo > 0 && (unit === 'Hz' || (unit === '' && na.v > nb.v) || hi / lo >= 50)
  const seconds = a.unit === 's' || (!a.unit && b.unit === 's') ? Math.max(a.dec, b.dec) : undefined
  return { kind: 'num', from: na.v, to: nb.v, decimals: Math.max(na.dec, nb.dec), unit, log, pre: parts.slice(0, rangeIdx), post: parts.slice(rangeIdx + 1), seconds }
}

/** Value text on a knob, unit included as on the RM p140 screenshot ("180 Hz", "2.00kHz", "23ms", "0.0dB", "L63", "THRU"). */
export function formatParam(spec: ParamSpec, v: ParamValue): string {
  if (typeof v === 'string' || spec.kind === 'list') return String(v)
  if (spec.unit === 'pan') return v === 0 ? 'C' : v < 0 ? `L${-v}` : `R${v}`
  if (spec.unit === 'Hz') return v >= 1000 ? `${(v / 1000).toFixed(v >= 10000 ? 1 : 2)}kHz` : `${v.toFixed(v < 100 ? 1 : 0)} Hz`
  if (spec.seconds !== undefined) return `${(v / 1000).toFixed(spec.seconds)}s`
  if (spec.unit === 'ms' && v >= 1000 && Math.max(Math.abs(spec.from), Math.abs(spec.to)) >= 10000) return `${(v / 1000).toFixed(2)}s`
  const sign = spec.from < 0 && v > 0 ? '+' : ''
  const unit = ['dB', 'ms', '%', 'dBFS'].includes(spec.unit) ? spec.unit : ''
  return `${sign}${v.toFixed(spec.decimals)}${unit}`
}

const roundTo = (v: number, dec: number) => Number(v.toFixed(dec))

/**
 * Turn a parameter by detents. Lists move one item per detent; numbers move one display step
 * when fine, or about 1/128 of the range (1/24 octave on a geometric scale) otherwise. Named
 * values sit before and after the range. TODO(verify): knob step sizes.
 */
export function turnParam(spec: ParamSpec, v: ParamValue, detents: number, fine: boolean): ParamValue {
  if (spec.kind === 'list') {
    const i = Math.max(0, spec.values.indexOf(String(v)))
    return spec.values[Math.max(0, Math.min(spec.values.length - 1, i + detents))]
  }
  const dir = spec.to >= spec.from ? 1 : -1
  let cur = v
  for (let k = 0; k < Math.abs(detents); k++) cur = stepOnce(spec, cur, Math.sign(detents) * dir, fine)
  return cur
}

function stepOnce(spec: Extract<ParamSpec, { kind: 'num' }>, v: ParamValue, sign: number, fine: boolean): ParamValue {
  const lo = Math.min(spec.from, spec.to)
  const hi = Math.max(spec.from, spec.to)
  // named values sit below and above the range ("THRU, 21.2 Hz…", "…, OFF")
  const low = spec.from <= spec.to ? spec.pre : spec.post
  const high = spec.from <= spec.to ? spec.post : spec.pre
  if (typeof v === 'string') {
    const li = low.indexOf(v)
    if (li >= 0) return sign > 0 ? (li + 1 < low.length ? low[li + 1] : lo) : low[Math.max(0, li - 1)]
    const hiIdx = high.indexOf(v)
    if (hiIdx >= 0) return sign < 0 ? (hiIdx > 0 ? high[hiIdx - 1] : hi) : high[Math.min(high.length - 1, hiIdx + 1)]
    return lo
  }
  // one displayed digit: 0.1 s on a range printed in seconds
  const unitStep = spec.seconds !== undefined ? 10 ** (3 - spec.seconds) : 10 ** -spec.decimals
  let next: number
  if (spec.log) next = v * 2 ** ((sign * (fine ? 1 : 4)) / 96)
  else next = v + sign * (fine ? unitStep : Math.max(unitStep, roundTo((hi - lo) / 128, spec.decimals)))
  const snap = (x: number) => roundTo(Math.round(x / unitStep) * unitStep, spec.decimals)
  next = snap(next)
  if (next === v) next = snap(v + sign * unitStep)
  if (next > hi) return high.length ? high[0] : hi
  if (next < lo) return low.length ? low[low.length - 1] : lo
  return next
}

// ---------------------------------------------------------------------------
// Effect state
// ---------------------------------------------------------------------------

export interface EffectParam {
  name: string
  spec: ParamSpec
}

/** Parameters of an effect type, in Data List order. */
export function effectParams(type: string): EffectParam[] {
  return (EFFECT_PARAMS[type] ?? []).map(([name, range]) => ({ name, spec: parseRange(range) }))
}

/** MIX BAL. knob: 0-100 % (RM p141 9). */
export const MIX_BAL_SPEC: ParamSpec = { kind: 'num', from: 0, to: 100, decimals: 0, unit: '%', log: false, pre: [], post: [] }

/** TEMPO of the tempo field: 20-300 BPM (RM p143 NOTE: tap tempo range). TODO(verify) range and step */
export const TEMPO_MIN = 20
export const TEMPO_MAX = 300

export interface EffectState {
  /** Title shown on the rack: the type's title, or the library item's title after a recall. */
  title: string
  params: Record<string, ParamValue>
  /** MIX BAL. in % (100 = effect sound only). 100% on the RM p140 screenshot. TODO(verify) */
  mixBal: number
  /** TEMPO in BPM, shared through SYNC (RM p143); not stored in the effect library. */
  tempo: number
  midiClk: boolean
  /** Lit SOLO buttons of M.BAND DYNA./M.BAND COMP, or PLAY/REC of FREEZE (RM p141). */
  solo: string[]
}

/** Starting values of the reverbs: a usable hall, not the ends of the ranges. TODO(verify) against the library items. */
const REVX_START: Record<string, ParamValue> = { 'HI. RATIO': 0.6, 'LO. RATIO': 1, 'LO.FREQ': 250, 'DIFF.': 10, 'ROOM SIZE': 20, DECAY: 32 }
const REVERB_START: Record<string, ParamValue> = { 'HI. RATIO': 0.6, 'LO. RATIO': 1, 'DIFF.': 10, DENSITY: 100 }

/**
 * Starting values of the other types: a usable effect instead of the ends of the ranges (a level
 * at 0, a depth of 0 %, a dark HI. RATIO 0.1). TODO(verify) against the library items 1-27.
 */
const DLY = { 'HI. RATIO': 0.7 }
const MOD = { 'FREQ.': 0.8, DEPTH: 50 }
const ER = { LIVENESS: 5, 'DIFF.': 10, DENSITY: 100, 'ER NUM.': 19, 'HI. RATIO': 0.7 }
const REV = { 'HI. RATIO': 0.6, 'DIFF.': 10, DENSITY: 100, 'REV TIME': 2600 }
const DIST = { DRIVE: 50, MASTER: 50 }
const COMBO_DLY = { 'DELAY L': 250, 'DELAY R': 375, 'FB. DLY': 500, 'FB. GAIN': 30 }
const FX_START: Record<string, Record<string, ParamValue>> = {
  'EARLY REF.': ER,
  'GATE REVERB': ER,
  'REVERSE GATE': { ...ER, TYPE: 'Type-B' },
  'MONO DELAY': { ...DLY, DELAY: 350, 'FB. GAIN': 30 },
  'STEREO DELAY': { ...DLY, 'DELAY L': 250, 'DELAY R': 375, 'FB. G L': 30, 'FB. G R': 30 },
  'MOD.DELAY': { ...DLY, DELAY: 350, 'FB. GAIN': 30, 'FREQ.': 0.5, DEPTH: 20 },
  'DELAY LCR': { ...DLY, 'DELAY L': 250, 'DELAY C': 375, 'DELAY R': 500, 'FB. DLY': 500, 'LEVEL L': 100, 'LEVEL C': 100, 'LEVEL R': 100, 'FB. GAIN': 30 },
  ECHO: { ...DLY, 'DELAY L': 250, 'DELAY R': 375, 'FB.DLY L': 250, 'FB.DLY R': 375, 'FB. G L': 30, 'FB. G R': 30 },
  CHORUS: { 'FREQ.': 0.8, 'AM DEPTH': 20, 'PM DEPTH': 50, 'MOD. DLY': 10 },
  FLANGE: { ...MOD, 'MOD. DLY': 2, 'FB. GAIN': 50 },
  SYMPHONIC: { ...MOD, 'MOD. DLY': 10 },
  PHASER: { ...MOD, OFFSET: 30, 'FB. GAIN': 30, STAGE: '8' },
  'DYNA.FLANGE': { SENSE: 50, 'FB.GAIN': 50 },
  'DYNA.PHASER': { SENSE: 50, 'FB.GAIN': 30, STAGE: '8' },
  'DUAL PITCH': { 'PITCH 1': -12, 'LEVEL 1': 100, 'PAN 1': -63, 'PITCH 2': 12, 'LEVEL 2': 100, 'PAN 2': 63 },
  TREMOLO: { 'FREQ.': 4, DEPTH: 50 },
  'AUTO PAN': { 'FREQ.': 0.8, DEPTH: 100 },
  ROTARY: { ROTATE: 'START', FAST: 6, ACCEL: 5, LOW: 100, HIGH: 100 },
  'RING MOD.': { 'OSC FREQ': 440 },
  'MOD.FILTER': { ...MOD, OFFSET: 50, LEVEL: 100 },
  'DYNA.FILTER': { SENSE: 50, LEVEL: 100 },
  'REV+CHORUS': { ...REV, 'REV/CHO': 50, 'PM DEPTH': 50, 'AM DEPTH': 20, 'MOD. DLY': 10 },
  'REV->CHORUS': { ...REV, 'REV.BAL': 50, 'PM DEPTH': 50, 'AM DEPTH': 20, 'MOD. DLY': 10 },
  'REV+FLANGE': { ...REV, 'REV/FLG': 50, DEPTH: 50, 'MOD. DLY': 2, 'FB. GAIN': 50 },
  'REV->FLANGE': { ...REV, 'REV.BAL': 50, DEPTH: 50, 'MOD. DLY': 2, 'FB. GAIN': 50 },
  'REV+SYMPHO.': { ...REV, 'REV/SYM': 50, DEPTH: 50, 'MOD. DLY': 10 },
  'REV->SYMPHO.': { ...REV, 'REV.BAL': 50, DEPTH: 50, 'MOD. DLY': 10 },
  'REV->PAN': { ...REV, 'REV.BAL': 50, DEPTH: 100 },
  'DELAY+ER.': { ...ER, ...COMBO_DLY, 'DLY/ER': 50 },
  'DELAY->ER.': { ...ER, ...COMBO_DLY, 'DLY.BAL': 50 },
  'DELAY+REV': { ...COMBO_DLY, 'DELAY HI': 0.7, 'DLY/REV': 50, 'REV TIME': 2600, 'REV HI': 0.6, 'DIFF.': 10, DENSITY: 100 },
  'DELAY->REV': { ...COMBO_DLY, 'DELAY HI': 0.7, 'DLY.BAL': 50, 'REV TIME': 2600, 'REV HI': 0.6, 'DIFF.': 10, DENSITY: 100 },
  'DIST->DELAY': { ...DIST, ...DLY, DELAY: 350, 'FB. GAIN': 30, DEPTH: 20, 'DLY.BAL': 50 },
  'MULTI FILTER': { 'TYPE 1': 'LPF', 'FREQ. 1': 300, 'LEVEL 1': 100, 'TYPE 2': 'BPF', 'FREQ. 2': 1000, 'LEVEL 2': 100, 'TYPE 3': 'HPF', 'FREQ. 3': 4000, 'LEVEL 3': 100 },
  DISTORTION: DIST,
  'AMP SIMULATE': { ...DIST, BASS: 50, MIDDLE: 50, TREBLE: 50, 'CAB DEP': 100 },
  COMP260: { RATIO1: 4, RATIO2: 4, 'THRE.1': -20, 'THRE.2': -20 },
  COMP260S: { RATIO: 4, 'THRE.': -20 },
}

/** Factory values not in the manuals: values from the RM p140 screenshot (M.BAND COMP), else guesses. */
const DEFAULT_OVERRIDES: Record<string, Record<string, ParamValue>> = {
  ...FX_START,
  'REV-X HALL': REVX_START,
  'REV-X ROOM': REVX_START,
  'REV-X PLATE': REVX_START,
  'REVERB HALL': REVERB_START,
  'REVERB ROOM': REVERB_START,
  'REVERB STAGE': REVERB_START,
  'REVERB PLATE': REVERB_START,
  'ST REVERB': REVERB_START,
  'M.BAND COMP': {
    'L-M XOVER': 180,
    'M-H XOVER': 2000,
    SLOPE: '-12 dB',
    CEILING: 0,
    'LOW THRE': 0,
    'MID THRE': 0,
    'HI. THRE': 0,
    'LOW RAT': '2:1',
    'MID RAT': '2:1',
    'HI. RAT': '2:1',
    'LOW ATK': 23,
    'MID ATK': 23,
    'HI. ATK': 23,
    'LOW REL': 128,
    'MID REL': 128,
    'HI. REL': 128,
    'LOW KNEE': 3,
    'MID KNEE': 3,
    'HI. KNEE': 3,
  },
}

/**
 * Initial value of a parameter. The manuals give ranges only (the read-only library items 1-27
 * hold the real values): a named THRU/OFF value, else 0 when in range, else the start of the
 * range; lists start at their first item, NOTE at 1/4. TODO(verify) every default.
 */
export function defaultParam(type: string, p: EffectParam): ParamValue {
  const o = DEFAULT_OVERRIDES[type]?.[p.name]
  return o !== undefined ? o : rangeDefault(p)
}

/** The value a parameter started at before its type had starting values: the range rule above. */
function rangeDefault(p: EffectParam): ParamValue {
  const s = p.spec
  if (s.kind === 'list') return s.values.includes('1/4') ? '1/4' : s.values[0]
  const named = [...s.pre, ...s.post].find((x) => x === 'THRU' || x === 'OFF')
  if (named) return named
  const lo = Math.min(s.from, s.to)
  const hi = Math.max(s.from, s.to)
  if (lo <= 0 && hi >= 0 && !s.log) return 0
  return s.log ? roundTo(Math.sqrt(lo * hi), s.decimals) : s.from
}

/**
 * Racks saved before the other effect types made sound hold the range rule's values (silent levels,
 * zero depths). Untouched, every value FX_START sets is still at that rule: they play the starting
 * values of today. A rack with any of them changed is kept as it is.
 */
export function withFxStart(type: string, params: Record<string, ParamValue>): Record<string, ParamValue> {
  const start = FX_START[type]
  if (!start) return params
  const specs = effectParams(type).filter((p) => p.name in start)
  if (!specs.every((p) => params[p.name] === undefined || params[p.name] === rangeDefault(p))) return params
  if (specs.every((p) => params[p.name] === start[p.name])) return params
  return { ...params, ...Object.fromEntries(specs.map((p) => [p.name, start[p.name]])) }
}

export function createEffect(type: string): EffectState {
  const params: Record<string, ParamValue> = {}
  for (const p of effectParams(type)) params[p.name] = defaultParam(type, p)
  return { title: effectType(type).title, params, mixBal: 100, tempo: 120, midiClk: false, solo: [] }
}

/** EFFECT TYPE window: the new type starts from its own values; TEMPO stays (RM p143). */
export function changeEffectType(fx: EffectState, type: string): EffectState {
  return { ...createEffect(type), tempo: fx.tempo, midiClk: fx.midiClk }
}

/** Effect types with a BPM field: those with a SYNC parameter (RM p141 TEMPO). */
export function hasTempo(type: string): boolean {
  return effectParams(type).some((p) => p.name === 'SYNC')
}

// ---------------------------------------------------------------------------
// Tempo synchronization (RM p143)
// ---------------------------------------------------------------------------

/** The DELAY or FREQ. parameter a NOTE parameter sets. */
export function noteTarget(type: string, note: string): string | null {
  const names = effectParams(type).map((p) => p.name)
  const pick = (...c: string[]) => c.find((x) => names.includes(x)) ?? null
  switch (note) {
    case 'NOTE':
      return pick('DELAY', 'FREQ.')
    case 'NOTE L':
      return pick('DELAY L')
    case 'NOTE R':
      return pick('DELAY R')
    case 'NOTE C':
      return pick('DELAY C')
    case 'NOTE FB':
      return pick('FB. DLY')
    case 'NOTE FBL':
      return pick('FB.DLY L')
    case 'NOTE FBR':
      return pick('FB.DLY R')
    case 'NOTE 1':
      return pick('DELAY 1')
    case 'NOTE 2':
      return pick('DELAY 2')
    case 'DLY.NOTE':
      return pick('DELAY')
    case 'MOD.NOTE':
      return pick('FREQ.')
    case 'FM NOTE':
      return pick('FM FREQ.')
  }
  return null
}

/** DELAY = NOTE × 4 × (60/TEMPO) s; FREQ. = (TEMPO/60) / (NOTE × 4) Hz (RM p143). */
export function syncValue(target: string, note: number, tempo: number): number {
  if (target.includes('FREQ')) return roundTo(tempo / 60 / (note * 4), 2)
  return roundTo(note * 4 * (60 / tempo) * 1000, 1)
}

function noteFraction(v: ParamValue): number | undefined {
  return NOTE_VALUES.find(([n]) => n === v)?.[1]
}

/** Recompute the DELAY/FREQ. values from the NOTEs while SYNC is ON. */
function applySync(type: string, fx: EffectState, only?: string): void {
  if (fx.params.SYNC !== 'ON') return
  const specs = Object.fromEntries(effectParams(type).map((p) => [p.name, p.spec]))
  for (const name of Object.keys(fx.params)) {
    if (!/NOTE/.test(name) || (only && name !== only)) continue
    const target = noteTarget(type, name)
    const frac = noteFraction(fx.params[name])
    const spec = target ? specs[target] : undefined
    if (!target || frac === undefined || spec?.kind !== 'num') continue
    const v = syncValue(target, frac, fx.tempo)
    const lo = Math.min(spec.from, spec.to)
    const hi = Math.max(spec.from, spec.to)
    fx.params[target] = Math.max(lo, Math.min(hi, v))
  }
}

/** Turn an effect parameter; NOTE changes set their DELAY/FREQ. under SYNC (RM p143). */
export function turnEffectParam(type: string, fx: EffectState, name: string, detents: number, fine: boolean): void {
  const p = effectParams(type).find((x) => x.name === name)
  if (!p) return
  fx.params[name] = turnParam(p.spec, fx.params[name], detents, fine)
  if (/NOTE/.test(name)) applySync(type, fx, name)
  if (name === 'SYNC') applySync(type, fx)
}

/** TEMPO change: every NOTE re-sets its DELAY/FREQ. (RM p143 example 2). */
export function setTempo(type: string, fx: EffectState, bpm: number): void {
  fx.tempo = Math.max(TEMPO_MIN, Math.min(TEMPO_MAX, Math.round(bpm)))
  applySync(type, fx)
}

/** Equalizer601 FLAT: every band gain to 0 dB (RM p141). */
export function flatEq601(fx: EffectState): void {
  for (const k of Object.keys(fx.params)) if (/^(LO|MID\d|HI) G$/.test(k)) fx.params[k] = 0
}

/** Parameters with their own field instead of a knob (RM p141 special parameter field). */
export function specialParams(type: string): string[] {
  return type === 'EQUALIZER601' ? ['TYPE'] : []
}

/** Library presets 1-27 are effect types 1-27 (RM p153). */
export const EFFECT_PRESET_TYPES = EFFECT_TYPES.slice(0, 27).map((t) => t.type)

/**
 * Knob grid of EFFECT EDIT: four rows of eight, MIX BAL. at the bottom right (RM p140 screenshot).
 * The M.BAND COMP rows are the screenshot's; M.BAND DYNA. follows the same grouping; other types
 * fill the rows in Data List order. TODO(verify) every layout but M.BAND COMP.
 */
export function effectLayout(type: string, names: string[]): (string | null)[][] {
  const _ = null
  if (type === 'M.BAND COMP') {
    return [
      ['L-M XOVER', 'M-H XOVER', 'SLOPE', 'LOW GAIN', 'MID GAIN', 'HI. GAIN', 'TOTAL', 'CEILING'],
      ['LOW THRE', 'LOW RAT', 'LOW ATK', 'LOW REL', 'LOW KNEE', 'LOW BYP', _, 'LOOKUP'],
      ['MID THRE', 'MID RAT', 'MID ATK', 'MID REL', 'MID KNEE', 'MID BYP', _, _],
      ['HI. THRE', 'HI. RAT', 'HI. ATK', 'HI. REL', 'HI. KNEE', 'HI. BYP', 'MAKE UP', 'MIX BAL.'],
    ]
  }
  if (type === 'M.BAND DYNA.') {
    return [
      ['L-M XOVER', 'M-H XOVER', 'SLOPE', 'LOW GAIN', 'MID GAIN', 'HI. GAIN', 'TOTAL', 'CEILING'],
      ['CMP.THRE', 'CMP.RAT', 'CMP.ATK', 'CMP.REL', 'CMP.KNEE', 'CMP.BYP', _, 'LOOKUP'],
      ['EXP.THRE', 'EXP.RAT', _, 'EXP.REL', _, 'EXP.BYP', _, 'PRESENCE'],
      ['LIM.THRE', _, 'LIM.ATK', 'LIM.REL', 'LIM.KNEE', 'LIM.BYP', 'MAKE UP', 'MIX BAL.'],
    ]
  }
  const cells: (string | null)[] = [...names]
  const rows = Math.max(4, Math.ceil((cells.length + 1) / 8))
  while (cells.length < rows * 8 - 1) cells.push(null)
  cells.push('MIX BAL.')
  return Array.from({ length: rows }, (_r, i) => cells.slice(i * 8, i * 8 + 8))
}
