// The X32's settings as plain JSON (spec 2026-12-11-x32-design.md): what the console remembers of a
// show. Ranges from the X32 user manual (UM) where it gives them, TODO(verify) where it does not.
// parseX32State reads any saved data: missing or broken fields take their factory value, numbers
// are clamped into range, so a damaged save still opens a working console.

/** Fader / level bottom: −∞ (JSON has no -Infinity). */
export const OFF_DB = -90
/** Fader and send top (dB). */
export const FADER_MAX = 10
/** Preamp gain, dB (UM p3 "72 dB gain range", −12…+60). */
export const GAIN_MIN = -12
export const GAIN_MAX = 60

import { createFx, defaultParams, FX_DEFS, FX_SLOTS, FX_TYPES, type FxSlot } from './fx'
import { BUTTON_TARGETS, factoryAssign, KNOB_TARGETS } from './targets'

export type ScribbleColor = 'OFF' | 'RD' | 'GN' | 'YE' | 'BL' | 'MG' | 'CY' | 'WH'
export const COLORS: ScribbleColor[] = ['OFF', 'RD', 'GN', 'YE', 'BL', 'MG', 'CY', 'WH']

/** EQ band types (UM channel strip: HCUT HSHV VEQ PEQ LSHV LCUT). */
export type EqType = 'LCut' | 'LShv' | 'PEQ' | 'VEQ' | 'HShv' | 'HCut'
export const EQ_TYPES: EqType[] = ['LCut', 'LShv', 'PEQ', 'VEQ', 'HShv', 'HCut']

export interface EqBand {
  type: EqType
  /** Hz, 20-20000. */
  freq: number
  /** dB, ±15. */
  gain: number
  /** 0.3-10. */
  q: number
}

export interface Eq {
  on: boolean
  bands: EqBand[]
}

export interface Gate {
  on: boolean
  mode: 'GATE' | 'DUCK' | 'EXP'
  /** dB, −80…0. */
  threshold: number
  /** dB, 3…60. */
  range: number
  /** ms */
  attack: number
  hold: number
  release: number
}

/** Compressor ratios of the X32 (TODO(verify) the full list). */
export const RATIOS = [1.1, 1.3, 1.5, 2, 2.5, 3, 4, 5, 7, 10, 20, 100]

export interface Dyn {
  on: boolean
  mode: 'COMP' | 'EXP'
  /** dB, −60…0. */
  threshold: number
  /** Index into RATIOS. */
  ratio: number
  /** 0-5. */
  knee: number
  attack: number
  hold: number
  release: number
  /** dB, 0…24. */
  makeup: number
}

export interface Send {
  /** dB, OFF_DB (−∞) … +10. */
  level: number
  on: boolean
}

/** An input-side strip: channel 1-32, aux 1-8, FX return 1L-4R. */
export interface Strip {
  name: string
  color: ScribbleColor
  /** Input it plays (CONFIG / ROUTING): 'IN1'…'IN32', 'AUXIN1'…'AUXIN6' or 'OFF'. */
  source: string
  /** FX 5-8 inserted before the EQ (5-8), or 0. */
  insert: number
  /** Preamp gain dB (channels and aux; FX returns ignore it). */
  gain: number
  phantom: boolean
  invert: boolean
  lowCut: { on: boolean; freq: number }
  gate: Gate
  eq: Eq
  dyn: Dyn
  sends: Send[]
  /** Stereo bus (main LR) assign. */
  lr: boolean
  /** −100 (L) … +100 (R). */
  pan: number
  /** Mono bus (M/C) assign and level. */
  mono: boolean
  monoLevel: number
  fader: number
  mute: boolean
  solo: boolean
  dca: boolean[]
  muteGroups: boolean[]
}

/** Mix bus 1-16. */
export interface Bus {
  name: string
  color: ScribbleColor
  insert: number
  eq: Eq
  dyn: Dyn
  /** Where its channel sends are taken: before or after the channel fader. */
  tap: 'pre' | 'post'
  lr: boolean
  pan: number
  mono: boolean
  monoLevel: number
  matrix: Send[]
  fader: number
  mute: boolean
  solo: boolean
  dca: boolean[]
  muteGroups: boolean[]
}

