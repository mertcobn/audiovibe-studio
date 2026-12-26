// The X32's effects rack (UM p37-40 "Effects", X32 effects list): eight slots. FX 1-4 take a mix bus
// (factory: MixBus 13-16) and return on FX RTN 1L-4R; FX 5-8 are inserted into a channel or bus. Each
// type keeps the parameters the six encoders edit, six a page (LAYER ▲▼; names as on the X32's effect
// pages, UM 4 "FX Descriptions"). The sound is the CL5's effect code (audio/fxParams.ts) or insertFx.ts;
// the real Behringer algorithms are not modelled.

export type FxType =
  | 'HALL' | 'PLAT' | 'ROOM' | 'AMBI' | 'GATE' | 'RVRS' | 'DLY' | '3TAP' | 'CRS' | 'FLNG' | 'PHAS' | 'DIMC' | 'FILT' | 'ROTA' | 'PIT' | 'PAN'
  | 'D/RV' | 'CR/R' | 'FL/R' | 'GEQ2' | 'P1A2' | 'DES2' | 'WAVD' | 'LIM' | 'LEC2' | 'ULC2' | 'DRV2' | 'AMP2'

export interface FxParam {
  name: string
  unit: '' | 'ms' | 's' | 'Hz' | '%' | 'st' | 'ct' | 'dB'
  min: number
  max: number
  def: number
  /** Turned on a logarithmic scale (times, frequencies). */
  log?: boolean
  step?: number
  /** A list: the value is an index into it. */
  opts?: string[]
}

export interface FxDef {
  /** As on the EFFECTS page. */
  name: string
  params: FxParam[]
}

const P = (name: string, unit: FxParam['unit'], min: number, max: number, def: number, log = false, step?: number): FxParam => ({ name, unit, min, max, def, log, step })

const list = (name: string, opts: string[], def = 0): FxParam => ({ name, unit: '', min: 0, max: opts.length - 1, def, step: 1, opts })
const MIX = (def: number) => P('Mix', '%', 0, 100, def, false, 1)
/** The GEQ's band centres, Hz. */
export const GEQ_BANDS = [20, 25, 31.5, 40, 50, 63, 80, 100, 125, 160, 200, 250, 315, 400, 500, 630, 800, 1000, 1250, 1600, 2000, 2500, 3150, 4000, 5000, 6300, 8000, 10000, 12500, 16000, 20000]
const bandName = (f: number) => (f >= 1000 ? `${f / 1000}k` : `${f}`)

const reverb = (name: string, decay: number, size: number, pre: number): FxDef => ({
  name,
  params: [P('Pre Delay', 'ms', 0, 200, pre, false, 1), P('Decay', 's', 0.2, 5, decay, true), P('Size', '', 2, 100, size, false, 1), P('Damping', 'Hz', 1000, 20000, 5000, true), P('Lo Cut', 'Hz', 10, 500, 50, true), P('Hi Cut', 'Hz', 200, 20000, 10000, true)],
})

