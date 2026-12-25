// The PM7's saved settings (spec 2026-12-25-pm7-rpio622-design.md): plain JSON in the project's
// deviceState. Structure and sizes from the RIVAGE PM Operation Manual (OM) and the CSD-R7 data sheet.
// `parsePm7State` repairs broken or partial saves and clamps numbers, so a damaged project always opens.
// Later stages add their own parts (scenes, plug-ins, monitor, screens); a new field needs no new version.

export const VERSION = 1
export const CHANNELS = 120
export const MIXES = 60
export const MATRICES = 24
export const DCAS = 24
export const MUTE_GROUPS = 12

/** Fader and send floor (−∞ on the console). */
export const OFF_DB = -138
export const FADER_MAX = 10
/** Head amp range (data sheet p.3, "GAIN: +66 dB" and "−6 dB"): the Rio's scale. */
export const GAIN_MIN = -6
export const GAIN_MAX = 66

export const EQ_TYPES = ['PRECISE', 'AGGRESSIVE', 'SMOOTH', 'LEGACY'] as const
export const DYN_TYPES = ['LEGACY COMP', 'COMP260', 'GATE', 'DE-ESSER', 'EXPANDER', 'DUCKING'] as const
export const HPF_SLOPES = [6, 12, 18, 24] as const
export const LPF_SLOPES = [6, 12] as const

export interface Filter {
  on: boolean
  freq: number
  /** dB/oct: HPF_SLOPES or LPF_SLOPES. */
  slope: number
}

export interface EqBand {
  freq: number
  gain: number
  q: number
  /** Pressing [Q] and [FREQUENCY] together bypasses the band (OM p.197). */
  bypass: boolean
}

export interface Eq {
  on: boolean
  type: string
  bands: EqBand[]
  /** Lowest and highest band as L SHELF / H SHELF (OM p.26, p.29). */
  lowShelf: boolean
  highShelf: boolean
}

export interface Dynamics {
  on: boolean
  type: string
  threshold: number
  ratio: number
  /** ms */
  attack: number
  release: number
  hold: number
  /** GATE / DUCKING: how far it closes, dB. */
  range: number
  gain: number
  /** Knee: 0 hard. */
  knee: number
  /** DE-ESSER. */
  freq: number
  q: number
}

/** Sends as columns (120 channels × 84 buses): far smaller to save than one object per send. */
export interface Sends {
  level: number[]
  on: boolean[]
  pre: boolean[]
}

export interface Delay {
  on: boolean
  /** ms, 0…1000 */
  ms: number
}

/** What every channel strip, input or output, has. */
export interface Strip {
  name: string
  /** Channel colour name (OM p.70: eleven, OFF among them). */
  color: string
  hpf: Filter
  lpf: Filter
  eq: Eq
  dyn: Dynamics[]
  delay: Delay
  /** [ON] of INSERT 1 and 2. */
  insert: boolean[]
  fader: number
  on: boolean
  /** −63…+63; balance on a stereo strip. */
  pan: number
  dca: boolean[]
  muteGroups: boolean[]
  recallSafe: boolean
  muteSafe: boolean
  isolate: boolean
}

export interface Channel extends Strip {
  /** Analog gain, +48V and SILK belong to the head amp in use; the panel shares them with the RPio622 / Rio. */
  gain: number
  phantom: boolean
  silk: { on: boolean; color: 'BLUE' | 'RED'; texture: number }
  /** Gain compensation. */
  gc: boolean
  dgain: number
  invert: boolean
  toStereo: boolean[]
  /** MIX 1-60, then MATRIX 1-24. */
  sends: Sends
}

/** MIX: sends into MATRIX 1-24 and STEREO A, B. */
export interface MixBus extends Strip {
  toStereo: boolean[]
  sends: Sends
}

/** STEREO A, B: sends into MATRIX 1-24. `mono`: both sides carry L + R (OM p.33, STEREO B as LCR centre). */
export interface StereoBus extends Strip {
  mono: boolean
  sends: Sends
}

