// The X32's effects rack (UM p37-40 "Effects", X32 effects list): eight slots. FX 1-4 take a mix bus
// (factory: MixBus 13-16) and return on FX RTN 1L-4R; FX 5-8 are inserted into a channel or bus. Each
// type keeps the parameters the six encoders edit, six a page (LAYER ▲▼; names as on the X32's effect
// pages, UM 4 "FX Descriptions"). The sound is the CL5's effect code (audio/fxParams.ts) or insertFx.ts;
// the real Behringer algorithms are not modelled.

export type FxType =
  | 'HALL' | 'PLAT' | 'ROOM' | 'AMBI' | 'RPLT' | 'GATE' | 'RVRS' | 'DLY' | '3TAP' | 'CRS' | 'FLNG' | 'PHAS' | 'DIMC' | 'FILT' | 'ROTA' | 'PIT' | 'PAN'
  | 'D/RV' | 'CR/R' | 'FL/R' | 'GEQ2' | 'P1A2' | 'DES2' | 'WAVD' | 'LIM' | 'LEC2' | 'ULC2' | 'DRV2' | 'AMP2'
  | 'CHAM' | 'VREV' | 'VRM' | '4TAP' | 'D/CR' | 'D/FL' | 'MODD' | 'TEQ' | 'PQ5' | 'FAC' | 'FACM' | 'CMB' | 'ENH' | 'EXC' | 'IMG' | 'EDI' | 'SON' | 'SUB'
  // one set of knobs per side: A left, B right
  | 'GEQD' | 'TEQD' | 'DESD' | 'P1AD' | 'PQ5D' | 'FACD' | 'CMBD' | 'LECD' | 'ULCD' | 'ENHD' | 'EXCD' | 'AMPD' | 'DRVD' | 'PITD'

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

/** The X32's parameters of each type, in its order (/fx/n/par; UM 4 "FX Descriptions", ranges from the X32 OSC protocol). */
const PRE = (def: number, max = 200) => P('Pre Delay', 'ms', 0, max, def, false, 1)
const DAMP = (def: number) => P('Damping', 'Hz', 1000, 20000, def, true)
const LEVEL = (def = 0) => P('Level', 'dB', -12, 12, def, false, 0.5)
const LO_CUT = (def: number) => P('Lo Cut', 'Hz', 10, 500, def, true)
const HI_CUT = (def: number, min = 200) => P('Hi Cut', 'Hz', min, 20000, def, true)
const reverb = (name: string, decay: [number, number, number], size: number, pre: number, tail: FxParam[]): FxDef => ({
  name,
  params: [PRE(pre), P('Decay', 's', decay[0], decay[1], decay[2], true), P('Size', '', 2, 100, size, false, 1), DAMP(5000), P('Diffuse', '', 1, 30, 25, false, 1), LEVEL(), LO_CUT(10), HI_CUT(20000), ...tail],
})
/** Room, Rich Plate and Chamber: 16 parameters. */
const bigReverb = (name: string, size: [number, number, number], tail: FxParam[]): FxDef => ({
  name,
  params: [PRE(10), P('Decay', 's', 0.3, 29, 0.8, true), P('Size', '', size[0], size[1], size[2], false, 1), DAMP(6000), P('Diffuse', '%', 0, 100, 60, false, 1), LEVEL(), LO_CUT(10), HI_CUT(20000), P('Bass Mult', '', 0.25, 4, 1, true, 0.05), P('Spread', '', 0, 50, 25, false, 1), ...tail],
})
const ON_OFF = ['OFF', 'ON']
const L8 = (name: string, def: number) => P(name, 'dB', -12, 12, def, false, 0.5)
/** Delay times against the base: the Rhythm Delay's FACTORs, and the PATTERNs of the right side (X: crossed feedback). */
export const FACTORS = [1 / 4, 3 / 8, 1 / 2, 2 / 3, 1, 4 / 3, 3 / 2, 2, 3]
const FACTOR_NAMES = ['1/4', '3/8', '1/2', '2/3', '1', '4/3', '3/2', '2', '3']
export const PATTERNS = [1 / 4, 1 / 3, 3 / 8, 1 / 2, 2 / 3, 3 / 4, 1]
const PATTERN_NAMES = ['1/4', '1/3', '3/8', '1/2', '2/3', '3/4', '1'].flatMap((n, _, all) => (n === '1/4' ? [...all, ...all.map((x) => `${x} X`)] : []))
const patternDelay = [P('Time', 'ms', 1, 3000, 333, true, 1), list('Pattern', PATTERN_NAMES, 3), P('Feed HC', 'Hz', 1000, 20000, 8000, true), P('Feed', '%', 0, 100, 30, false, 1), P('X-Feed', '%', 0, 100, 30, false, 1), P('Balance', '', -100, 100, 0, false, 2)]
const SPEED = (def: number, max = 4) => P('Speed', 'Hz', 0.05, max, def, true)
const PHASE = (def = 0) => P('Phase', '', 0, 180, def, false, 1)
const WAVE = (def = 0) => P('Wave', '', 0, 100, def, false, 1)
const MS = (name: string, min: number, max: number, def: number) => P(name, 'ms', min, max, def, true, min < 10 ? undefined : 1)
export const MULTI_RATIOS = [1.1, 1.2, 1.3, 1.5, 1.7, 2, 2.5, 3, 3.5, 4, 5, 7, 10, 100]

