// The DM7's saved settings (spec 2026-12-19-dm7-design.md): plain JSON in the project's
// deviceState. Sizes from the data sheet p2. `parseDm7State` repairs broken or partial saves and
// clamps numbers into range, so an old or damaged project always opens.

import { DANTE_OUTS, RIO_OUTS } from './patch'
import { createDaw, type DawRemote } from './dawRemote'
import { FACTORY_FX, fxDefaults, PEQ_FACTORY } from './rack'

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

/** What a MONITOR SOURCE DEFINE can sum (RM MONITOR SOURCE DEFINE screen, Output tab): MIX 1-48, MATRIX 1-12,
 * STEREO A L/R, STEREO B L/R; ids as in the output patch (model/patch.ts OUTPUT_SOURCES). */
export const MONITOR_SOURCE_IDS: readonly string[] = [
  ...Array.from({ length: 48 }, (_, k) => `mix${k + 1}`),
  ...Array.from({ length: 12 }, (_, k) => `mtx${k + 1}`),
  'stL', 'stR', 'stbL', 'stbR',
]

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
  /** `type`: PRECISE, AGGRESSIVE, SMOOTH or LEGACY (model/eq.ts). */
  eq: { on: boolean; type: string; bands: EqBand[] }
  dyn1: Dynamics
  dyn2: Dynamics
  fader: number
  mute: boolean
  pan: number
  toStereo: boolean
  /** ST mode (Reference Manual, ST Mode and LCR Mode): STEREO A and STEREO B are switched on/off on their own, one TO ST PAN for both. */
  toStereoB: boolean
  sends: Send[]
  dca: boolean[]
  muteGroups: boolean[]
  /** CH LINK group (RM p.218): 0 none, 1-8 = A-H. */
  link: number
}

/** MONITOR screen (RM p.225-244): what PHONES plays, CUE, OSCILLATOR, TALKBACK. */
/** A settings file in INTERNAL storage: the console's settings as JSON (without the files themselves). */
export interface Dm7File {
  name: string
  comment: string
  stamp: string
  data: string
}

export interface Monitor {
  phones: number
  level: number
  /** MONITOR A / B (RM MONITOR screen): the one the screens edit and the phones hear ('A' | 'B'); each plays one
   * of the 8 DEFINE sources (`srcA`, `srcB`: 0…7). */
  sel: string
  srcA: number
  srcB: number
  /** MONITOR SOURCE DEFINE: per DEFINE 1-8, which of MONITOR_SOURCES (model/monitor.ts) it sums. */
  defines: boolean[][]
  /** MONITOR B's Output on/off and fader (A's are `out` and `level`). */
  outB: boolean
  levelB: number
  dim: boolean
  dimLevel: number
  mono: boolean
  /** CUE: 'mix' (all cued) or 'last' (last cued), level, AFL (post fader) or PFL. */
  cueMode: string
  cueLevel: number
  cuePost: boolean
  /** CUE Settings (RM MONITOR › CUE): each channel's cue destination, 'A', 'B' or 'AB' (CUE A, CUE B, A+B). */
  cueDest: string[]
  /** CUE screen (RM p.232-233), per CUE A (0) and B (1): Input point 'PFL' | 'AFL' | 'POST PAN' (A's AFL/POST PAN = cuePost),
   * DCA point 'PRE PAN' | 'POST PAN', Output point 'PFL' | 'AFL', Mode 'mix' | 'last' (A's = cueMode), Level (A's = cueLevel), Output on. */
  cues: { inPt: string; dcaPt: string; outPt: string; mode: string; level: number; out: boolean }[]
  /** Fader CUE Release (on, threshold dB), Backstop PFL, SOLO ON. */
  cueRelease: boolean; cueThreshold: number; backstop: boolean; solo: boolean
  osc: { on: boolean; type: string; freq: number; level: number; mixes: boolean[]; st: boolean }
  /** `src`: 0 the TALKBACK jack, n INPUT n (RM p.243). `outs`: the Talkback Output field's jacks (OMNI OUT 1-16, AES/EBU OUT 1/2, 3/4). */
  talkback: { level: number; mixes: boolean[]; st: boolean; src: number; outs: boolean[] }
  /** MONITOR Output on/off (UTILITY › MONITOR, main strip B's [ON]). */
  out: boolean
}