export const FX_DEFS: Record<FxType, FxDef> = {
  HALL: reverb('Hall Reverb', 1.6, 60, 20),
  PLAT: reverb('Plate Reverb', 1.2, 40, 0),
  ROOM: reverb('Room Reverb', 0.8, 25, 10),
  AMBI: reverb('Ambience', 0.4, 10, 0),
  DLY: { name: 'Stereo Delay', params: [P('Time L', 'ms', 1, 1500, 333, true, 1), P('Time R', 'ms', 1, 1500, 500, true, 1), P('Feed L', '%', 0, 90, 30, false, 1), P('Feed R', '%', 0, 90, 30, false, 1), P('Lo Cut', 'Hz', 10, 500, 100, true), P('Hi Cut', 'Hz', 200, 20000, 8000, true), MIX(100)] },
  '3TAP': { name: '3-Tap Delay', params: [P('Time A', 'ms', 1, 1500, 300, true, 1), P('Time B', 'ms', 1, 1500, 450, true, 1), P('Time C', 'ms', 1, 1500, 600, true, 1), P('Feed', '%', 0, 90, 20, false, 1), P('Lo Cut', 'Hz', 10, 500, 100, true), P('Hi Cut', 'Hz', 200, 20000, 8000, true), MIX(100)] },
  CRS: { name: 'Stereo Chorus', params: [P('Speed', 'Hz', 0.05, 4, 0.5, true), P('Depth', '%', 0, 100, 40, false, 1), P('Delay', 'ms', 0.5, 50, 10, true), P('AM Depth', '%', 0, 100, 0, false, 1), P('Lo Cut', 'Hz', 10, 500, 50, true), P('Hi Cut', 'Hz', 200, 20000, 15000, true), MIX(100)] },
  FLNG: { name: 'Stereo Flanger', params: [P('Speed', 'Hz', 0.05, 4, 0.5, true), P('Depth', '%', 0, 100, 50, false, 1), P('Delay', 'ms', 0.5, 20, 2, true), P('Feed', '%', -90, 90, 40, false, 1), P('Lo Cut', 'Hz', 10, 500, 50, true), P('Hi Cut', 'Hz', 200, 20000, 15000, true), MIX(50)] },
  PHAS: { name: 'Stereo Phaser', params: [P('Speed', 'Hz', 0.05, 4, 0.5, true), P('Depth', '%', 0, 100, 50, false, 1), P('Stages', '', 2, 12, 6, false, 2), P('Feed', '%', -90, 90, 30, false, 1), P('Offset', '', 0, 100, 20, false, 1), P('Phase', '', 0, 180, 90, false, 1), MIX(50)] },
  PIT: { name: 'Stereo Pitch', params: [P('Semi', 'st', -12, 12, 0, false, 1), P('Cent', 'ct', -50, 50, 10, false, 1), P('Delay', 'ms', 1, 100, 10, true, 1), P('Feed', '%', 0, 90, 0, false, 1), P('Lo Cut', 'Hz', 10, 500, 50, true), P('Hi Cut', 'Hz', 200, 20000, 15000, true), MIX(100)] },
  PAN: { name: 'Tremolo / Panner', params: [P('Speed', 'Hz', 0.05, 10, 4, true), P('Depth', '%', 0, 100, 60, false, 1), list('Mode', ['Tremolo', 'Panner'])] },
  GATE: { name: 'Gated Reverb', params: [P('Pre Delay', 'ms', 0, 200, 10, false, 1), P('Decay', '', 1, 20, 8, false, 0.5), P('Density', '', 1, 19, 19, false, 1), P('Diff', '', 0, 10, 8, false, 1), P('Lo Cut', 'Hz', 10, 500, 50, true), P('Hi Cut', 'Hz', 200, 20000, 10000, true)] },
  RVRS: { name: 'Reverse Reverb', params: [P('Pre Delay', 'ms', 0, 200, 0, false, 1), P('Decay', '', 1, 20, 10, false, 0.5), P('Rise', '', 0, 10, 5, false, 1), P('Diff', '', 0, 10, 8, false, 1), P('Lo Cut', 'Hz', 10, 500, 50, true), P('Hi Cut', 'Hz', 200, 20000, 10000, true)] },
  DIMC: { name: 'Dimensional Chorus', params: [P('Speed', 'Hz', 0.05, 4, 0.5, true), P('Depth', '%', 0, 100, 50, false, 1), P('Delay', 'ms', 1, 50, 12, true), MIX(50)] },
  FILT: { name: 'Mood Filter', params: [P('Speed', 'Hz', 0.05, 20, 1, true), P('Depth', '%', 0, 100, 50, false, 1), P('Reso', '', 0, 20, 8, false, 1), P('Base', '', 0, 100, 50, false, 1), list('Mode', ['LP', 'HP', 'BP']), MIX(100)] },
  ROTA: { name: 'Rotary Speaker', params: [P('Lo Speed', 'Hz', 0.1, 4, 0.7, true), P('Hi Speed', 'Hz', 2, 10, 6, true), P('Accel', '', 0, 10, 5, false, 1), P('Drive', '', 0, 100, 0, false, 1), list('Speed', ['Slow', 'Fast', 'Stop']), MIX(100)] },
  'D/RV': { name: 'Delay / Reverb', params: [P('Time', 'ms', 1, 1000, 333, true, 1), P('Feed', '%', 0, 90, 30, false, 1), P('Balance', '%', 0, 100, 50, false, 1), P('Decay', 's', 0.3, 5, 1.6, true), P('Pre Delay', 'ms', 0, 200, 20, false, 1), P('Hi Cut', 'Hz', 200, 20000, 10000, true)] },
  'CR/R': { name: 'Chorus / Chamber', params: [P('Speed', 'Hz', 0.05, 4, 0.5, true), P('Depth', '%', 0, 100, 50, false, 1), P('Balance', '%', 0, 100, 50, false, 1), P('Decay', 's', 0.3, 5, 1.2, true), P('Pre Delay', 'ms', 0, 200, 20, false, 1), P('Hi Cut', 'Hz', 200, 20000, 10000, true)] },
  'FL/R': { name: 'Flanger / Chamber', params: [P('Speed', 'Hz', 0.05, 4, 0.5, true), P('Depth', '%', 0, 100, 50, false, 1), P('Balance', '%', 0, 100, 50, false, 1), P('Decay', 's', 0.3, 5, 1.2, true), P('Pre Delay', 'ms', 0, 200, 20, false, 1), P('Hi Cut', 'Hz', 200, 20000, 10000, true)] },
  GEQ2: { name: 'Stereo Graphic EQ', params: [...GEQ_BANDS.map((f) => P(bandName(f), 'dB', -15, 15, 0, false, 0.5)), P('Master', 'dB', -15, 15, 0, false, 0.5)] },
  P1A2: { name: 'Stereo Xtec EQ1', params: [list('Lo Freq', ['20', '30', '60', '100'], 2), P('Lo Boost', '', 0, 10, 0, false, 0.5), P('Lo Att', '', 0, 10, 0, false, 0.5), list('Hi Freq', ['3k', '4k', '5k', '8k', '10k', '12k', '16k'], 4), P('Hi Boost', '', 0, 10, 0, false, 0.5), P('Hi Width', '', 0, 10, 5, false, 0.5), list('Att Freq', ['5k', '10k', '20k'], 1), P('Hi Att', '', 0, 10, 0, false, 0.5), P('Gain', 'dB', -12, 12, 0, false, 0.5)] },
  DES2: { name: 'Stereo DeEsser', params: [P('Lo Band', '', 0, 50, 0, false, 1), P('Hi Band', '', 0, 50, 15, false, 1), list('Voice', ['Female', 'Male'])] },
  WAVD: { name: 'Wave Designer', params: [P('Attack', '', -100, 100, 0, false, 2), P('Sustain', '', -100, 100, 0, false, 2), P('Gain', 'dB', -24, 24, 0, false, 0.5)] },
  LIM: { name: 'Precision Limiter', params: [P('Input Gain', 'dB', 0, 18, 0, false, 0.5), P('Out Gain', 'dB', -18, 18, 0, false, 0.5), P('Squeeze', '', 0, 100, 0, false, 1), P('Knee', 'dB', 0, 10, 0, false, 1), P('Attack', 'ms', 0.05, 1, 0.1, true), P('Release', 'ms', 0.05, 1040, 200, true)] },
  LEC2: { name: 'Stereo Leisure Comp', params: [P('Gain', 'dB', 0, 40, 0, false, 0.5), P('Peak', '', 0, 40, 10, false, 1), list('Mode', ['Comp', 'Limit']), P('Out Gain', 'dB', -18, 6, 0, false, 0.5)] },
  ULC2: { name: 'Stereo Ultimo Comp', params: [P('Input', 'dB', -48, 0, -36, false, 0.5), P('Output', 'dB', -48, 0, -12, false, 0.5), P('Attack', '', 1, 7, 4, false, 0.5), P('Release', '', 1, 7, 4, false, 0.5), list('Ratio', ['4', '8', '12', '20', 'ALL'])] },
  DRV2: { name: 'Stereo Tube Stage', params: [P('Drive', '', 0, 100, 20, false, 1), P('Out', '', 0, 100, 50, false, 1), P('Tone', '', -10, 10, 0, false, 1), list('Type', ['Tube', 'Overdrive', 'Crunch'])] },
  AMP2: { name: 'Stereo Guitar Amp', params: [P('Preamp', '', 0, 100, 30, false, 1), P('Bass', '', 0, 100, 50, false, 1), P('Mid', '', 0, 100, 50, false, 1), P('Treble', '', 0, 100, 50, false, 1), P('Level', '', 0, 100, 50, false, 1), list('Cabinet', ['ON', 'OFF'])] },
}