/** Two of a type: 'A …' for the left side, 'B …' for the right (the Fair Comp's M/S: 'M …', 'S …'). */
const twice = (name: string, one: FxDef, a = 'A', b = 'B'): FxDef => ({ name, params: [a, b].flatMap((side) => one.params.map((p) => ({ ...p, name: `${side} ${p.name}` }))) })

const MORE_DEFS = {
  CHAM: bigReverb('Chamber Reverb', [4, 76, 30], [P('Shape', '', 0, 250, 0, false, 5), P('Spin', '', 0, 100, 30, false, 1), P('Refl L', 'ms', 0, 500, 30, false, 5), P('Refl R', 'ms', 0, 500, 45, false, 5), P('Refl Gain L', '%', 0, 100, 0, false, 1), P('Refl Gain R', '%', 0, 100, 0, false, 1)]),
  VREV: { name: 'Vintage Reverb', params: [P('Pre Delay', 'ms', 0, 120, 0, false, 1), P('Decay', 's', 0.3, 4.5, 2, true), P('Modulate', '%', 0, 100, 40, false, 1), list('Vintage', ON_OFF), list('Position', ['Front', 'Rear']), L8('Level', 0), P('Lo Cut', 'Hz', 10, 500, 50, true), P('Hi Cut', 'Hz', 10000, 20000, 20000, true), P('Lo Mult', '', 0.5, 2, 1, true, 0.05), P('Hi Mult', '', 0.25, 1, 0.5, true, 0.05)] },
  VRM: { name: 'Vintage Room', params: [P('Rev Delay', 'ms', 0, 200, 20, false, 1), P('Decay', 's', 0.1, 20, 0.9, true), P('Size', '', 0, 100, 40, false, 1), P('Density', '', 1, 30, 25, false, 1), P('ER Level', '%', 0, 100, 40, false, 1), L8('Level', 0), P('Lo Mult', '', 0.1, 10, 1, true, 0.05), P('Hi Mult', '', 0.1, 10, 0.5, true, 0.05), P('Lo Cut', 'Hz', 10, 500, 50, true), P('Hi Cut', 'Hz', 200, 20000, 12000, true), P('ER Left', 'ms', 0, 200, 15, false, 1), P('ER Right', 'ms', 0, 200, 22, false, 1), list('Freeze', ON_OFF)] },
  '4TAP': { name: 'Rhythm Delay', params: [P('Time', 'ms', 1, 3000, 400, true, 1), P('Gain Base', '%', 0, 100, 100, false, 1), P('Feed', '%', 0, 90, 20, false, 1), P('Lo Cut', 'Hz', 10, 500, 100, true), P('Hi Cut', 'Hz', 200, 20000, 8000, true), P('Spread', '', 0, 6, 3, false, 1), list('Factor A', FACTOR_NAMES, 2), P('Gain A', '%', 0, 100, 60, false, 1), list('Factor B', FACTOR_NAMES, 6), P('Gain B', '%', 0, 100, 50, false, 1), list('Factor C', FACTOR_NAMES, 7), P('Gain C', '%', 0, 100, 40, false, 1), list('X-Feed', ON_OFF), list('Mono', ON_OFF), list('Dry', ON_OFF)] },
  'D/CR': { name: 'Delay / Chorus', params: [...patternDelay, SPEED(0.5), P('Depth', '%', 0, 100, 50, false, 1), MS('Delay', 0.5, 50, 10), PHASE(), WAVE(), MIX(100)] },
  'D/FL': { name: 'Delay / Flanger', params: [...patternDelay, SPEED(0.5), P('Depth', '%', 0, 100, 50, false, 1), MS('Delay', 0.5, 20, 2), PHASE(), P('FL Feed', '%', -90, 90, 40, false, 1), MIX(100)] },
  MODD: { name: 'Modulation Delay', params: [P('Time', 'ms', 1, 3000, 400, true, 1), list('Delay', ['1', '1/2', '2/3', '3/2']), P('Feed', '%', 0, 90, 30, false, 1), P('Lo Cut', 'Hz', 10, 500, 80, true), P('Hi Cut', 'Hz', 200, 20000, 8000, true), P('Depth', '%', 0, 100, 30, false, 1), P('Rate', 'Hz', 0.05, 10, 0.6, true), list('Setup', ['Parallel', 'Serial']), list('Type', ['Ambience', 'Club', 'Hall'], 1), P('Decay', '', 1, 10, 4, false, 0.5), P('Damping', 'Hz', 1000, 20000, 6000, true), P('Balance', '', -100, 100, 0, false, 2), MIX(100)] },
  PQ5: { name: 'Stereo Xtec EQ5', params: [list('Lo Freq', ['200', '300', '500', '700', '1k']), P('Lo Boost', '', 0, 10, 0, false, 0.5), list('Mid Freq', ['200', '300', '500', '700', '1k', '1.5k', '2k', '3k', '4k', '5k', '7k'], 4), P('Mid Cut', '', 0, 10, 0, false, 0.5), list('Hi Freq', ['1.5k', '2k', '3k', '4k', '5k'], 2), P('Hi Boost', '', 0, 10, 0, false, 0.5), L8('Gain', 0)] },
  FAC: { name: 'Stereo Fair Comp', params: [P('Input Gain', 'dB', -20, 0, 0, false, 0.5), P('Threshold', '', 0, 10, 3, false, 0.5), P('Time', '', 1, 6, 2, false, 1), P('Bias', '%', 0, 100, 40, false, 1), P('Gain', 'dB', -18, 6, 0, false, 0.5), P('Balance', '', -100, 100, 0, false, 2)] },
  CMB: { name: 'Combinator', params: [
    P('Attack', 'ms', 0, 19, 5, false, 1), P('Release', 'ms', 20, 3000, 200, true, 1), list('Auto Rel', ON_OFF), P('X-Over', '', -50, 50, 0, false, 1), list('Slope', ['12 dB', '48 dB']), list('Ratio', ['1.1', '1.2', '1.3', '1.5', '1.7', '2', '2.5', '3', '3.5', '4', '5', '7', '10', 'LIM'], 5),
    P('Threshold', 'dB', -40, 0, -15, false, 0.5), P('Gain', 'dB', -10, 10, 0, false, 0.5), list('SBC', ON_OFF), P('SBC Speed', '', 0, 10, 5, false, 1), list('Band Solo', ['OFF', '1', '2', '3', '4', '5']), MIX(100),
    ...[1, 2, 3, 4, 5].map((b) => P(`Thresh ${b}`, 'dB', -10, 10, 0, false, 0.5)), ...[1, 2, 3, 4, 5].map((b) => P(`Gain ${b}`, 'dB', -10, 10, 0, false, 0.5)),
  ] },
  ENH: { name: 'Stereo Enhancer', params: [P('Bass Gain', '%', 0, 100, 0, false, 1), P('Bass Freq', '', 1, 50, 25, false, 1), P('Mid Gain', '%', 0, 100, 0, false, 1), P('Mid Q', '', 1, 50, 10, false, 1), P('Hi Gain', '%', 0, 100, 0, false, 1), P('Hi Freq', '', 1, 50, 25, false, 1), P('Spread', '%', 0, 100, 0, false, 1), L8('Out Gain', 0), list('Solo', ON_OFF)] },
  EXC: { name: 'Stereo Exciter', params: [P('Tune', 'Hz', 1000, 10000, 3000, true), P('Peak', '%', 0, 100, 0, false, 1), P('Zero Fill', '%', 0, 100, 0, false, 1), P('Timbre', '', -50, 50, 0, false, 1), P('Harmonics', '%', 0, 100, 30, false, 1), MIX(20), list('Solo', ON_OFF)] },
  IMG: { name: 'Stereo Imager', params: [P('Balance', '', -100, 100, 0, false, 2), P('Mono Pan', '', -100, 100, 0, false, 2), P('Stereo Pan', '', -100, 100, 0, false, 2), P('Shv Gain', 'dB', 0, 12, 0, false, 0.5), P('Shv Freq', 'Hz', 100, 1000, 300, true), P('Shv Q', '', 1, 10, 1, true, 0.5), L8('Out Gain', 0)] },
  EDI: { name: 'Edison EX1', params: [list('In', ['Stereo', 'M/S']), list('Out', ['Stereo', 'M/S']), P('ST Spread', '', -50, 50, 0, false, 1), P('LMF Spread', '', -50, 50, 0, false, 1), P('Balance', '', -50, 50, 0, false, 1), P('Center Dist', '', -50, 50, 0, false, 1), L8('Out Gain', 0)] },
} satisfies Record<string, FxDef>
const SON: FxDef = { name: '', params: [P('Lo Contour', '', 0, 10, 0, false, 0.5), P('Process', '', 0, 10, 0, false, 0.5), L8('Out Gain', 0)] }
const SUB: FxDef = { name: '', params: [list('Range', ['LO', 'MID', 'HI'], 1), P('Dry', '%', 0, 100, 100, false, 1), P('Oct -1', '%', 0, 100, 0, false, 1), P('Oct -2', '%', 0, 100, 0, false, 1)] }
const PIT: FxDef = { name: '', params: [P('Semi', 'st', -12, 12, 0, false, 1), P('Cent', 'ct', -50, 50, 10, false, 1), P('Delay', 'ms', 1, 500, 10, true, 1), L8('Gain', 0), P('Pan', '', -100, 100, 0, false, 2), MIX(100)] }

