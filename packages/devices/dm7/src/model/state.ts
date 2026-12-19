// The DM7's saved settings (spec 2026-12-19-dm7-design.md): plain JSON in the project's
// deviceState. Sizes from the data sheet p2. `parseDm7State` repairs broken or partial saves and
// clamps numbers into range, so an old or damaged project always opens.

export const VERSION = 1
export const CHANNELS = 120
export const MIXES = 48
export const MATRICES = 12
export const DCAS = 24
export const MUTE_GROUPS = 12

/** Fader and send floor (−∞ on the console). */
export const OFF_DB = -138
export const FADER_MAX = 10
/** Head amp range (data sheet p3): the Rio's scale, so engine gain = DM7 gain. */
export const GAIN_MIN = -6
export const GAIN_MAX = 66

export interface EqBand {
  freq: number
  gain: number
  q: number
}

export interface Dynamics {
  on: boolean
  threshold: number
  ratio: number
  attack: number
  release: number
}

export interface Send {
  level: number
  on: boolean
  pre: boolean
}

export interface Channel {
  name: string
  gain: number
  /** D.Gain, digital gain after the head amp (RM SELECTED CHANNEL VIEW), dB. */
  dgain: number
  phantom: boolean
  invert: boolean
  hpf: { on: boolean; freq: number }
  eq: { on: boolean; bands: EqBand[] }
  dyn1: Dynamics
  dyn2: Dynamics
  fader: number
  mute: boolean
  pan: number
  toStereo: boolean
  sends: Send[]
  dca: boolean[]
  muteGroups: boolean[]
}

export interface Bus {
  name: string
  fader: number
  mute: boolean
  pan: number
  toStereo: boolean
}

/** A send into MATRIX 1-12 (from a MIX or STEREO). */
export interface MatrixSend {
  level: number
  on: boolean
}

/** MIX 1-48: a bus with its sends into the matrices. */
export interface MixBus extends Bus {
  matrix: MatrixSend[]
}

export interface Dm7State {
  version: number
  channels: Channel[]
  mixes: MixBus[]
  matrices: Bus[]
  stereo: { fader: number; mute: boolean; matrix: MatrixSend[] }
  mono: { fader: number; mute: boolean }
  dcas: { name: string; fader: number; mute: boolean }[]
  muteGroups: boolean[]
  monitor: { phones: number; level: number }
  /**
   * PATCH screen (RM p.159-168). `inputs`: each channel's Input A, '' = factory (model/patch.ts),
   * 'OMNI n', 'DANTE n' or 'NONE'. `outputs`: what OMNI OUT 1-16 and AES/EBU OUT 1/2, 3/4 play.
   */
  patch: { inputs: string[]; outputs: string[] }
  /**
   * The centre screen: `screen` from ui/screen/specs.ts ('home' = SELECTED CHANNEL VIEW), its `tab`, the
   * menu bar pulled down, the PATCH list's first row, the patch selection window (`pick` row, -1 shut).
   */
  ui: { selected: number; bank: number; screen: string; tab: number; menu: boolean; top: number; pick: number; pickCat: string; seq: number
    /** The physical panel (ui/Front.tsx): FADER BANK (`bank` 0 IN, 1 OUT, 2 DCA, 3 CUSTOM), the 12-channel layer of the left and centre bays, the cued channel (-1 none), SENDS ON FADER mix (-1 off), encoder function, talkback latch, scene number. */
    layerL: number; layerC: number; cue: number; sof: number; encoder: string; talkback: boolean; scene: number
    /** The touch screens (ui/screen/touch.ts): the field the TOUCH AND TURN knob turns, the utility screen's USER DEFINED KEYS bank, the name keyboard. */
    tt: string; udkBank: number; kbd: string; kbdOn: boolean }
}

/** Factory output patch (TODO(verify) RM PATCH p.166): OMNI OUT 1-16 = MIX 1-16, AES/EBU OUT off. */
export const FACTORY_OUTPUT_PATCH: readonly string[] = [...Array.from({ length: 16 }, (_, k) => `mix${k + 1}`), 'off', 'off']

const times = <T>(n: number, f: (i: number) => T): T[] => Array.from({ length: n }, (_, i) => f(i))
/** Factory EQ as the photo's SELECTED CHANNEL VIEW shows it: [Q, Freq] of bands 1-4. */
const EQ_FACTORY = [[4, 125], [1.4, 355], [1.4, 3550], [4, 6300]]
const dyn = (): Dynamics => ({ on: false, threshold: -20, ratio: 4, attack: 30, release: 250 })