/** Main LR, main C (mono) and matrix 1-6. */
export interface Master {
  name: string
  color: ScribbleColor
  eq: Eq
  dyn: Dyn
  /** Main LR only: sends to the matrices. */
  matrix: Send[]
  /** Main LR balance. */
  pan: number
  fader: number
  mute: boolean
  solo: boolean
}

export interface Dca {
  name: string
  color: ScribbleColor
  fader: number
  mute: boolean
}

export type InputLayer = 0 | 1 | 2 | 3
export type GroupLayer = 0 | 1 | 2 | 3
/** The display's pages: the eight keys beside it, and SCENES' VIEW. */
export type Page = 'home' | 'meters' | 'routing' | 'setup' | 'library' | 'effects' | 'mutegrp' | 'utility' | 'scenes' | 'monitor' | 'usb' | 'assign'
export const PAGES: Page[] = ['home', 'meters', 'routing', 'setup', 'library', 'effects', 'mutegrp', 'utility', 'scenes', 'monitor', 'usb', 'assign']

/** What an output jack plays (ROUTING): a bus, main L/R/C, a matrix, the monitor, or nothing. */
export const OUT_SOURCES = [
  'off',
  ...Array.from({ length: 16 }, (_, i) => `bus${i + 1}`),
  'mainL', 'mainR', 'mainC',
  ...Array.from({ length: 6 }, (_, i) => `mtx${i + 1}`),
  'monL', 'monR',
] as const
/** A channel's input (CONFIG / ROUTING); USBL/USBR: the USB recorder's player (aux 7/8, UM 5.17). */
export const IN_SOURCES = ['OFF', ...Array.from({ length: 32 }, (_, i) => `IN${i + 1}`), ...Array.from({ length: 6 }, (_, i) => `AUXIN${i + 1}`), 'USBL', 'USBR']

/** Where the oscillator plays (UM 7.10.3). */
export const OSC_DESTS = [...Array.from({ length: 16 }, (_, i) => `bus${i + 1}`), 'mainL', 'mainR', 'mainLR', 'mainC', ...Array.from({ length: 6 }, (_, i) => `mtx${i + 1}`)]
export const OSC_TYPES = ['SINE', 'PINK', 'WHITE'] as const
export type OscType = (typeof OSC_TYPES)[number]

/** What the USB recorder records, a side (UM 7.11.2; post fader). */
export const USB_SOURCES = OUT_SOURCES.filter((v) => v !== 'off')
/** Talkback destinations: mix bus 1-16, LR, M/C (UM 7.10.2). */
export const TALK_DESTS = 18

export const SCENE_SLOTS = 100
export const LIBRARY_SLOTS = 16

/** A saved scene: the mix (everything but the pages, scenes and library). */
export interface Scene {
  name: string
  /** X32State without ui, scenes, library (parsed again on recall). */
  snap: unknown
}

export interface Preset {
  name: string
  /** A strip's settings without its fader, mute, solo, source. */
  strip: unknown
}

/** A saved effect slot (LIBRARY effects tab). */
export interface FxPreset {
  name: string
  fx: unknown
}

/** A saved routing (LIBRARY routing tab). */
export interface RoutePreset {
  name: string
  routing: unknown
}