export interface Pm7State {
  version: number
  channels: Channel[]
  mixes: MixBus[]
  matrices: Strip[]
  stereos: StereoBus[]
  dcas: { name: string; color: string; fader: number; on: boolean }[]
  /** Mute groups that are muting now. */
  muteGroups: boolean[]
  /** BUS SETUP per pair, MIX 1-60 then MATRIX 1-24 (OM p.141). FIXED: MIX pairs only. */
  buses: { stereo: boolean[]; fixed: boolean[]; panLink: boolean[] }
  /**
   * PATCH. `inputs` and `inputsB`: port of each channel's INPUT A and B ('' = none, as from the factory:
   * System Setup Guide p.37). `useB`: the channel plays INPUT B. `outputs`: what OUTPUT_JACKS play ('' = nothing).
   * Port names are set by model/patch.ts (sound stage): 'OMNI n', 'AES n', 'M<unit> RY<slot> n', 'DANTE n'.
   */
  patch: { inputs: string[]; inputsB: string[]; useB: boolean[]; outputs: string[] }
  /** The selected strip: 'ch n', 'mix n', 'mtx n', 'st a', 'st b' (1-based). */
  selected: string
}

const times = <T>(n: number, f: (i: number) => T): T[] => Array.from({ length: n }, (_, i) => f(i))

// TODO(verify) factory LPF, dynamics and output EQ values: not printed in the OM.
const dynamics = (type: string): Dynamics => ({
  on: false, type, threshold: -20, ratio: 2, attack: 30, release: 250, hold: 10, range: -40, gain: 0, knee: 2, freq: 2000, q: 1,
})
const band = (freq: number): EqBand => ({ freq, gain: 0, q: 1.4, bypass: false })
/** Input: as the displays of the product photo show it (125, 355, 3.55k, 10.0k). */
const INPUT_EQ = [125, 355, 3550, 10000]
const OUTPUT_EQ = [63, 125, 250, 500, 1000, 2000, 4000, 8000]

const sends = (n: number): Sends => ({ level: times(n, () => OFF_DB), on: times(n, () => true), pre: times(n, () => false) })

function strip(name: string, input: boolean): Strip {
  return {
    name,
    color: 'OFF',
    hpf: { on: false, freq: 80, slope: 12 },
    lpf: { on: false, freq: 16000, slope: 12 },
    eq: { on: true, type: 'PRECISE', bands: (input ? INPUT_EQ : OUTPUT_EQ).map(band), lowShelf: false, highShelf: false },
    dyn: input ? [dynamics('GATE'), dynamics('LEGACY COMP')] : [dynamics('LEGACY COMP')],
    delay: { on: false, ms: 0 },
    insert: [false, false],
    fader: input ? OFF_DB : 0,
    on: true,
    pan: 0,
    dca: times(DCAS, () => false),
    muteGroups: times(MUTE_GROUPS, () => false),
    recallSafe: false,
    muteSafe: false,
    isolate: false,
  }
}

const channel = (i: number): Channel => ({
  // the console pads "ch" names to 4 characters (product photo: "ch 1", "ch12")
  ...strip(`ch${String(i + 1).padStart(2)}`, true),
  gain: GAIN_MIN,
  phantom: false,
  silk: { on: false, color: 'BLUE', texture: 0 },
  gc: false,
  dgain: 0,
  invert: false,
  toStereo: [true, false],
  sends: sends(MIXES + MATRICES),
})