const BASE_DEFS = {
  HALL: reverb('Hall Reverb', [0.2, 5, 1.6], 60, 20, [P('Bass Mult', '', 0.5, 2, 1, true, 0.05), P('Spread', '', 0, 50, 25, false, 1), P('Shape', '', 0, 250, 0, false, 5), P('Mod Speed', '', 0, 100, 50, false, 1)]),
  PLAT: reverb('Plate Reverb', [0.5, 10, 1.2], 40, 0, [P('Bass Mult', '', 0.5, 2, 1, true, 0.05), P('X-Over', 'Hz', 10, 500, 150, true), P('Mod Depth', '', 0, 50, 20, false, 1), P('Mod Speed', '', 0, 100, 50, false, 1)]),
  ROOM: bigReverb('Room Reverb', [4, 76, 25], [P('Shape', '', 0, 250, 0, false, 5), P('Spin', '', 0, 100, 30, false, 1), P('Echo L', 'ms', 0, 1200, 0, false, 5), P('Echo R', 'ms', 0, 1200, 0, false, 5), P('Echo Feed L', '%', -100, 100, 0, false, 1), P('Echo Feed R', '%', -100, 100, 0, false, 1)]),
  AMBI: reverb('Ambience', [0.2, 7.3, 0.4], 10, 0, [P('Modulate', '%', 0, 100, 30, false, 1), P('Tail Gain', '%', 0, 100, 50, false, 1)]),
  RPLT: bigReverb('Rich Plate Reverb', [4, 39, 20], [P('Attack', '', 0, 100, 25, false, 1), P('Spin', '', 0, 100, 30, false, 1), P('Echo L', 'ms', 0, 1200, 0, false, 5), P('Echo R', 'ms', 0, 1200, 0, false, 5), P('Echo Feed L', '%', -100, 100, 0, false, 1), P('Echo Feed R', '%', -100, 100, 0, false, 1)]),
  DLY: { name: 'Stereo Delay', params: [MIX(100), P('Time', 'ms', 1, 3000, 333, true, 1), list('Mode', ['ST', 'X', 'M']), list('Factor L', FACTOR_NAMES, 4), list('Factor R', FACTOR_NAMES, 1), P('Offset L/R', 'ms', -100, 100, 0, false, 1), LO_CUT(100), HI_CUT(8000), P('Feed Lo Cut', 'Hz', 10, 500, 100, true), P('Feed L', '%', 0, 100, 30, false, 1), P('Feed R', '%', 0, 100, 30, false, 1), P('Feed Hi Cut', 'Hz', 200, 20000, 8000, true)] },
  '3TAP': { name: '3-Tap Delay', params: [P('Time', 'ms', 1, 3000, 300, true, 1), P('Gain Base', '%', 0, 100, 100, false, 1), P('Pan Base', '', -100, 100, 0, false, 2), P('Feed', '%', 0, 100, 20, false, 1), LO_CUT(100), HI_CUT(8000), list('Factor A', FACTOR_NAMES, 6), P('Gain A', '%', 0, 100, 60, false, 1), P('Pan A', '', -100, 100, -50, false, 2), list('Factor B', FACTOR_NAMES, 7), P('Gain B', '%', 0, 100, 40, false, 1), P('Pan B', '', -100, 100, 50, false, 2), list('X-Feed', ON_OFF), list('Mono', ON_OFF), list('Dry', ON_OFF)] },
  CRS: { name: 'Stereo Chorus', params: [SPEED(0.5, 5), P('Depth L', '%', 0, 100, 40, false, 1), P('Depth R', '%', 0, 100, 40, false, 1), MS('Delay L', 0.5, 50, 10), MS('Delay R', 0.5, 50, 12), MIX(100), LO_CUT(50), HI_CUT(15000), PHASE(90), WAVE(), P('Spread', '%', 0, 100, 50, false, 1)] },
  FLNG: { name: 'Stereo Flanger', params: [SPEED(0.5, 5), P('Depth L', '%', 0, 100, 50, false, 1), P('Depth R', '%', 0, 100, 50, false, 1), MS('Delay L', 0.5, 20, 2), MS('Delay R', 0.5, 20, 2.5), MIX(50), LO_CUT(50), HI_CUT(15000), PHASE(90), P('Feed Lo Cut', 'Hz', 10, 500, 10, true), P('Feed Hi Cut', 'Hz', 200, 20000, 20000, true), P('Feed', '%', -90, 90, 40, false, 1)] },
  PHAS: { name: 'Stereo Phaser', params: [SPEED(0.5, 5), P('Depth', '%', 0, 100, 50, false, 1), P('Reso', '', 0, 80, 30, false, 1), P('Base', '', 0, 50, 10, false, 1), P('Stages', '', 2, 12, 6, false, 1), MIX(50), P('Wave', '', -50, 50, 0, false, 1), PHASE(90), P('Env Mod', '%', -100, 100, 0, false, 1), P('Attack', 'ms', 10, 1000, 10, true, 1), P('Hold', 'ms', 1, 2000, 50, true, 1), P('Release', 'ms', 10, 1000, 100, true, 1)] },
  PIT: { name: 'Stereo Pitch', params: [P('Semi', 'st', -12, 12, 0, false, 1), P('Cent', 'ct', -50, 50, 10, false, 1), P('Delay', 'ms', 1, 500, 10, true, 1), LO_CUT(10), HI_CUT(20000, 2000), MIX(100)] },
  PAN: { name: 'Tremolo / Panner', params: [SPEED(4, 5), PHASE(0), P('Wave', '', -50, 50, 0, false, 1), P('Depth', '%', 0, 100, 60, false, 1), P('Env Speed', '%', 0, 100, 0, false, 1), P('Env Depth', '%', 0, 100, 0, false, 1), P('Attack', 'ms', 10, 1000, 10, true, 1), P('Hold', 'ms', 1, 2000, 50, true, 1), P('Release', 'ms', 10, 1000, 100, true, 1)] },
  GATE: { name: 'Gated Reverb', params: [PRE(10), P('Decay', 'ms', 140, 1000, 300, false, 5), P('Attack', '', 0, 30, 5, false, 1), P('Density', '', 1, 50, 25, false, 1), P('Spread', '', 0, 100, 50, false, 1), LEVEL(), LO_CUT(10), P('HiSv Freq', 'Hz', 200, 20000, 10000, true), P('HiSv Gain', 'dB', -30, 0, 0, false, 0.5), P('Diffuse', '', 1, 30, 20, false, 1)] },
  RVRS: { name: 'Reverse Reverb', params: [PRE(0), P('Decay', 'ms', 140, 1000, 500, false, 5), P('Rise', '', 0, 50, 25, false, 1), P('Diffuse', '', 1, 30, 20, false, 1), P('Spread', '', 0, 100, 50, false, 1), LEVEL(), LO_CUT(10), P('HiSv Freq', 'Hz', 200, 20000, 10000, true), P('HiSv Gain', 'dB', -30, 0, 0, false, 0.5)] },
  DIMC: { name: 'Dimensional Chorus', params: [list('Active', ON_OFF, 1), list('Mode', ['M', 'ST'], 1), list('Dry', ON_OFF, 1), list('Mode 1', ON_OFF, 1), list('Mode 2', ON_OFF), list('Mode 3', ON_OFF), list('Mode 4', ON_OFF)] },
  FILT: { name: 'Mood Filter', params: [SPEED(1, 20), P('Depth', '%', 0, 100, 50, false, 1), P('Reso', '%', 0, 100, 40, false, 1), P('Base', 'Hz', 20, 15000, 500, true), list('Mode', ['LP', 'HP', 'BP', 'Notch']), MIX(100), list('Wave', ['TRI', 'SIN', 'SAW', 'SAW-', 'RMP', 'SQU', 'RND']), PHASE(0), P('Env Mod', '%', -100, 100, 0, false, 1), P('Attack', 'ms', 10, 250, 10, true, 1), P('Release', 'ms', 10, 500, 100, true, 1), P('Drive', '%', 0, 100, 0, false, 1), list('4 Pole', ON_OFF), list('Side Chain', ON_OFF)] },
  ROTA: { name: 'Rotary Speaker', params: [P('Lo Speed', 'Hz', 0.1, 4, 0.7, true), P('Hi Speed', 'Hz', 2, 10, 6, true), P('Accel', '', 0, 100, 50, false, 1), P('Distance', '', 0, 100, 50, false, 1), P('Balance', '', -100, 100, 0, false, 2), MIX(100), list('Stop', ['RUN', 'STOP']), list('Speed', ['SLOW', 'FAST'])] },
  'D/RV': { name: 'Delay / Chamber', params: [...patternDelay, P('Pre Delay', 'ms', 0, 200, 20, false, 1), P('Decay', 's', 0.1, 5, 1.6, true), P('Size', '', 2, 100, 50, false, 1), DAMP(6000), LO_CUT(50), MIX(100)] },
  'CR/R': { name: 'Chorus / Chamber', params: [SPEED(0.5), P('Depth', '%', 0, 100, 50, false, 1), MS('Delay', 0.5, 50, 10), PHASE(), WAVE(), P('Balance', '', -100, 100, 0, false, 2), P('Pre Delay', 'ms', 0, 200, 20, false, 1), P('Decay', 's', 0.1, 5, 1.6, true), P('Size', '', 2, 100, 50, false, 1), DAMP(6000), LO_CUT(50), MIX(100)] },
  'FL/R': { name: 'Flanger / Chamber', params: [SPEED(0.5), P('Depth', '%', 0, 100, 50, false, 1), MS('Delay', 0.5, 20, 2), PHASE(), P('Feed', '%', -90, 90, 40, false, 1), P('Balance', '', -100, 100, 0, false, 2), P('Pre Delay', 'ms', 0, 200, 20, false, 1), P('Decay', 's', 0.1, 5, 1.6, true), P('Size', '', 2, 100, 50, false, 1), DAMP(6000), LO_CUT(50), MIX(100)] },
  GEQ2: { name: 'Stereo Graphic EQ', params: [...GEQ_BANDS.map((f) => P(bandName(f), 'dB', -15, 15, 0, false, 0.5)), P('Master', 'dB', -15, 15, 0, false, 0.5)] },
  P1A2: { name: 'Stereo Xtec EQ1', params: [list('Lo Freq', ['20', '30', '60', '100'], 2), P('Lo Boost', '', 0, 10, 0, false, 0.5), P('Lo Att', '', 0, 10, 0, false, 0.5), list('Hi Freq', ['3k', '4k', '5k', '8k', '10k', '12k', '16k'], 4), P('Hi Boost', '', 0, 10, 0, false, 0.5), P('Hi Width', '', 0, 10, 5, false, 0.5), list('Att Freq', ['5k', '10k', '20k'], 1), P('Hi Att', '', 0, 10, 0, false, 0.5), P('Gain', 'dB', -12, 12, 0, false, 0.5)] },
  DES2: { name: 'Stereo DeEsser', params: [P('Lo Band', '', 0, 50, 0, false, 1), P('Hi Band', '', 0, 50, 15, false, 1), list('Voice', ['Female', 'Male'])] },
  WAVD: { name: 'Wave Designer', params: [P('Attack', '', -100, 100, 0, false, 2), P('Sustain', '', -100, 100, 0, false, 2), P('Gain', 'dB', -24, 24, 0, false, 0.5)] },
  LIM: { name: 'Precision Limiter', params: [P('Input Gain', 'dB', 0, 18, 0, false, 0.5), P('Out Gain', 'dB', -18, 0, 0, false, 0.5), P('Squeeze', '', 0, 100, 0, false, 1), P('Knee', 'dB', 0, 10, 0, false, 1), P('Attack', 'ms', 0.05, 1, 0.1, true), P('Release', 'ms', 20, 2000, 200, true, 1), list('Stereo Link', ON_OFF, 1), list('Auto Gain', ON_OFF)] },
  LEC2: { name: 'Stereo Leisure Comp', params: [P('Gain', 'dB', 0, 40, 0, false, 0.5), P('Peak', '', 0, 40, 10, false, 1), list('Mode', ['Comp', 'Limit']), P('Out Gain', 'dB', -18, 6, 0, false, 0.5)] },
  ULC2: { name: 'Stereo Ultimo Comp', params: [P('Input', 'dB', -48, 0, -36, false, 0.5), P('Output', 'dB', -48, 0, -12, false, 0.5), P('Attack', '', 1, 7, 4, false, 0.5), P('Release', '', 1, 7, 4, false, 0.5), list('Ratio', ['4', '8', '12', '20', 'ALL'])] },
  DRV2: { name: 'Stereo Tube Stage', params: [P('Drive', '', 0, 100, 20, false, 1), P('Even Ear', '', 0, 50, 10, false, 1), P('Odd Ear', '', 0, 50, 10, false, 1), P('Gain', 'dB', -12, 12, 0, false, 0.5), P('Lo Cut', 'Hz', 20, 200, 20, true), P('Hi Cut', 'Hz', 4000, 20000, 20000, true), P('Lo Gain', 'dB', -12, 12, 0, false, 0.5), P('Lo Freq', 'Hz', 50, 400, 100, true), P('Hi Gain', 'dB', -12, 12, 0, false, 0.5), P('Hi Freq', 'Hz', 1000, 10000, 4000, true)] },
  AMP2: { name: 'Stereo Guitar Amp', params: [P('Preamp', '', 0, 10, 3, false, 0.5), P('Buzz', '', 0, 10, 5, false, 0.5), P('Punch', '', 0, 10, 5, false, 0.5), P('Crunch', '', 0, 10, 5, false, 0.5), P('Drive', '', 0, 10, 3, false, 0.5), P('Low', '', 0, 10, 5, false, 0.5), P('High', '', 0, 10, 5, false, 0.5), P('Level', '', 0, 10, 5, false, 0.5), list('Cabinet', ON_OFF, 1)] },
} satisfies Record<string, FxDef>