/** What the insert-only slots FX 5-8 take (UM 7.7: no reverbs or delays; X32 /fx/5-8/type). */
const INSERT_TYPES: FxType[] = ['GEQ2', 'DES2', 'P1A2', 'WAVD', 'LIM', 'LEC2', 'ULC2', 'AMP2', 'DRV2', 'PHAS', 'FILT', 'PAN']
/** The types slot `k` (0-7) can load. */
export const fxTypesOf = (k: number): FxType[] => (k < FX_SEND_SLOTS ? FX_TYPES : INSERT_TYPES)

export const FX_TYPES = Object.keys(FX_DEFS) as FxType[]
export const FX_SLOTS = 8
/** FX 1-4 return on the FX RTN strips; FX 5-8 are inserts. */
export const FX_SEND_SLOTS = 4
/** FxSlot.source of an FX 1-4 used as an insert. */
export const FX_INSERT = -1

export interface FxSlot {
  type: FxType
  /** Parameter values, at least six (unused ones keep their place). */
  params: number[]
  /** FX 1-4: the mix bus that feeds its left side, 0-15, or FX_INSERT: it is an insert (UM 7.7.1). */
  source: number
  /** The bus that feeds the right side. */
  sourceR: number
}

export const defaultParams = (t: FxType): number[] => Array.from({ length: Math.max(6, FX_DEFS[t].params.length) }, (_, i) => FX_DEFS[t].params[i]?.def ?? 0)

