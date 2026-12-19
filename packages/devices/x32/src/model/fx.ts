// The X32's effects rack (UM p37-40 "Effects", X32 effects list): eight slots. FX 1-4 take a mix bus
// (factory: MixBus 13-16) and return on FX RTN 1L-4R; FX 5-8 are inserted into a channel or bus. Each
// type keeps the six parameters the six encoders edit (names as on the X32's effect pages). The sound
// is the CL5's effect code (audio/fxParams.ts); the real Behringer algorithms are not modelled.

export type FxType = 'HALL' | 'PLAT' | 'ROOM' | 'AMBI' | 'DLY' | '3TAP' | 'CRS' | 'FLNG' | 'PHAS' | 'PIT' | 'PAN'

export interface FxParam {
  name: string
  unit: '' | 'ms' | 's' | 'Hz' | '%' | 'st' | 'ct'
  min: number
  max: number
  def: number
  /** Turned on a logarithmic scale (times, frequencies). */
  log?: boolean
  step?: number
}

export interface FxDef {
  /** As on the EFFECTS page. */
  name: string
  params: FxParam[]
}

const P = (name: string, unit: FxParam['unit'], min: number, max: number, def: number, log = false, step?: number): FxParam => ({ name, unit, min, max, def, log, step })

const reverb = (name: string, decay: number, size: number, pre: number): FxDef => ({
  name,
  params: [P('Pre Delay', 'ms', 0, 200, pre, false, 1), P('Decay', 's', 0.2, 5, decay, true), P('Size', '', 2, 100, size, false, 1), P('Damping', 'Hz', 1000, 20000, 5000, true), P('Lo Cut', 'Hz', 10, 500, 50, true), P('Hi Cut', 'Hz', 200, 20000, 10000, true)],
})

export const FX_DEFS: Record<FxType, FxDef> = {
  HALL: reverb('Hall Reverb', 1.6, 60, 20),
  PLAT: reverb('Plate Reverb', 1.2, 40, 0),
  ROOM: reverb('Room Reverb', 0.8, 25, 10),
  AMBI: reverb('Ambience', 0.4, 10, 0),
  DLY: { name: 'Stereo Delay', params: [P('Time L', 'ms', 1, 1500, 333, true, 1), P('Time R', 'ms', 1, 1500, 500, true, 1), P('Feed L', '%', 0, 90, 30, false, 1), P('Feed R', '%', 0, 90, 30, false, 1), P('Lo Cut', 'Hz', 10, 500, 100, true), P('Hi Cut', 'Hz', 200, 20000, 8000, true)] },
  '3TAP': { name: '3-Tap Delay', params: [P('Time A', 'ms', 1, 1500, 300, true, 1), P('Time B', 'ms', 1, 1500, 450, true, 1), P('Time C', 'ms', 1, 1500, 600, true, 1), P('Feed', '%', 0, 90, 20, false, 1), P('Lo Cut', 'Hz', 10, 500, 100, true), P('Hi Cut', 'Hz', 200, 20000, 8000, true)] },
  CRS: { name: 'Stereo Chorus', params: [P('Speed', 'Hz', 0.05, 4, 0.5, true), P('Depth', '%', 0, 100, 40, false, 1), P('Delay', 'ms', 0.5, 50, 10, true), P('AM Depth', '%', 0, 100, 0, false, 1), P('Lo Cut', 'Hz', 10, 500, 50, true), P('Hi Cut', 'Hz', 200, 20000, 15000, true)] },
  FLNG: { name: 'Stereo Flanger', params: [P('Speed', 'Hz', 0.05, 4, 0.5, true), P('Depth', '%', 0, 100, 50, false, 1), P('Delay', 'ms', 0.5, 20, 2, true), P('Feed', '%', -90, 90, 40, false, 1), P('Lo Cut', 'Hz', 10, 500, 50, true), P('Hi Cut', 'Hz', 200, 20000, 15000, true)] },
  PHAS: { name: 'Stereo Phaser', params: [P('Speed', 'Hz', 0.05, 4, 0.5, true), P('Depth', '%', 0, 100, 50, false, 1), P('Stages', '', 2, 12, 6, false, 2), P('Feed', '%', -90, 90, 30, false, 1), P('Offset', '', 0, 100, 20, false, 1), P('Phase', '', 0, 180, 90, false, 1)] },
  PIT: { name: 'Stereo Pitch', params: [P('Semi', 'st', -12, 12, 0, false, 1), P('Cent', 'ct', -50, 50, 10, false, 1), P('Delay', 'ms', 1, 100, 10, true, 1), P('Feed', '%', 0, 90, 0, false, 1), P('Lo Cut', 'Hz', 10, 500, 50, true), P('Hi Cut', 'Hz', 200, 20000, 15000, true)] },
  PAN: { name: 'Tremolo / Panner', params: [P('Speed', 'Hz', 0.05, 10, 4, true), P('Depth', '%', 0, 100, 60, false, 1), P('Mode', '', 0, 1, 0, false, 1)] },
}

export const FX_TYPES = Object.keys(FX_DEFS) as FxType[]
export const FX_SLOTS = 8
/** FX 1-4 return on the FX RTN strips; FX 5-8 are inserts. */
export const FX_SEND_SLOTS = 4

export interface FxSlot {
  type: FxType
  /** Six parameter values (unused ones keep their place). */
  params: number[]
  /** FX 1-4: the mix bus that feeds it, 0-15. */
  source: number
  /** Right input (UM 7.7.1); TODO: the effects take the left source only, the right one is not heard yet. */
  sourceR: number
}

export const defaultParams = (t: FxType): number[] => Array.from({ length: 6 }, (_, i) => FX_DEFS[t].params[i]?.def ?? 0)

const FACTORY: FxType[] = ['HALL', 'PLAT', 'DLY', 'CRS', 'FLNG', 'PHAS', 'PIT', 'PAN']

export function createFx(): FxSlot[] {
  return FACTORY.map((type, i) => ({ type, params: defaultParams(type), source: 12 + (i % 4), sourceR: 12 + (i % 4) }))
}

/** A parameter's value shown on the display: "333 ms", "1.6 s", "5.0k"… */
export function formatParam(p: FxParam, v: number): string {
  if (p.name === 'Mode') return v >= 0.5 ? 'Panner' : 'Tremolo'
  if (p.unit === 'Hz') return v >= 1000 ? `${(v / 1000).toFixed(v >= 10000 ? 1 : 2)}k` : v < 10 ? `${v.toFixed(2)} Hz` : `${Math.round(v)} Hz`
  if (p.unit === 's') return `${v.toFixed(2)} s`
  if (p.unit === 'ms') return v < 10 ? `${v.toFixed(1)} ms` : `${Math.round(v)} ms`
  if (p.unit === 'st') return `${v > 0 ? '+' : ''}${Math.round(v)} st`
  if (p.unit === 'ct') return `${v > 0 ? '+' : ''}${Math.round(v)} ct`
  if (p.unit === '%') return `${Math.round(v)} %`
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