export interface X32State {
  version: 1
  strips: Strip[]
  buses: Bus[]
  main: Master
  mainC: Master
  matrices: Master[]
  dcas: Dca[]
  /** Mute groups 1-6 on. */
  muteGroups: boolean[]
  monitor: { phones: number; level: number; mono: boolean; dim: boolean }
  /** ROUTING: OUT 1-16 and AUX OUT 1-6 sources (OUT_SOURCES). */
  routing: { out: string[]; aux: string[] }
  fx: FxSlot[]
  /** SETUP / MONITOR: dim amount (dB) and the solo methods (UM 7.10.1). */
  setup: { dim: number; soloExclusive: boolean; soloFollowsSel: boolean; selFollowsSolo: boolean; soloAfl: boolean }
  /** Talkback A/B: on, destinations (TALK_DESTS each), buttons latch. */
  talk: { a: boolean; b: boolean; level: number; destA: boolean[]; destB: boolean[]; latch: boolean }
  /** MONITOR oscillator (UM 7.10.3): level dB, two frequencies, which one plays, type, destination. */
  osc: { on: boolean; level: number; f1: number; f2: number; alt: boolean; type: OscType; dest: string }
  /** USB recorder (UM 7.11): record source L/R, input trim dB, play the whole folder. */
  usb: { src: [string, string]; trim: number; folder: boolean }
  /** ASSIGN (UM 7.12): per set A/B/C, 4 knob and 8 button targets (targets.ts). */
  assign: { knobs: string[]; buttons: string[] }
  /** LIBRARY: effect and routing presets. */
  libFx: (FxPreset | null)[]
  libRoute: (RoutePreset | null)[]
  /** SCENES: 100 places (null: empty). */
  scenes: (Scene | null)[]
  /** LIBRARY: channel presets. */
  library: (Preset | null)[]
  ui: {
    /** CH 1-16, CH 17-32, AUX IN/USB FX RET, BUS MASTER. */
    inputLayer: InputLayer
    /** GROUP DCA 1-8, BUS 1-8, BUS 9-16, MATRIX 1-6 MAIN C. */
    groupLayer: GroupLayer
    /** 'ch1'…'ch32', 'aux1'…'aux8', 'fx1'…'fx8', 'bus1'…'bus16', 'main', 'mainc', 'mtx1'…'mtx6'. */
    selected: string
    /** Bus whose sends the input faders show (SENDS ON FADER), 0-15, or -1. */
    sendsOnFader: number
    /** BUS SENDS bank 0-3 (1-4, 5-8, 9-12, 13-16). */
    sendBank: number
    /** EQUALIZER band picked: 0 LOW … 3 HIGH (buses: 0-5). */
    eqBand: number
    page: Page
    /** Tab of the page (PAGE ◀ ▶). */
    tab: number
    /** Cursor row on list pages (LAYER ▲ ▼, encoder 1). */
    row: number
    /** EFFECTS: slot being edited, 0-7. */
    fxSlot: number
    /** SCENES: the scene picked, and the last one recalled (-1 none). */
    scene: number
    sceneLoaded: number
    /** ASSIGN set A/B/C. */
    assignSet: number
    /** SETUP scribble strip: the name edit pop-up (null: closed): cursor, character set, character picked. */
    nameEdit: { cursor: number; set: number; pick: number } | null
    /** SETUP scribble strip: the preset name the 4th encoder points at. */
    namePreset: number
  }
}

export const CHANNELS = 32
export const AUXES = 8
export const FX_RETURNS = 8
export const STRIPS = CHANNELS + AUXES + FX_RETURNS
export const BUSES = 16
export const MATRICES = 6
export const DCAS = 8
export const MUTE_GROUPS = 6

/** Strip id of index k: 'ch1'…'ch32', 'aux1'…'aux8', 'fx1'…'fx8'. */
export function stripId(k: number): string {
  if (k < CHANNELS) return `ch${k + 1}`
  if (k < CHANNELS + AUXES) return `aux${k - CHANNELS + 1}`
  return `fx${k - CHANNELS - AUXES + 1}`
}

/** Index of a strip id, or -1. */
export function stripIndex(id: string): number {
  const m = /^(ch|aux|fx)(\d+)$/.exec(id)
  if (!m) return -1
  const n = Number(m[2]) - 1
  const base = m[1] === 'ch' ? 0 : m[1] === 'aux' ? CHANNELS : CHANNELS + AUXES
  const size = m[1] === 'ch' ? CHANNELS : m[1] === 'aux' ? AUXES : FX_RETURNS
  return n >= 0 && n < size ? base + n : -1
}