export interface Bus {
  name: string
  fader: number
  mute: boolean
  pan: number
  toStereo: boolean
  toStereoB: boolean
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

/** RACK (model/rack.ts): an FX rack fed from MIX `src` (-1 none), returned into STEREO at `ret` dB. */
export interface FxRack { type: string; on: boolean; src: number; ret: number; params: number[] }
/** A Premium rack inserted on channel `ch` (-1 none); `params` = JSON of the CL5 processor's parameters. */
export interface PremiumRack { type: string; on: boolean; ch: number; params: string }
/** A 31-band GEQ on `node` (rack.ts GEQ_TARGETS, -1 none). */
/** EQ Rack: `kind` GEQ (31 `bands`) or PEQ (8 `peq` bands, `att` dB) (RM p.247). */
export interface GeqRack { node: number; on: boolean; bands: number[]; kind: string; peq: { freq: number; gain: number; q: number }[]; att: number }

/** The parts of the console a scene stores (model/scenes.ts). */
export interface SceneData {
  channels: Channel[]
  mixes: MixBus[]
  matrices: Bus[]
  stereo: Dm7State['stereo']
  mono: Dm7State['mono']
  dcas: Dm7State['dcas']
  muteGroups: boolean[]
}

/** A stored scene (RM p.73): number 1-500, title, comment, FOCUS, FADE TIME, time stamp, its mix data. */
export interface SceneEntry {
  no: number
  title: string
  comment: string
  focus: boolean
  /** Per FOCUS category (scenes.ts FOCUS_CATS): recalled when FOCUS is on. */
  focusCats: boolean[]
  fade: number
  fadeOn: boolean
  stamp: string
  data: SceneData
}

export interface Dm7State {
  version: number
  channels: Channel[]
  mixes: MixBus[]
  matrices: Bus[]
  stereo: { fader: number; mute: boolean; matrix: MatrixSend[] }
  /** STEREO B (kept under its old key `mono`): fader, ON, and its L/R PATH set to MONO (both sides carry L + R). */
  mono: { fader: number; mute: boolean; monoSum: boolean }
  dcas: { name: string; fader: number; mute: boolean }[]
  muteGroups: boolean[]
  monitor: Monitor
  /**
   * PATCH screen (RM p.159-168). `inputs`: each channel's Input A, '' = factory (model/patch.ts),
   * 'OMNI n', 'DANTE n', 'FX n' or 'NONE'. `inputsB`: Input B, blank ('') by default (training video #12: "Input A
   * is set by default, with input B blank"). `useB`: the channel plays Input B (RM SELECTED CHANNEL VIEW: Input
   * Select, "switch between Input A/B"). `outputs`: what OMNI OUT 1-16 and AES/EBU OUT 1/2, 3/4 play.
   */
  patch: { inputs: string[]; inputsB: string[]; useB: boolean[]; outputs: string[] }
  rack: { fx: FxRack[]; premium: PremiumRack[]; geq: GeqRack[] }
  /**
   * SETUP (RM p.93-158): screen brightness 1-4, GENERAL / USER SETUP / DM7 CONTROL switches, BUS SETUP
   * (MIX FIXED, stereo pairs), WORD CLOCK master, MIDI, date format, network.
   */
  setup: {
    brightness: number; general: boolean[]; user: boolean[]; control: boolean[]; fixed: boolean[]; pair: boolean[]
    clock: string; midiCh: number; midiPc: boolean; midiCc: boolean; dateFmt: string; h24: boolean; dhcp: boolean; ip: string
    /** UTILITY › SYSTEM › UNIT MODE (RM p.302): 'Default' or 'Split', and Split's MIX buses for side A (12, 24, 36; B has the rest). */
    unitMode: string; splitA: number
  }
  /** I/O DEVICE > DANTE SETUP (RM p.169-174). */
  dante: { consoleId: number; secondary: string; latency: number; bits: number }
  /** Stored scenes, sorted by number. */
  scenes: SceneEntry[]
  /** SAVE/LOAD › INTERNAL storage: settings files saved on the console (USB1/USB2 have no drive here). */
  files: Dm7File[]
  /** ASSIST (RM ASSIST screen; DM7 training video #8): HA Assist's assigned channels, Target Level, Max Gain, Enable. */
  /** `tab` (Assist Type) 'HA', 'Comp', 'Fader'. Comp Assist: `comp` channels, `compOn`. Fader Assist: each channel's group
   * (`fader`, 0 none, 1-4), Enable `fOn`, Auto mode `fAuto` (RM p.405-408). */
  assist: { tab: string; ha: boolean[]; target: number; maxGain: number; on: boolean; bySel: boolean
    comp: boolean[]; compOn: boolean; fader: number[]; fOn: boolean; fAuto: boolean }
  /** DAW REMOTE (model/dawRemote.ts). */
  daw: DawRemote
  /** Recall Safe (RM p.86) per channel and per MIX. */
  safe: { ch: boolean[]; mix: boolean[] }
  /** Input channel stereo pairs (CH 2k+1 / 2k+2), made and undone by holding one [SEL] and pressing the neighbour's (the console's Shortcuts: CHANNEL PAIR). */
  chPair: boolean[]
  /**
   * The centre screen: `screen` from ui/screen/specs.ts ('home' = SELECTED CHANNEL VIEW), its `tab`, the
   * menu bar pulled down, the PATCH list's first row, the patch selection window (`pick` row, -1 shut).
   */
  /** `rta`: the RTA over the SELECTED CHANNEL VIEW's EQ graph is on. */
  ui: { selected: number; rta: boolean; bank: number; screen: string; tab: number; menu: boolean; top: number; pick: number; pickCat: string; seq: number
    /** The physical panel (ui/Front.tsx): FADER BANK (`bank` 0 IN, 1 OUT, 2 DCA, 3 CUSTOM), the 12-channel layer of the left and centre bays, the cued channel (-1 none), SENDS ON FADER mix (-1 off), encoder function, talkback latch, scene number. */
    /** `cueOut`: a cued output or DCA strip ('mix n', 'st', 'mono', 'mon', 'dca n'; '' none); CUE is LAST, so it and `cue` exclude each other. */
    cueOut: string
    /** Owner's/Reference Manual top panel: each bay has its own [FADER BANK] (`bank` bay L, `bankC` bay C) and [HOME], which
     * toggles that bay's screen between OVERVIEW and SELECTED CHANNEL VIEW (`viewL`, `viewC`: 'overview' | 'selected').
     * `sofScreen` / `encScreen`: the SENDS ON FADER and ENCODER MODE screen shown on bay L (0) or C (1), -1 none.
     * `encoder`: the bay encoders' function: 'screen' (Screen Encoder) or a Channel Encoder parameter ('gain', 'dgain', 'pan'). */
    /** `selOut`: an output or DCA strip selected with its [SEL] ('mix n', 'dca n', 'st', 'mono'; '' a channel is selected). */
    selOut: string
    bankC: number; viewL: string; viewC: string; sofScreen: number; encScreen: number; sofLast: number
    layerL: number; layerC: number; cue: number; sof: number; encoder: string; talkback: boolean; scene: number
    /** The touch screens (ui/screen/touch.ts): the field the TOUCH AND TURN knob turns, the utility screen's USER DEFINED KEYS bank, the name keyboard. */
    tt: string; udkBank: number; kbd: string; kbdOn: boolean
    /** Scene last recalled or stored (0 none); the SCENE list's first row; what the keyboard names ('ch' or 'scene'). */
    sceneCur: number; sceneTop: number; kbdFor: string
    /** The 7" UTILITY screen's page (RM UTILITY Screen): 'home' (status, menu), 'udk', 'monitor', 'scenes' (SCENE LIST). */
    util: string
    /** PATCH: the selection window patches Input B (`pickB`); the Input Ch Grid screen (`grid`, its first port `gridCol`, A or B
     * `gridB`); a "Steal this patch?" question waiting for OK or Cancel (`steal`: 'ch|src', '' none). */
    pickB: boolean; grid: boolean; gridCol: number; gridB: boolean; steal: string
    /** Grid Continuous Patch (RM p.159): on, the touched square (`ch`, `port`) it starts from, channels patched (`n`), the patch before it (`back`, for NG). */
    cont: { on: boolean; ch: number; port: string; n: number; back: string[] }
    /** [DCA/DAW] bank on DAW: the first DAW track bay L / C shows (-1: the bank shows DCAs). */
    dawL: number; dawC: number
    /** Temporary link (RM p.342: [SHIFT] + [SEL]); a plain [SEL] ends it. Not saved across power-off: `repair` keeps it, a load clears it. */
    tempLink: boolean[] }
}

/** Factory output patch (Yamaha DM7 training video #4, 2:18 and 11:53: "Mix 1 to 14 and Stereo A left and right are patched to the
 * Omni outputs", Stereo A at OMNI OUT 15 and 16), AES/EBU OUT off. DANTE OUT n (model/patch.ts) plays what OMNI OUT
 * ((n-1) mod 16)+1 plays, so a Rio's OUTPUT k sounds like OMNI OUT k until the Output Port patch changes it
 * (TODO(verify) the DM7's factory Dante output patch is not in the manuals). */
const OMNI_FACTORY = [...Array.from({ length: 14 }, (_, k) => `mix${k + 1}`), 'stL', 'stR']
export const FACTORY_OUTPUT_PATCH: readonly string[] = [...OMNI_FACTORY, 'off', 'off', ...Array.from({ length: DANTE_OUTS }, (_, k) => OMNI_FACTORY[k % RIO_OUTS])]
/** Factory FX returns (training video #4, 9:13: FX units fed from "the final 12 Mix buses" and returned on "the final 24 Input
 * channels", FX 1 = MIX 37 into CH 97/98 on the DM7): FX n (1-12) takes MIX 36+n and returns L/R on CH 95+2n / 96+2n. */
export const FACTORY_FX_UNITS = 12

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
    eq: { on: true, type: 'PRECISE', bands: EQ_FACTORY.map(([q, freq]) => ({ freq, gain: 0, q })) },
    dyn1: dyn(),
    dyn2: dyn(),
    fader: OFF_DB,
    mute: false,
    pan: 0,
    toStereo: true,
    toStereoB: false,
    sends: times(MIXES, () => ({ level: OFF_DB, on: true, pre: false })),
    dca: times(DCAS, () => false),
    muteGroups: times(MUTE_GROUPS, () => false),
    link: 0,
  }
}