// FX 5-8 start as flat graphic EQs, the first type of their list (TODO(verify) the factory scene)
const FACTORY: FxType[] = ['HALL', 'PLAT', 'DLY', 'CRS', 'GEQ2', 'GEQ2', 'GEQ2', 'GEQ2']

export function createFx(): FxSlot[] {
  return FACTORY.map((type, i) => ({ type, params: defaultParams(type), source: 12 + (i % 4), sourceR: 12 + (i % 4) }))
}

/** A parameter's value shown on the display: "333 ms", "1.6 s", "5.0k"… */
export function formatParam(p: FxParam, v: number): string {
  if (p.opts) return p.opts[Math.round(v)] ?? ''
  if (p.unit === 'dB') return `${v > 0 ? '+' : ''}${v.toFixed(1)}`
  if (p.unit === 'Hz') return v >= 1000 ? `${(v / 1000).toFixed(v >= 10000 ? 1 : 2)}k` : v < 10 ? `${v.toFixed(2)} Hz` : `${Math.round(v)} Hz`
  if (p.unit === 's') return `${v.toFixed(2)} s`
  if (p.unit === 'ms') return v < 10 ? `${v.toFixed(1)} ms` : `${Math.round(v)} ms`
  if (p.unit === 'st') return `${v > 0 ? '+' : ''}${Math.round(v)} st`
  if (p.unit === 'ct') return `${v > 0 ? '+' : ''}${Math.round(v)} ct`
  if (p.unit === '%') return `${Math.round(v)} %`
  if (p.step === 0.5) return v.toFixed(1)
  return String(Math.round(v))
}

/** One encoder detent on a parameter (log ones by ratio). */
export function stepParam(p: FxParam, v: number, detents: number): number {
  let x: number
  if (p.log) x = v * Math.pow(p.max / p.min, detents / 100)
  else x = v + detents * (p.step ?? (p.max - p.min) / 100)
  x = Math.min(p.max, Math.max(p.min, x))
  return p.step ? Math.round(x / p.step) * p.step : x
}