/** "Ch01", "Aux3", "FX1L", "Bus05"… the console's default name of a strip or bus. */
export function defaultName(id: string): string {
  const n = Number(/\d+$/.exec(id)?.[0] ?? 0)
  const two = String(n).padStart(2, '0')
  if (id.startsWith('ch')) return `Ch${two}`
  if (id.startsWith('aux')) return n <= 6 ? `Aux${n}` : `USB${n - 6}`
  if (id.startsWith('fx')) return `FX${Math.ceil(n / 2)}${n % 2 ? 'L' : 'R'}`
  if (id.startsWith('bus')) return `MixBus${two}`
  if (id.startsWith('mtx')) return `Matrix${n}`
  if (id === 'main') return 'LR'
  if (id === 'mainc') return 'M/C'
  if (id.startsWith('dca')) return `DCA${n}`
  return id
}

// ---- factory ----

const band = (type: EqType, freq: number, q = 2): EqBand => ({ type, freq, gain: 0, q })
const channelEq = (): Eq => ({ on: true, bands: [band('LShv', 100), band('PEQ', 400), band('PEQ', 2000), band('HShv', 8000)] })
const busEq = (): Eq => ({ on: true, bands: [band('LShv', 80), band('PEQ', 200), band('PEQ', 600), band('PEQ', 2000), band('PEQ', 5000), band('HShv', 10000)] })
const gate = (): Gate => ({ on: false, mode: 'GATE', threshold: -80, range: 60, attack: 0.5, hold: 50, release: 200 })
const dyn = (): Dyn => ({ on: false, mode: 'COMP', threshold: 0, ratio: 3, knee: 2, attack: 10, hold: 10, release: 100, makeup: 0 })
const sends = (n: number): Send[] => Array.from({ length: n }, () => ({ level: OFF_DB, on: true }))
const flags = (n: number) => Array<boolean>(n).fill(false)

/** Factory input of a strip: CH n = IN n, AUX n = AUX IN n, aux 7/8 the USB player (UM 5.17), FX returns none. */
export const factorySource = (k: number): string =>
  k < CHANNELS ? `IN${k + 1}` : k < CHANNELS + 6 ? `AUXIN${k - CHANNELS + 1}` : k === CHANNELS + 6 ? 'USBL' : k === CHANNELS + 7 ? 'USBR' : 'OFF'

export function createStrip(k: number): Strip {
  return {
    name: '',
    color: k < CHANNELS ? 'BL' : k < CHANNELS + AUXES ? 'GN' : 'MG',
    source: factorySource(k),
    insert: 0,
    gain: 0,
    phantom: false,
    invert: false,
    lowCut: { on: false, freq: 80 },
    gate: gate(),
    eq: channelEq(),
    dyn: dyn(),
    sends: sends(BUSES),
    lr: true,
    pan: k >= CHANNELS + AUXES ? (k % 2 ? 100 : -100) : 0,
    mono: false,
    monoLevel: 0,
    fader: OFF_DB,
    mute: false,
    solo: false,
    dca: flags(DCAS),
    muteGroups: flags(MUTE_GROUPS),
  }
}

function createBus(): Bus {
  return { name: '', color: 'BL', insert: 0, eq: busEq(), dyn: dyn(), tap: 'post', lr: false, pan: 0, mono: false, monoLevel: 0, matrix: sends(MATRICES), fader: OFF_DB, mute: false, solo: false, dca: flags(DCAS), muteGroups: flags(MUTE_GROUPS) }
}

function createMaster(fader: number): Master {
  return { name: '', color: 'WH', eq: busEq(), dyn: dyn(), matrix: sends(MATRICES), pan: 0, fader, mute: false, solo: false }
}