export function createPm7State(): Pm7State {
  const pairs = (MIXES + MATRICES) / 2
  return {
    version: VERSION,
    channels: times(CHANNELS, channel),
    mixes: times(MIXES, (i) => ({ ...strip(`MX${i + 1}`, false), toStereo: [false, false], sends: sends(MATRICES) })),
    matrices: times(MATRICES, (i) => strip(`MT${i + 1}`, false)),
    stereos: ['ST A', 'ST B'].map((n) => ({ ...strip(n, false), mono: false, sends: sends(MATRICES) })),
    dcas: times(DCAS, (i) => ({ name: `DCA${i + 1}`, color: 'OFF', fader: 0, on: true })),
    muteGroups: times(MUTE_GROUPS, () => false),
    buses: { stereo: times(pairs, () => false), fixed: times(pairs, () => false), panLink: times(pairs, () => false) },
    patch: {
      inputs: times(CHANNELS, () => ''),
      inputsB: times(CHANNELS, () => ''),
      useB: times(CHANNELS, () => false),
      // OMNI OUT 1-8 and AES/EBU OUT 1/2 … 7/8 (layout.ts OUTPUT_JACKS)
      outputs: times(12, () => ''),
    },
    selected: 'ch 1',
  }
}

// Repair: every value is taken from the saved data only when it has the factory value's type; numbers are
// clamped to the field's range (by its path from the strip down); arrays keep the factory length.
const RANGES: Record<string, [number, number]> = {
  gain: [GAIN_MIN, GAIN_MAX],
  dgain: [-96, 24],
  'silk.texture': [0, 10],
  'hpf.freq': [20, 2000],
  'lpf.freq': [1000, 20000],
  'bands.freq': [20, 20000],
  'bands.gain': [-18, 18],
  'bands.q': [0.1, 16],
  'dyn.threshold': [-72, 0],
  'dyn.ratio': [1, 1000],
  'dyn.attack': [0, 120],
  'dyn.release': [5, 42300],
  'dyn.hold': [0.01, 2130],
  'dyn.range': [-138, 0],
  'dyn.gain': [-18, 24],
  'dyn.knee': [0, 5],
  'dyn.freq': [20, 20000],
  'dyn.q': [0.1, 16],
  'delay.ms': [0, 1000],
  'sends.level': [OFF_DB, FADER_MAX],
  fader: [OFF_DB, FADER_MAX],
  pan: [-63, 63],
}
/** Objects whose number fields have a range of their own ('hpf.freq', not 'freq'). */
const SCOPES = new Set(['silk', 'hpf', 'lpf', 'bands', 'dyn', 'delay', 'sends'])
/** Text fields with a fixed list; anything else falls back to the factory value. */
const LISTS: Record<string, readonly string[]> = { 'eq.type': EQ_TYPES, 'dyn.type': DYN_TYPES, 'silk.color': ['BLUE', 'RED'] }
const SLOPES: Record<string, readonly number[]> = { 'hpf.slope': HPF_SLOPES, 'lpf.slope': LPF_SLOPES }

function repair<T>(factory: T, raw: unknown, key = ''): T {
  if (Array.isArray(factory)) {
    const list = Array.isArray(raw) ? raw : []
    return factory.map((f, i) => repair(f, list[i], key)) as T
  }
  if (factory !== null && typeof factory === 'object') {
    const obj = raw !== null && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {}
    const scoped = SCOPES.has(key) || key === 'eq'
    return Object.fromEntries(Object.entries(factory).map(([k, f]) => {
      const path = scoped && k !== 'bands' ? `${key}.${k}` : k
      return [k, repair(f, obj[k], path)]
    })) as T
  }
  if (typeof factory === 'number') {
    if (typeof raw !== 'number' || !Number.isFinite(raw)) return factory
    if (SLOPES[key]) return (SLOPES[key].includes(raw) ? raw : factory) as T
    const r = RANGES[key]
    return (r ? Math.min(r[1], Math.max(r[0], raw)) : raw) as T
  }
  if (typeof raw !== typeof factory) return factory
  if (LISTS[key] && !LISTS[key].includes(raw as string)) return factory
  return raw as T
}

export function parsePm7State(raw: unknown): Pm7State {
  const factory = createPm7State()
  if (raw === null || typeof raw !== 'object' || (raw as { version?: unknown }).version !== VERSION) return factory
  return { ...repair(factory, raw), version: VERSION }
}