export const FX_DEFS: Record<FxType, FxDef> = {
  ...BASE_DEFS,
  ...MORE_DEFS,
  TEQ: { name: 'Stereo TruEQ', params: BASE_DEFS.GEQ2.params },
  FACM: twice('M/S Fair Comp', MORE_DEFS.FAC, 'M', 'S'),
  SON: twice('Sound Maxer', SON),
  SUB: twice('Sub Octaver', SUB),
  PITD: twice('Dual Pitch', PIT),
  GEQD: twice('Dual Graphic EQ', BASE_DEFS.GEQ2),
  TEQD: twice('Dual TruEQ', BASE_DEFS.GEQ2),
  DESD: twice('Dual DeEsser', BASE_DEFS.DES2),
  P1AD: twice('Dual Xtec EQ1', BASE_DEFS.P1A2),
  PQ5D: twice('Dual Xtec EQ5', MORE_DEFS.PQ5),
  FACD: twice('Dual Fair Comp', MORE_DEFS.FAC),
  CMBD: twice('Dual Combinator', MORE_DEFS.CMB),
  LECD: twice('Dual Leisure Comp', BASE_DEFS.LEC2),
  ULCD: twice('Dual Ultimo Comp', BASE_DEFS.ULC2),
  ENHD: twice('Dual Enhancer', { name: '', params: MORE_DEFS.ENH.params.filter((p) => p.name !== 'Spread') }),
  EXCD: twice('Dual Exciter', MORE_DEFS.EXC),
  AMPD: twice('Dual Guitar Amp', BASE_DEFS.AMP2),
  DRVD: twice('Dual Tube Stage', BASE_DEFS.DRV2),
}