/** Factory output patch: OUT 1-14 bus 1-14, OUT 15/16 main L/R, AUX OUT 1-6 bus 1-6 (UM p17). */
export const factoryOut = (): string[] => [...Array.from({ length: 14 }, (_, i) => `bus${i + 1}`), 'mainL', 'mainR']
export const factoryAux = (): string[] => Array.from({ length: 6 }, (_, i) => `bus${i + 1}`)

export function createX32State(): X32State {
  return {
    version: 1,
    strips: Array.from({ length: STRIPS }, (_, k) => createStrip(k)),
    buses: Array.from({ length: BUSES }, createBus),
    main: createMaster(OFF_DB),
    mainC: createMaster(OFF_DB),
    matrices: Array.from({ length: MATRICES }, () => createMaster(OFF_DB)),
    dcas: Array.from({ length: DCAS }, () => ({ name: '', color: 'WH' as ScribbleColor, fader: 0, mute: false })),
    muteGroups: flags(MUTE_GROUPS),
    monitor: { phones: 0, level: -20, mono: false, dim: false },
    routing: { out: factoryOut(), aux: factoryAux() },
    fx: createFx(),
    setup: { dim: -20, soloExclusive: false, soloFollowsSel: false, selFollowsSolo: false, soloAfl: false },
    talk: { a: false, b: false, level: 0, destA: flags(TALK_DESTS), destB: flags(TALK_DESTS), latch: true },
    osc: { on: false, level: -20, f1: 1000, f2: 100, alt: false, type: 'SINE', dest: 'mainLR' },
    usb: { src: ['mainL', 'mainR'], trim: 0, folder: false },
    assign: factoryAssign(),
    libFx: Array<FxPreset | null>(LIBRARY_SLOTS).fill(null),
    libRoute: Array<RoutePreset | null>(LIBRARY_SLOTS).fill(null),
    scenes: Array<Scene | null>(SCENE_SLOTS).fill(null),
    library: Array<Preset | null>(LIBRARY_SLOTS).fill(null),
    ui: { inputLayer: 0, groupLayer: 0, selected: 'ch1', sendsOnFader: -1, sendBank: 0, eqBand: 0, page: 'home', tab: 0, row: 0, fxSlot: 0, scene: 0, sceneLoaded: -1, assignSet: 0, nameEdit: null, namePreset: 0 },
  }
}

// ---- reading saved data ----

type Raw = Record<string, unknown>
const obj = (x: unknown): Raw => (x && typeof x === 'object' && !Array.isArray(x) ? (x as Raw) : {})
const arr = (x: unknown): unknown[] => (Array.isArray(x) ? x : [])
const num = (x: unknown, d: number, lo: number, hi: number) => (typeof x === 'number' && Number.isFinite(x) ? Math.min(hi, Math.max(lo, x)) : d)
const bool = (x: unknown, d: boolean) => (typeof x === 'boolean' ? x : d)
/** Scribble strip names: 12 characters (UM 7.5.5). */
export const NAME_LEN = 12
const str = (x: unknown, d: string, max = NAME_LEN) => (typeof x === 'string' ? x.slice(0, max) : d)
const pick = <T extends string>(x: unknown, list: readonly T[], d: T): T => (list.includes(x as T) ? (x as T) : d)
const int = (x: unknown, d: number, lo: number, hi: number) => Math.round(num(x, d, lo, hi))
const flagsOf = (x: unknown, d: boolean[]) => d.map((v, i) => bool(arr(x)[i], v))

function parseEq(x: unknown, d: Eq): Eq {
  const r = obj(x)
  return {
    on: bool(r.on, d.on),
    bands: d.bands.map((b, i) => {
      const s = obj(arr(r.bands)[i])
      return { type: pick(s.type, EQ_TYPES, b.type), freq: num(s.freq, b.freq, 20, 20000), gain: num(s.gain, b.gain, -15, 15), q: num(s.q, b.q, 0.3, 10) }
    }),
  }
}