function channel(i: number): Channel {
  return {
    name: i < 9 ? `ch ${i + 1}` : `ch${i + 1}`, // the console pads names to 4 characters
    gain: GAIN_MIN,
    dgain: 0,
    phantom: false,
    invert: false,
    hpf: { on: false, freq: 80 },
    eq: { on: true, bands: EQ_FACTORY.map(([q, freq]) => ({ freq, gain: 0, q })) },
    dyn1: dyn(),
    dyn2: dyn(),
    fader: OFF_DB,
    mute: false,
    pan: 0,
    toStereo: true,
    sends: times(MIXES, () => ({ level: OFF_DB, on: true, pre: false })),
    dca: times(DCAS, () => false),
    muteGroups: times(MUTE_GROUPS, () => false),
  }
}

const matrixSends = (): MatrixSend[] => times(MATRICES, () => ({ level: OFF_DB, on: true }))
const bus = (name: string): Bus => ({ name, fader: 0, mute: false, pan: 0, toStereo: false })

export function createDm7State(): Dm7State {
  return {
    version: VERSION,
    channels: times(CHANNELS, channel),
    mixes: times(MIXES, (i) => ({ ...bus(`MIX ${i + 1}`), matrix: matrixSends() })),
    matrices: times(MATRICES, (i) => bus(`MTRX ${i + 1}`)),
    stereo: { fader: 0, mute: false, matrix: matrixSends() },
    mono: { fader: 0, mute: false },
    dcas: times(DCAS, (i) => ({ name: `DCA ${i + 1}`, fader: 0, mute: false })),
    muteGroups: times(MUTE_GROUPS, () => false),
    monitor: { phones: -20, level: -20 },
    patch: { inputs: times(CHANNELS, () => ''), outputs: [...FACTORY_OUTPUT_PATCH] },
    ui: { selected: 0, bank: 0, screen: 'home', tab: 0, menu: false, top: 0, pick: -1, pickCat: 'OMNI', seq: 1, layerL: 0, layerC: 1, cue: -1, sof: -1, encoder: 'gain', talkback: false, scene: 0, tt: 'gain', udkBank: 1, kbd: '', kbdOn: false },
  }
}

// Repair: every value is taken from the saved data only when it has the factory value's type; numbers
// are clamped to the field's range; arrays keep the factory length.
type Range = [number, number]
const RANGES: Record<string, Range> = {
  gain: [GAIN_MIN, GAIN_MAX],
  dgain: [-96, 24],
  udkBank: [0, 3],
  'bands.gain': [-18, 18],
  fader: [OFF_DB, FADER_MAX],
  level: [OFF_DB, FADER_MAX],
  pan: [-63, 63],
  freq: [20, 20000],
  q: [0.1, 16],
  threshold: [-54, 0],
  ratio: [1, 100],
  attack: [0, 120],
  release: [5, 4000],
  phones: [OFF_DB, 10],
  selected: [0, CHANNELS - 1],
  bank: [0, 99],
  tab: [0, 15],
  top: [0, CHANNELS - 1],
  pick: [-1, CHANNELS - 1],
  seq: [1, CHANNELS],
  layerL: [0, 9],
  layerC: [0, 9],
  cue: [-1, CHANNELS - 1],
  sof: [-1, 47],
  scene: [0, 300],
}

function repair<T>(factory: T, raw: unknown, key = ''): T {
  if (Array.isArray(factory)) {
    const list = Array.isArray(raw) ? raw : []
    return factory.map((f, i) => repair(f, list[i], key)) as T
  }
  if (factory !== null && typeof factory === 'object') {
    const obj = raw !== null && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {}
    const out: Record<string, unknown> = {}
    for (const [k, f] of Object.entries(factory)) out[k] = repair(f, obj[k], key === 'bands' ? `bands.${k}` : k)
    return out as T
  }
  if (typeof factory === 'number') {
    if (typeof raw !== 'number' || !Number.isFinite(raw)) return factory
    const r = RANGES[key]
    return (r ? Math.min(r[1], Math.max(r[0], raw)) : raw) as T
  }
  return (typeof raw === typeof factory ? raw : factory) as T
}

export function parseDm7State(raw: unknown): Dm7State {
  const factory = createDm7State()
  if (raw === null || typeof raw !== 'object' || (raw as { version?: unknown }).version !== VERSION) return factory
  return { ...repair(factory, raw), version: VERSION }
}