const matrixSends = (): MatrixSend[] => times(MATRICES, () => ({ level: OFF_DB, on: true }))
const bus = (name: string): Bus => ({ name, fader: 0, mute: false, pan: 0, toStereo: false, toStereoB: false })

export function createDm7State(): Dm7State {
  return {
    version: VERSION,
    channels: times(CHANNELS, channel),
    mixes: times(MIXES, (i) => ({ ...bus(`MIX ${i + 1}`), matrix: matrixSends() })),
    matrices: times(MATRICES, (i) => bus(`MTRX ${i + 1}`)),
    stereo: { fader: 0, mute: false, matrix: matrixSends() },
    mono: { fader: 0, mute: false, monoSum: false },
    dcas: times(DCAS, (i) => ({ name: `DCA ${i + 1}`, fader: 0, mute: false })),
    muteGroups: times(MUTE_GROUPS, () => false),
    monitor: {
      phones: -20, level: -20, sel: 'A', srcA: 0, srcB: 0, defines: times(8, (n) => MONITOR_SOURCE_IDS.map((id) => n === 0 && (id === 'stL' || id === 'stR'))), outB: true, levelB: -20, dim: false, dimLevel: -20, mono: false, cueMode: 'last', cueLevel: 0, cuePost: false, cueDest: times(CHANNELS, () => 'A'), cues: times(2, () => ({ inPt: 'PFL', dcaPt: 'PRE PAN', outPt: 'AFL', mode: 'mix', level: 0, out: true })), cueRelease: false, cueThreshold: -60, backstop: true, solo: false,
      osc: { on: false, type: 'sine', freq: 1000, level: -20, mixes: times(MIXES, () => false), st: false },
      talkback: { level: -10, mixes: times(MIXES, () => false), st: false, src: 0, outs: times(18, () => false) },
      out: true,
    },
    patch: {
      inputs: times(CHANNELS, (k) => (k >= 96 && k < 96 + 2 * FACTORY_FX_UNITS ? `FX ${k - 95}` : '')),
      inputsB: times(CHANNELS, () => ''),
      useB: times(CHANNELS, () => false),
      outputs: [...FACTORY_OUTPUT_PATCH],
    },
    rack: {
      fx: times(16, (i) => ({ type: FACTORY_FX[i] ?? '', on: true, src: i < FACTORY_FX_UNITS ? 36 + i : -1, ret: 0, params: FACTORY_FX[i] ? fxDefaults(FACTORY_FX[i]) : [0, 0, 0, 0, 0, 0] })),
      premium: times(8, () => ({ type: '', on: true, ch: -1, params: '{}' })),
      geq: times(16, () => ({ node: -1, on: true, bands: times(31, () => 0), kind: 'GEQ', peq: PEQ_FACTORY.map((b) => ({ ...b })), att: 0 })),
    },
    setup: {
      brightness: 4, general: times(8, (i) => i < 4), user: times(8, () => true), control: times(6, () => false), fixed: times(MIXES, () => false),
      pair: times(MIXES / 2, () => false), clock: 'INT 48k', midiCh: 1, midiPc: true, midiCc: false, dateFmt: 'YYYY/MM/DD', h24: true, dhcp: false, ip: '192.168.0.128', unitMode: 'Default', splitA: 24,
    },
    dante: { consoleId: 1, secondary: 'DAISY CHAIN', latency: 1, bits: 24 },
    scenes: [],
    files: [],
    assist: { tab: 'HA', ha: times(CHANNELS, () => false), target: -18, maxGain: 40, on: false, bySel: false, comp: times(CHANNELS, () => false), compOn: false, fader: times(CHANNELS, () => 0), fOn: false, fAuto: false },
    daw: createDaw(),
    safe: { ch: times(CHANNELS, () => false), mix: times(MIXES, () => false) },
    chPair: times(CHANNELS / 2, () => false),
    ui: { selected: 0, rta: true, bank: 0, screen: 'home', tab: 0, menu: false, top: 0, pick: -1, pickCat: 'OMNI', seq: 1, layerL: 0, layerC: 1, cue: -1, cueOut: '', selOut: '', bankC: 0, viewL: 'overview', viewC: 'selected', sofScreen: -1, encScreen: -1, sofLast: 0, sof: -1, encoder: 'gain', talkback: false, scene: 0, tt: 'gain', udkBank: 1, kbd: '', kbdOn: false, sceneCur: 0, sceneTop: 0, kbdFor: 'ch', util: 'udk', pickB: false, grid: false, gridCol: 0, gridB: false, steal: '', cont: { on: false, ch: 0, port: 'OMNI 1', n: 1, back: [] }, dawL: -1, dawC: -1, tempLink: times(CHANNELS, () => false) },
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
  'peq.gain': [-18, 18],
  'peq.freq': [20, 20000],
  'peq.q': [0.1, 16],
  att: [-96, 0],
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
  link: [0, 8],
  brightness: [1, 4],
  midiCh: [1, 16],
  consoleId: [0, 4],
  latency: [0.25, 5],
  bits: [16, 32],
  src: [-1, 47],
  ret: [OFF_DB, 10],
  ch: [-1, CHANNELS - 1],
  node: [-1, 60],
  dimLevel: [-40, 0],
  cueLevel: [-30, 10],
  selected: [0, CHANNELS - 1],
  bank: [0, 99],
  bankC: [0, 3],
  sofScreen: [-1, 1],
  sofLast: [0, 47],
  encScreen: [-1, 1],
  tab: [0, 15],
  top: [0, CHANNELS - 1],
  pick: [-1, CHANNELS - 1],
  seq: [1, CHANNELS],
  layerL: [0, 9],
  layerC: [0, 9],
  cue: [-1, CHANNELS - 1],
  sof: [-1, 47],
  scene: [0, 500],
  sceneCur: [0, 500],
  sceneTop: [0, 500],
  no: [1, 500],
  fade: [0, 60],
  srcA: [0, 7],
  srcB: [0, 7],
  levelB: [OFF_DB, 10],
  target: [-40, 0],
  maxGain: [GAIN_MIN, GAIN_MAX],
  gridCol: [0, 207],
}

function repair<T>(factory: T, raw: unknown, key = ''): T {
  if (Array.isArray(factory)) {
    const list = Array.isArray(raw) ? raw : []
    return factory.map((f, i) => repair(f, list[i], key)) as T
  }
  if (factory !== null && typeof factory === 'object') {
    const obj = raw !== null && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {}
    const out: Record<string, unknown> = {}
    for (const [k, f] of Object.entries(factory)) out[k] = repair(f, obj[k], key === 'bands' || key === 'peq' ? `${key}.${k}` : k)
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
  const out = { ...repair(factory, raw), version: VERSION }
  out.scenes = repairScenes((raw as { scenes?: unknown }).scenes, factory)
  out.files = repairFiles((raw as { files?: unknown }).files)
  return out
}

/** INTERNAL files are a list of any length: name, comment, stamp and data must be strings. */
function repairFiles(raw: unknown): Dm7File[] {
  if (!Array.isArray(raw)) return []
  return raw
    .filter((f): f is Dm7File => f !== null && typeof f === 'object' && ['name', 'comment', 'stamp', 'data'].every((k) => typeof (f as Record<string, unknown>)[k] === 'string'))
    .map((f) => ({ name: f.name, comment: f.comment, stamp: f.stamp, data: f.data }))
}

/** Scenes are a list of any length: each one repaired against the factory mix, broken ones dropped. */
function repairScenes(raw: unknown, factory: Dm7State): SceneEntry[] {
  if (!Array.isArray(raw)) return []
  const blank: SceneEntry = { no: 1, title: '', comment: '', focus: false, focusCats: times(8, () => true), fade: 0, fadeOn: false, stamp: '', data: sceneData(factory) }
  const seen = new Set<number>()
  return raw
    .filter((e): e is Record<string, unknown> => e !== null && typeof e === 'object' && typeof (e as { no?: unknown }).no === 'number')
    .map((e) => repair(blank, e))
    .filter((e) => !seen.has(e.no) && seen.add(e.no))
    .sort((a, b) => a.no - b.no)
}

/** The mix data a scene stores (a deep copy). */
export function sceneData(s: Dm7State): SceneData {
  const { channels, mixes, matrices, stereo, mono, dcas, muteGroups } = s
  return JSON.parse(JSON.stringify({ channels, mixes, matrices, stereo, mono, dcas, muteGroups })) as SceneData
}