function parseGate(x: unknown, d: Gate): Gate {
  const r = obj(x)
  return {
    on: bool(r.on, d.on),
    mode: pick(r.mode, ['GATE', 'DUCK', 'EXP'] as const, d.mode),
    threshold: num(r.threshold, d.threshold, -80, 0),
    range: num(r.range, d.range, 3, 60),
    attack: num(r.attack, d.attack, 0, 120),
    hold: num(r.hold, d.hold, 0.02, 2000),
    release: num(r.release, d.release, 5, 4000),
  }
}

function parseDyn(x: unknown, d: Dyn): Dyn {
  const r = obj(x)
  return {
    on: bool(r.on, d.on),
    mode: pick(r.mode, ['COMP', 'EXP'] as const, d.mode),
    threshold: num(r.threshold, d.threshold, -60, 0),
    ratio: int(r.ratio, d.ratio, 0, RATIOS.length - 1),
    knee: num(r.knee, d.knee, 0, 5),
    attack: num(r.attack, d.attack, 0, 120),
    hold: num(r.hold, d.hold, 0.02, 2000),
    release: num(r.release, d.release, 5, 4000),
    makeup: num(r.makeup, d.makeup, 0, 24),
  }
}

const parseSends = (x: unknown, d: Send[]): Send[] => d.map((s, i) => {
  const r = obj(arr(x)[i])
  return { level: num(r.level, s.level, OFF_DB, FADER_MAX), on: bool(r.on, s.on) }
})

const level = (x: unknown, d: number) => num(x, d, OFF_DB, FADER_MAX)
const color = (x: unknown, d: ScribbleColor) => pick(x, COLORS, d)

const insertOf = (x: unknown) => (typeof x === 'number' && x >= 5 && x <= 8 ? Math.round(x) : 0)

function parseFx(x: unknown, d: FxSlot[]): FxSlot[] {
  return d.map((f, i) => {
    const r = obj(arr(x)[i])
    const type = pick(r.type, FX_TYPES, f.type)
    const def = type === f.type ? f.params : defaultParams(type)
    return {
      type,
      params: def.map((v, k) => {
        const p = FX_DEFS[type].params[k]
        return p ? num(arr(r.params)[k], v, p.min, p.max) : 0
      }),
      source: int(r.source, f.source, 0, BUSES - 1),
    }
  })
}

const listOf = <T>(x: unknown, n: number, f: (r: Raw) => T | null): (T | null)[] =>
  Array.from({ length: n }, (_, i) => {
    const v = arr(x)[i]
    return v && typeof v === 'object' ? f(obj(v)) : null
  })

function parseStrip(x: unknown, d: Strip): Strip {
  const r = obj(x)
  const lc = obj(r.lowCut)
  return {
    name: str(r.name, d.name),
    color: color(r.color, d.color),
    source: pick(r.source, IN_SOURCES, d.source),
    insert: insertOf(r.insert),
    gain: num(r.gain, d.gain, GAIN_MIN, GAIN_MAX),
    phantom: bool(r.phantom, d.phantom),
    invert: bool(r.invert, d.invert),
    lowCut: { on: bool(lc.on, d.lowCut.on), freq: num(lc.freq, d.lowCut.freq, 20, 400) },
    gate: parseGate(r.gate, d.gate),
    eq: parseEq(r.eq, d.eq),
    dyn: parseDyn(r.dyn, d.dyn),
    sends: parseSends(r.sends, d.sends),
    lr: bool(r.lr, d.lr),
    pan: num(r.pan, d.pan, -100, 100),
    mono: bool(r.mono, d.mono),
    monoLevel: level(r.monoLevel, d.monoLevel),
    fader: level(r.fader, d.fader),
    mute: bool(r.mute, d.mute),
    solo: bool(r.solo, d.solo),
    dca: flagsOf(r.dca, d.dca),
    muteGroups: flagsOf(r.muteGroups, d.muteGroups),
  }
}