/** The graphic EQs, drawn as sliders. */
export const isGeq = (t: FxType): boolean => t === 'GEQ2' || t === 'GEQD' || t === 'TEQ' || t === 'TEQD'

/** What the insert-only slots FX 5-8 take (UM 7.7: no reverbs or delays; X32 /fx/5-8/type). */
const INSERT_TYPES: FxType[] = ['GEQ2', 'GEQD', 'TEQ', 'TEQD', 'DES2', 'DESD', 'P1A2', 'P1AD', 'PQ5', 'PQ5D', 'WAVD', 'LIM', 'FAC', 'FACD', 'FACM', 'LEC2', 'LECD', 'ULC2', 'ULCD', 'ENH', 'ENHD', 'EXC', 'EXCD', 'IMG', 'EDI', 'SON', 'AMP2', 'AMPD', 'DRV2', 'DRVD', 'PHAS', 'FILT', 'PAN', 'SUB']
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
  if (p.step === 0.05) return v.toFixed(2)
  if (p.step === 0.5) return v.toFixed(1)
  return String(Math.round(v))
}

/** One encoder detent on a parameter (log ones by ratio). */
export function stepParam(p: FxParam, v: number, detents: number): number {
  let x: number
  if (p.log) x = v * Math.pow(p.max / p.min, detents / 100)
  else x = v + detents * (p.step ?? (p.max - p.min) / 100)
  x = Math.min(p.max, Math.max(p.min, x))
  if (!p.step) return x
  const y = Math.min(p.max, Math.max(p.min, Math.round(x / p.step) * p.step))
  // a small ratio of a coarse step still moves
  return p.log && y === v && detents ? Math.min(p.max, Math.max(p.min, v + Math.sign(detents) * p.step)) : y
}