function parseBus(x: unknown, d: Bus): Bus {
  const r = obj(x)
  return {
    name: str(r.name, d.name),
    color: color(r.color, d.color),
    insert: insertOf(r.insert),
    eq: parseEq(r.eq, d.eq),
    dyn: parseDyn(r.dyn, d.dyn),
    tap: pick(r.tap, ['pre', 'post'] as const, d.tap),
    lr: bool(r.lr, d.lr),
    pan: num(r.pan, d.pan, -100, 100),
    mono: bool(r.mono, d.mono),
    monoLevel: level(r.monoLevel, d.monoLevel),
    matrix: parseSends(r.matrix, d.matrix),
    fader: level(r.fader, d.fader),
    mute: bool(r.mute, d.mute),
    solo: bool(r.solo, d.solo),
    dca: flagsOf(r.dca, d.dca),
    muteGroups: flagsOf(r.muteGroups, d.muteGroups),
  }
}

function parseMaster(x: unknown, d: Master): Master {
  const r = obj(x)
  return {
    name: str(r.name, d.name),
    color: color(r.color, d.color),
    eq: parseEq(r.eq, d.eq),
    dyn: parseDyn(r.dyn, d.dyn),
    matrix: parseSends(r.matrix, d.matrix),
    pan: num(r.pan, d.pan, -100, 100),
    fader: level(r.fader, d.fader),
    mute: bool(r.mute, d.mute),
    solo: bool(r.solo, d.solo),
  }
}

/** Selection ids the console knows. */
export function isSelectable(id: string): boolean {
  if (stripIndex(id) >= 0 || id === 'main' || id === 'mainc') return true
  const bus = /^bus(\d+)$/.exec(id)
  if (bus) return Number(bus[1]) >= 1 && Number(bus[1]) <= BUSES
  const mtx = /^mtx(\d+)$/.exec(id)
  return !!mtx && Number(mtx[1]) >= 1 && Number(mtx[1]) <= MATRICES
}

/** Reads saved data; anything missing or broken takes the factory value. */
export function parseX32State(raw: unknown): X32State {
  const f = createX32State()
  const r = obj(raw)
  if (r.version !== 1) return f
  const ui = obj(r.ui)
  const mon = obj(r.monitor)
  const rt = obj(r.routing)
  const su = obj(r.setup)
  const tk = obj(r.talk)
  const os = obj(r.osc)
  const us = obj(r.usb)
  const as = obj(r.assign)
  const ne = ui.nameEdit && typeof ui.nameEdit === 'object' ? obj(ui.nameEdit) : null
  // saves from before the USB recorder had aux 7/8 on OFF: they play the USB player now
  const strips = f.strips.map((d, k) => parseStrip(arr(r.strips)[k], d))
  if (!('usb' in r)) for (const k of [38, 39]) if (strips[k].source === 'OFF') strips[k].source = f.strips[k].source
  // saves from before the pages: screen 'meters' is the METERS page
  const page = ui.page ?? (ui.screen === 'meters' ? 'meters' : undefined)
  const sel = typeof ui.selected === 'string' && isSelectable(ui.selected) ? ui.selected : f.ui.selected
  return {
    version: 1,
    strips,
    buses: f.buses.map((d, k) => parseBus(arr(r.buses)[k], d)),
    main: parseMaster(r.main, f.main),
    mainC: parseMaster(r.mainC, f.mainC),
    matrices: f.matrices.map((d, k) => parseMaster(arr(r.matrices)[k], d)),
    dcas: f.dcas.map((d, k) => {
      const x = obj(arr(r.dcas)[k])
      return { name: str(x.name, d.name), color: color(x.color, d.color), fader: level(x.fader, d.fader), mute: bool(x.mute, d.mute) }
    }),
    muteGroups: flagsOf(r.muteGroups, f.muteGroups),
    monitor: { phones: level(mon.phones, f.monitor.phones), level: level(mon.level, f.monitor.level), mono: bool(mon.mono, f.monitor.mono), dim: bool(mon.dim, f.monitor.dim) },
    routing: {
      out: f.routing.out.map((v, i) => pick(arr(rt.out)[i], OUT_SOURCES as readonly string[], v)),
      aux: f.routing.aux.map((v, i) => pick(arr(rt.aux)[i], OUT_SOURCES as readonly string[], v)),
    },
    fx: parseFx(r.fx, f.fx),
    setup: {
      dim: num(su.dim, f.setup.dim, -40, 0),
      soloExclusive: bool(su.soloExclusive, f.setup.soloExclusive),
      soloFollowsSel: bool(su.soloFollowsSel, false),
      selFollowsSolo: bool(su.selFollowsSolo, false),
      soloAfl: bool(su.soloAfl, false),
    },
    talk: {
      a: bool(tk.a, false), b: bool(tk.b, false), level: num(tk.level, f.talk.level, OFF_DB, FADER_MAX),
      destA: flagsOf(tk.destA, f.talk.destA), destB: flagsOf(tk.destB, f.talk.destB), latch: bool(tk.latch, true),
    },
    osc: {
      on: bool(os.on, false), level: num(os.level, f.osc.level, OFF_DB, 0), f1: num(os.f1, f.osc.f1, 20, 20000), f2: num(os.f2, f.osc.f2, 20, 20000),
      alt: bool(os.alt, false), type: pick(os.type, OSC_TYPES, f.osc.type), dest: pick(os.dest, OSC_DESTS, f.osc.dest),
    },
    usb: {
      src: [pick(arr(us.src)[0], USB_SOURCES as readonly string[], 'mainL'), pick(arr(us.src)[1], USB_SOURCES as readonly string[], 'mainR')],
      trim: num(us.trim, 0, -18, 18),
      folder: bool(us.folder, false),
    },
    assign: {
      knobs: f.assign.knobs.map((v, i) => (typeof arr(as.knobs)[i] === 'string' ? pick(arr(as.knobs)[i], KNOB_TARGETS, 'none') : v)),
      buttons: f.assign.buttons.map((v, i) => (typeof arr(as.buttons)[i] === 'string' ? pick(arr(as.buttons)[i], BUTTON_TARGETS, 'none') : v)),
    },
    libFx: listOf(r.libFx, LIBRARY_SLOTS, (x) => ('fx' in x ? { name: str(x.name, '', 32), fx: x.fx } : null)),
    libRoute: listOf(r.libRoute, LIBRARY_SLOTS, (x) => ('routing' in x ? { name: str(x.name, '', 32), routing: x.routing } : null)),
    scenes: listOf(r.scenes, SCENE_SLOTS, (x) => ('snap' in x ? { name: str(x.name, '', 32), snap: x.snap } : null)),
    library: listOf(r.library, LIBRARY_SLOTS, (x) => ('strip' in x ? { name: str(x.name, '', 32), strip: x.strip } : null)),
    ui: {
      inputLayer: int(ui.inputLayer, f.ui.inputLayer, 0, 3) as InputLayer,
      groupLayer: int(ui.groupLayer, f.ui.groupLayer, 0, 3) as GroupLayer,
      selected: sel,
      sendsOnFader: int(ui.sendsOnFader, f.ui.sendsOnFader, -1, BUSES - 1),
      sendBank: int(ui.sendBank, f.ui.sendBank, 0, 3),
      eqBand: int(ui.eqBand, f.ui.eqBand, 0, 5),
      page: pick(page, PAGES, f.ui.page),
      tab: int(ui.tab, 0, 0, 9),
      row: int(ui.row, 0, 0, 99),
      fxSlot: int(ui.fxSlot, 0, 0, FX_SLOTS - 1),
      scene: int(ui.scene, 0, 0, SCENE_SLOTS - 1),
      sceneLoaded: int(ui.sceneLoaded, -1, -1, SCENE_SLOTS - 1),
      assignSet: int(ui.assignSet, 0, 0, 2),
      namePreset: int(ui.namePreset, 0, 0, 99),
      nameEdit: ne ? { cursor: int(ne.cursor, 0, 0, NAME_LEN), set: int(ne.set, 0, 0, 2), pick: int(ne.pick, 0, 0, 99) } : null,
    },
  }
}
