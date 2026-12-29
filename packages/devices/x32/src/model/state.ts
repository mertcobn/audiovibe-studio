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

import { createFx, defaultParams, FX_DEFS, FX_INSERT, FX_SLOTS, FX_TYPES, type FxSlot } from './fx'
import { factoryAssign, knownTarget } from './targets'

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

/** Key filter types of the gate and the compressor (UM 7.2.3/7.2.4 page 2): low cut, high cut, band pass Q. */
export const KEY_TYPES = ['LC6', 'LC12', 'HC6', 'HC12', '1.0', '2.0', '3.0', '5.0', '10.0'] as const
export type KeyType = (typeof KEY_TYPES)[number]

/** The side chain of a gate or compressor (2nd encoder layer): filter, key solo, key source. */
export interface Key {
  on: boolean
  /** Hz, 20-20000. */
  freq: number
  type: KeyType
  /** Key source: 'self', a strip id or a bus id (KEY_SRCS). */
  src: string
  /** The key goes to the solo bus. */
  solo: boolean
}

/** Gate types (UM 7.2.3: gate, ducker, three expanders). */
export const GATE_MODES = ['GATE', 'DUCK', 'EXP2', 'EXP3', 'EXP4'] as const

export interface Gate {
  on: boolean
  mode: (typeof GATE_MODES)[number]
  /** dB, −80…0. */
  threshold: number
  /** dB, 3…60. */
  range: number
  /** ms */
  attack: number
  hold: number
  release: number
  key: Key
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
  /** Parallel mix %, 0-100 (layer 2). */
  mix: number
  /** Level detection and envelope (pushes of encoders 3/4); AUTO times. */
  det: 'PEAK' | 'RMS'
  env: 'LIN' | 'LOG'
  auto: boolean
  /** Before ('pre') or after ('post') the EQ. */
  pos: 'pre' | 'post'
  key: Key
}

/** Insert point and delay of a strip or bus (HOME › config). */
export interface Delay {
  on: boolean
  /** ms, 0.3-500. */
  ms: number
}

/** Where a bus send is taken (X32 /ch/xx/mix/xx/type): IN/LC, before or after the EQ, before or after
 * the fader, or the bus as a subgroup (after the fader, at 0 dB). */
export const SEND_TAPS = ['in', 'preEq', 'postEq', 'pre', 'post', 'grp'] as const
export type SendTap = (typeof SEND_TAPS)[number]
export const SEND_TAP_NAMES: Record<SendTap, string> = { in: 'IN/LC', preEq: '<-EQ', postEq: 'EQ->', pre: 'Pre Fader', post: 'Post Fader', grp: 'Subgroup' }

export interface Send {
  /** dB, OFF_DB (−∞) … +10. */
  level: number
  on: boolean
  /** This channel's own tap (HOME › sends, layer 2); none: the bus's. */
  tap?: SendTap
  /** Into a linked bus pair: −100…+100 (kept on the pair's odd bus). */
  pan?: number
}

/** An input-side strip: channel 1-32, aux 1-8, FX return 1L-4R. */
export interface Strip {
  name: string
  color: ScribbleColor
  /** Input it plays (CONFIG / ROUTING): 'IN1'…'IN32', 'AUXIN1'…'AUXIN6' or 'OFF'. */
  source: string
  /** The effect inserted (FX 1-8; 1-4 only with source Insert), or 0 (off). */
  insert: number
  /** The insert the config tab's 6th encoder points at, connected when the insert turns on. */
  insertSlot: number
  /** Insert before the EQ ('pre') or after the compressor ('post'). */
  insertPos: 'pre' | 'post'
  /** Linked with the neighbouring channel (odd + even; model/link.ts). */
  link: boolean
  /** Channel delay (not an echo). */
  delay: Delay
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
  insertSlot: number
  insertPos: 'pre' | 'post'
  /** Linked with the neighbouring bus: a stereo bus, its sends have a pan. */
  link: boolean
  eq: Eq
  dyn: Dyn
  /** Where its channel sends are taken. */
  tap: SendTap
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
  /** SOLO on the DCA strip: its member channels go to the solo bus (PFL, or AFL with MONITOR › DCA AFL). */
  solo: boolean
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
  // direct outs (UM 7.4.2): channels, aux and FX returns
  ...Array.from({ length: 32 }, (_, i) => `ch${i + 1}`), ...Array.from({ length: 8 }, (_, i) => `aux${i + 1}`), ...Array.from({ length: 8 }, (_, i) => `fx${i + 1}`),
  'monL', 'monR',
] as const
/** A channel's input (CONFIG / ROUTING); USBL/USBR: the USB recorder's player (aux 7/8, UM 5.17). */
export const IN_SOURCES = ['OFF', ...Array.from({ length: 32 }, (_, i) => `IN${i + 1}`), ...Array.from({ length: 6 }, (_, i) => `AUXIN${i + 1}`), 'USBL', 'USBR', ...Array.from({ length: 32 }, (_, i) => `UIN${i + 1}`)]
const ids = (p: string, n: number) => Array.from({ length: n }, (_, i) => `${p}${i + 1}`)
/** What a User In slot can carry (X32 /config/userrout/in): local, AES50, card and aux inputs, talkback. */
export const USER_IN_CATS: [string, string[]][] = [
  ['Off', ['off']], ['Local In', ids('IN', 32)], ['AES50 A', ids('A', 48)], ['AES50 B', ids('B', 48)], ['Card', ids('C', 32)], ['Aux In', ids('AUXIN', 6)], ['Talkback', ['TBINT', 'TBEXT']],
]
/** A User Out slot takes the same and the console's outputs (/config/userrout/out). */
export const USER_OUT_CATS: [string, string[]][] = [...USER_IN_CATS, ['Outputs', ids('OUT', 16)], ['P16', ids('P16-', 16)], ['Aux Out', ids('AUXOUT', 6)], ['Monitor', ['monL', 'monR']]]
export const USER_INS = USER_IN_CATS.flatMap(([, l]) => l)
export const USER_OUTS = USER_OUT_CATS.flatMap(([, l]) => l)

/** Where the oscillator plays (UM 7.10.3). */
export const OSC_DESTS = [...Array.from({ length: 16 }, (_, i) => `bus${i + 1}`), 'mainL', 'mainR', 'mainLR', 'mainC', ...Array.from({ length: 6 }, (_, i) => `mtx${i + 1}`)]
export const OSC_TYPES = ['SINE', 'PINK', 'WHITE'] as const
export type OscType = (typeof OSC_TYPES)[number]

/** What the USB recorder records, a side (UM 7.11.2; post fader). */
export const USB_SOURCES = OUT_SOURCES.filter((v) => v !== 'off')
/** Talkback destinations: mix bus 1-16, LR, M/C (UM 7.10.2). */
export const TALK_DESTS = 18

export const SCENE_SLOTS = 100
export const CUE_SLOTS = 500
/** SETUP › config › Show Control: what SCENES VIEW opens and GO / PREV / NEXT walk. */
export const SHOW_CONTROLS = ['Cues', 'Scenes', 'Snippets'] as const
export type ShowControl = (typeof SHOW_CONTROLS)[number]
export const CUE_MIDI_TYPES = ['Off', 'Program Change', 'Control Change', 'Note'] as const
export const LIBRARY_SLOTS = 16

/** Monitor sources (UM 7.10.1, 6th encoder). */
export const MON_SOURCES = ['OFF', 'LR', 'LR+C/M', 'LR PFL', 'LR AFL', 'AUX 5/6', 'AUX 7/8'] as const
/** Output tap points (UM 7.4.2, 5th encoder; the console's IN/LC, <-EQ, EQ->, PRE and POST). +M: the
 * channel's mute mutes it too. */
export const OUT_TAPS = ['Input', 'Input+M', 'Pre EQ', 'Pre EQ+M', 'Post EQ', 'Post EQ+M', 'Pre Fader', 'Pre Fader+M', 'Post Fader'] as const
/** 8-channel blocks that feed the card and AES50 outputs (UM 7.4.5/7.4.6). */
export const OUT_BLOCKS = [
  'Local 1-8', 'Local 9-16', 'Local 17-24', 'Local 25-32',
  'AES50-A 1-8', 'AES50-A 9-16', 'AES50-A 17-24', 'AES50-A 25-32', 'AES50-A 33-40', 'AES50-A 41-48',
  'AES50-B 1-8', 'AES50-B 9-16', 'AES50-B 17-24', 'AES50-B 25-32', 'AES50-B 33-40', 'AES50-B 41-48',
  'Card 1-8', 'Card 9-16', 'Card 17-24', 'Card 25-32', 'Out 1-8', 'Out 9-16', 'P16 1-8', 'P16 9-16', 'Aux 1-6/Mon',
] as const
/** What feeds a block of four rear XLR outputs (UM 7.4.7). */
export const xlrBlocks = (b: number): string[] => [
  ...['Local', 'AES50-A', 'AES50-B', 'Card'].map((x) => `${x} ${b * 4 + 1}-${b * 4 + 4}`),
  ...[0, 16, 32].map((o) => `User ${o + b * 4 + 1}-${o + b * 4 + 4}`),
]
/** SETUP › remote (UM 7.5.3). */
export const REMOTE_PROTOCOLS = ['Mackie', 'HUI', 'Generic CC'] as const
export const MIDI_OPTIONS = ['MIDI In/Out', 'Card MIDI', 'USB In/Out', 'RTP', 'Scene Recall'] as const
/** SETUP › config, 1st encoder (UM 7.5.2 gives no list; names from the X32's preferences, TODO(verify) on a console). */
export const CONFIG_PREFS = ['Confirm Pop-ups', 'Confirm Overwrite', 'Confirm Scene Load', 'Select Follows Bank', 'Scene Advance', 'Safe Main Levels', 'Auto Select'] as const
/** SETUP › config, 4th encoder: link and pan preferences (X32 /config/linkcfg and /config/mono). */
export const LINK_PREFS = ['Delay + HA', 'EQ', 'Dynamics', 'Mute/Fader', 'Mono: LCR', 'Mono Link'] as const
/** METERS › rta, 1st encoder: the six check boxes (UM 7.3). */
export const RTA_OPTIONS = ['GEQ: RTA Source', 'GEQ: Post GEQ', 'GEQ: Spectrograph', 'EQ: Pre EQ', 'EQ: Spectrograph', 'Solo Priority'] as const
/** SETUP › card (UM 7.5.7). */
export const CARD_CONFIGS = ['32/32', '16/16', '32/8', '8/32', '8/8', '2/2'] as const
/** LIBRARY: what a channel preset and a routing preset recall (UM 7.6.1, 7.6.3). */
export const LIB_CH_SCOPE = ['Head Amp', 'Configuration', 'Gate', 'Compressor', 'Equalizer', 'Sends'] as const
export const LIB_ROUTE_SCOPE = ['Channel Inputs', 'Analog Out', 'Aux Out', 'P16 Out', 'Card Out', 'AES50 Out', 'XLR Out'] as const
/** SCENES › param safe (UM 7.13.4): four columns. */
export const PARAM_SAFE = [
  'In: HA', 'In: Config', 'In: EQ', 'In: Gate/Comp', 'In: Insert', 'In: Groups', 'In: Fader/Pan/Mute', 'In: Sends',
  'Bus: Sends', 'Bus: Config', 'Bus: EQ', 'Bus: Comp', 'Bus: Insert', 'Bus: Groups', 'Bus: Fader/Pan/Mute',
  'Console: Config', 'Console: Solo', 'Console: Routing', 'Console: Out Patch',
] as const
/** SCENES › chan safe (UM 7.13.5): every channel, bus, matrix, main, DCA and FX slot. */
export const CHAN_SAFE_IDS: string[] = [
  ...Array.from({ length: 32 }, (_, i) => `ch${i + 1}`),
  ...Array.from({ length: 8 }, (_, i) => `aux${i + 1}`),
  ...Array.from({ length: 8 }, (_, i) => `fx${i + 1}`),
  ...Array.from({ length: 16 }, (_, i) => `bus${i + 1}`),
  ...Array.from({ length: 6 }, (_, i) => `mtx${i + 1}`),
  'main', 'mainc',
  ...Array.from({ length: 8 }, (_, i) => `dca${i + 1}`),
  ...Array.from({ length: 8 }, (_, i) => `slot${i + 1}`),
]

/** A saved scene: the mix (everything but the pages, scenes and library). */
export interface Scene {
  name: string
  /** X32State without ui, scenes, library (parsed again on recall). */
  snap: unknown
}

/** A saved snippet (UM 7.13.3): the mix, and which parameters (PARAM_SAFE) of which channels (CHAN_SAFE_IDS) it recalls. */
export interface Snippet {
  name: string
  params: boolean[]
  chans: boolean[]
  snap: unknown
}

/** The MIDI event a cue sends when it is loaded (SCENES › midi): type 0 off, 1 program change, 2 control
 * change, 3 note; channel 1-16; number and value 0-127. */
export interface CueMidi {
  type: number
  ch: number
  p1: number
  p2: number
}

/** A cue (UM 7.13.1): its number (10327 = 103.2.7), the scene and the snippet it loads (-1: none). */
export interface Cue {
  num: number
  name: string
  skip: boolean
  scene: number
  bit: number
  midi: CueMidi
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
  /** Saves before 2 kept a monitor source nobody heard ('LR PFL'): it opens as LR AFL. */
  rev: number
  /** MONITOR (UM 7.10.1): source, trim dB, speaker delay. */
  monitor: { phones: number; level: number; mono: boolean; dim: boolean; source: string; trim: number; delay: Delay }
  /** ROUTING: OUT 1-16 and AUX OUT 1-6 sources (OUT_SOURCES), their tap points and OUT delays; P16, card,
   * AES50 patches (the site has no such outputs: kept, not heard); XLR out blocks. */
  routing: {
    out: string[]
    aux: string[]
    outTap: string[]
    auxTap: string[]
    outDelay: Delay[]
    p16: string[]
    p16Tap: string[]
    card: string[]
    aes50a: string[]
    aes50b: string[]
    xlr: string[]
    /** User routing (firmware 4): what User In 1-32 (USER_INS) and User Out 1-48 (USER_OUTS) carry. */
    userIn: string[]
    userOut: string[]
  }
  fx: FxSlot[]
  /** SETUP / MONITOR: dim amount (dB) and the solo methods (UM 7.10.1). */
  setup: {
    dim: number
    soloExclusive: boolean
    soloFollowsSel: boolean
    selFollowsSolo: boolean
    soloAfl: boolean
    busAfl: boolean
    dcaAfl: boolean
    masterFader: boolean
    /** SETUP › global: sample rate, brightness (0-100). */
    rate: '48K' | '44.1K'
    lcd: number
    led: number
    /** SETUP › remote (DAW control; the site has none). */
    remote: { on: boolean; protocol: string; port: string; midi: boolean[] }
    /** SETUP › network. */
    net: { ip: number[]; mask: number[]; gw: number[] }
    /** SETUP › card. */
    card: { port: 'USB' | 'FireWire'; config: string }
    /** SETUP › preamps check boxes. */
    preamp: { lock: boolean; split: boolean; remote: boolean }
    /** SETUP › scribble strip icons (1-74) by id. */
    icons: Record<string, number>
    /** SETUP › config preferences (CONFIG_PREFS, LINK_PREFS); SETUP › global clock, ms off the computer's. */
    prefs: boolean[]
    linkPrefs: boolean[]
    clockOffset: number
    showControl: ShowControl
    /** The gooseneck lamp (MONITOR › talk, 6th encoder): brightness %, on. */
    lamp: { level: number; on: boolean }
  }
  /** Talkback A/B: on, destinations (TALK_DESTS each), buttons latch. */
  talk: { a: boolean; b: boolean; level: number; destA: boolean[]; destB: boolean[]; latch: boolean; extA: boolean; extB: boolean; autoDim: boolean }
  /** MONITOR oscillator (UM 7.10.3): level dB, two frequencies, which one plays, type, destination. */
  osc: { on: boolean; level: number; f1: number; f2: number; alt: boolean; type: OscType; dest: string }
  /** METERS › rta (UM 7.3): check boxes (RTA_OPTIONS), spectrograph view, auto gain, gain dB, EQ overlay %, post EQ, source. */
  rta: { options: boolean[]; spectro: boolean; auto: boolean; gain: number; overlay: number; post: boolean; source: string }
  /** USB recorder (UM 7.11): record source L/R, input trim dB, play the whole folder. */
  usb: { src: [string, string]; trim: number; folder: boolean; tap: string[] }
  /** ASSIGN (UM 7.12): per set A/B/C, 4 knob and 8 button targets (targets.ts). */
  assign: { knobs: string[]; buttons: string[]; color: ScribbleColor[]; invert: boolean[] }
  /** LIBRARY: effect and routing presets. */
  libFx: (FxPreset | null)[]
  libRoute: (RoutePreset | null)[]
  /** SCENES: 100 places (null: empty). */
  scenes: (Scene | null)[]
  /** SCENES › home: scenes skipped by PREV/NEXT; param safe and chan safe (kept on a recall); MIDI. */
  sceneSkip: boolean[]
  /** SCENES › bits (UM 7.13.3). */
  snippets: (Snippet | null)[]
  /** The cue list, by number. */
  cues: Cue[]
  /** What the next saved snippet holds (PARAM_SAFE, CHAN_SAFE_IDS flags). */
  snipFilter: { params: boolean[]; chans: boolean[] }
  paramSafe: boolean[]
  chanSafe: boolean[]
  /** LIBRARY: what a channel / routing preset loads. */
  libScope: { ch: boolean[]; route: boolean[] }
  /** LIBRARY: channel presets. */
  library: (Preset | null)[]
  ui: {
    /** CH 1-16, CH 17-32, AUX IN/USB FX RET, BUS MASTER. */
    inputLayer: InputLayer
    /** GROUP DCA 1-8, BUS 1-8, BUS 9-16, MATRIX 1-6 MAIN C. */
    groupLayer: GroupLayer
    /** 'ch1'…'ch32', 'aux1'…'aux8', 'fx1'…'fx8', 'bus1'…'bus16', 'main', 'mainc', 'mtx1'…'mtx6'. */
    selected: string
    /** SENDS ON FADER: -1 off, -2 on (it follows the selected bus or input, banks.ts sendsOnFader); 0-15 from older saves: on. */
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
    /** The cue picked and the last one loaded (-1 none); the snippet picked. */
    cue: number
    cueLoaded: number
    snip: number
    /** ASSIGN set A/B/C. */
    assignSet: number
    /** SETUP scribble strip: the name edit pop-up (null: closed): cursor, character set, character picked. */
    nameEdit: { cursor: number; set: number; pick: number } | null
    /** SETUP scribble strip: the preset name the 4th encoder points at. */
    namePreset: number
    /** LAYER ▲▼ on pages with a second row of encoders (0, 1). */
    layer: number
    /** What an encoder points at before its push connects it (routing blocks, FX type, library slots…). */
    picks: number[]
    /** A YES/NO question on screen (PAGE ▶ YES, ◀ NO): what YES does. */
    confirm: string | null
    /** SETUP › global System: off after a shutdown, boot while it starts; locked: only HOME (held) works. */
    power: 'on' | 'off' | 'boot'
    locked: boolean
    /** What each ASSIGN MIDI command stands at, by its target ('mcc:1:7'), 0-127. */
    midi: Record<string, number>
    /** DAW REMOTE on the group section (UM p73): the MUTE row's layer, lamps and faders (0-1) the DAW sets. */
    daw: { on: boolean; layer: number; sof: boolean; select: boolean[]; solo: boolean[]; mute: boolean[]; rec: boolean[]; transport: boolean[]; fader: number[] }
  }
}

const dawSection = (): X32State['ui']['daw'] => ({ on: false, layer: 2, sof: false, select: flags(8), solo: flags(8), mute: flags(8), rec: flags(8), transport: flags(8), fader: Array<number>(8).fill(0) })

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

/** METERS › rta sources: the selected channel, the monitor, or a fixed channel, bus or main. */
export const RTA_SOURCES = ['Sel', 'Mon', ...Array.from({ length: 48 }, (_, k) => stripId(k)), ...Array.from({ length: BUSES }, (_, i) => `bus${i + 1}`), 'main', 'mainc', ...Array.from({ length: MATRICES }, (_, i) => `mtx${i + 1}`)]
/** Key sources of a gate or compressor: the channel itself, any channel, any bus. */
export const KEY_SRCS = ['self', ...Array.from({ length: 48 }, (_, k) => stripId(k)), ...Array.from({ length: BUSES }, (_, i) => `bus${i + 1}`)]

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
const key = (): Key => ({ on: false, freq: 1000, type: '3.0', src: 'self', solo: false })
const gate = (): Gate => ({ on: false, mode: 'GATE', threshold: -80, range: 60, attack: 0.5, hold: 50, release: 200, key: key() })
const dyn = (): Dyn => ({ on: false, mode: 'COMP', threshold: 0, ratio: 3, knee: 2, attack: 10, hold: 10, release: 100, makeup: 0, mix: 100, det: 'PEAK', env: 'LOG', auto: false, pos: 'post', key: key() })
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
    insertSlot: 5,
    insertPos: 'pre',
    link: false,
    delay: { on: false, ms: 0.3 },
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
  return { name: '', color: 'BL', insert: 0, insertSlot: 5, insertPos: 'pre', link: false, eq: busEq(), dyn: dyn(), tap: 'post', lr: false, pan: 0, mono: false, monoLevel: 0, matrix: sends(MATRICES), fader: OFF_DB, mute: false, solo: false, dca: flags(DCAS), muteGroups: flags(MUTE_GROUPS) }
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
    rev: 2,
    strips: Array.from({ length: STRIPS }, (_, k) => createStrip(k)),
    buses: Array.from({ length: BUSES }, createBus),
    main: createMaster(OFF_DB),
    mainC: createMaster(OFF_DB),
    matrices: Array.from({ length: MATRICES }, () => createMaster(OFF_DB)),
    dcas: Array.from({ length: DCAS }, () => ({ name: '', color: 'WH' as ScribbleColor, fader: 0, mute: false, solo: false })),
    muteGroups: flags(MUTE_GROUPS),
    monitor: { phones: 0, level: -20, mono: false, dim: false, source: 'LR AFL', trim: 0, delay: { on: false, ms: 0.3 } },
    routing: {
      out: factoryOut(),
      aux: factoryAux(),
      outTap: Array<string>(16).fill('Post Fader'),
      auxTap: Array<string>(6).fill('Post Fader'),
      outDelay: Array.from({ length: 16 }, () => ({ on: false, ms: 0.3 })),
      p16: Array<string>(16).fill('off'),
      p16Tap: Array<string>(16).fill('Post Fader'),
      card: OUT_BLOCKS.slice(0, 4),
      aes50a: [...OUT_BLOCKS.slice(0, 4), 'Out 1-8', 'Out 9-16'],
      aes50b: [...OUT_BLOCKS.slice(0, 4), 'Out 1-8', 'Out 9-16'],
      xlr: [0, 1, 2, 3].map((b) => xlrBlocks(b)[0]),
      // TODO(verify) the factory's user routing: straight through here
      userIn: Array.from({ length: 32 }, (_, i) => `IN${i + 1}`),
      userOut: Array.from({ length: 48 }, (_, i) => (i < 16 ? `OUT${i + 1}` : 'off')),
    },
    fx: createFx(),
    setup: {
      dim: -20, soloExclusive: false, soloFollowsSel: false, selFollowsSolo: false, soloAfl: false, busAfl: true, dcaAfl: true, masterFader: false,
      rate: '48K', lcd: 70, led: 70,
      remote: { on: false, protocol: 'Mackie', port: 'MIDI', midi: [true, false, false, false, false] },
      net: { ip: [192, 168, 0, 64], mask: [255, 255, 255, 0], gw: [192, 168, 0, 1] },
      card: { port: 'USB', config: '32/32' },
      preamp: { lock: false, split: false, remote: false },
      icons: {},
      prefs: [true, false, false, false, false, false, false],
      linkPrefs: [false, true, true, true, false, false],
      clockOffset: 0,
      showControl: 'Scenes',
      lamp: { level: 50, on: false },
    },
    talk: { a: false, b: false, level: 0, destA: flags(TALK_DESTS), destB: flags(TALK_DESTS), latch: true, extA: false, extB: false, autoDim: false },
    osc: { on: false, level: -20, f1: 1000, f2: 100, alt: false, type: 'SINE', dest: 'mainLR' },
    rta: { options: [false, false, false, false, false, false], spectro: false, auto: true, gain: 0, overlay: 50, post: true, source: 'Mon' },
    usb: { src: ['mainL', 'mainR'], trim: 0, folder: false, tap: ['Post Fader', 'Post Fader'] },
    assign: { ...factoryAssign(), color: ['YE', 'YE', 'YE'], invert: [false, false, false] },
    libFx: Array<FxPreset | null>(LIBRARY_SLOTS).fill(null),
    libRoute: Array<RoutePreset | null>(LIBRARY_SLOTS).fill(null),
    scenes: Array<Scene | null>(SCENE_SLOTS).fill(null),
    sceneSkip: flags(SCENE_SLOTS),
    snippets: Array.from({ length: SCENE_SLOTS }, () => null),
    cues: [],
    snipFilter: { params: flags(PARAM_SAFE.length), chans: flags(CHAN_SAFE_IDS.length) },
    paramSafe: flags(PARAM_SAFE.length),
    chanSafe: flags(CHAN_SAFE_IDS.length),
    libScope: { ch: LIB_CH_SCOPE.map(() => true), route: LIB_ROUTE_SCOPE.map(() => true) },
    library: Array<Preset | null>(LIBRARY_SLOTS).fill(null),
    ui: { inputLayer: 0, groupLayer: 0, selected: 'ch1', sendsOnFader: -1, sendBank: 0, eqBand: 0, page: 'home', tab: 0, row: 0, fxSlot: 0, scene: 0, sceneLoaded: -1, cue: 0, cueLoaded: -1, snip: 0, assignSet: 0, nameEdit: null, namePreset: 0, layer: 0, picks: [0, 0, 0, 0, 0, 0], confirm: null, power: 'on', locked: false, midi: {}, daw: dawSection() },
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
/** Scribble strip icons (UM 7.5.5; TODO(verify) the X32 has 74). */
export const ICONS = 74
const str = (x: unknown, d: string, max = NAME_LEN) => (typeof x === 'string' ? x.slice(0, max) : d)
const pick = <T extends string>(x: unknown, list: readonly T[], d: T): T => (list.includes(x as T) ? (x as T) : d)
const int = (x: unknown, d: number, lo: number, hi: number) => Math.round(num(x, d, lo, hi))
const flagsOf = (x: unknown, d: boolean[]) => d.map((v, i) => bool(arr(x)[i], v))

/** Settings without their own reader: every field of `d` takes the saved value of the same type
 * (arrays element by element, at d's length), anything else the factory value. */
export function fill<T>(d: T, x: unknown): T {
  if (Array.isArray(d)) return d.map((v, i) => fill(v, arr(x)[i])) as T
  if (d && typeof d === 'object') {
    const r = obj(x)
    return Object.fromEntries(Object.entries(d).map(([k, v]) => [k, fill(v, r[k])])) as T
  }
  if (typeof d === 'number') return (typeof x === 'number' && Number.isFinite(x) ? x : d) as T
  return (typeof x === typeof d ? x : d) as T
}

function parseKey(x: unknown, d: Key): Key {
  const r = obj(x)
  return { on: bool(r.on, d.on), freq: num(r.freq, d.freq, 20, 20000), type: pick(r.type, KEY_TYPES, d.type), src: typeof r.src === 'string' && KEY_SRCS.includes(r.src) ? r.src : d.src, solo: bool(r.solo, d.solo) }
}

const parseDelay = (x: unknown, d: Delay): Delay => ({ on: bool(obj(x).on, d.on), ms: num(obj(x).ms, d.ms, 0.3, 500) })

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
    // saves from before the three expanders: EXP is EXP3
    mode: pick(r.mode === 'EXP' ? 'EXP3' : r.mode, GATE_MODES, d.mode),
    threshold: num(r.threshold, d.threshold, -80, 0),
    range: num(r.range, d.range, 3, 60),
    attack: num(r.attack, d.attack, 0, 120),
    hold: num(r.hold, d.hold, 0.02, 2000),
    release: num(r.release, d.release, 5, 4000),
    key: parseKey(r.key, d.key),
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
    mix: num(r.mix, d.mix, 0, 100),
    det: pick(r.det, ['PEAK', 'RMS'] as const, d.det),
    env: pick(r.env, ['LIN', 'LOG'] as const, d.env),
    auto: bool(r.auto, d.auto),
    pos: pick(r.pos, ['pre', 'post'] as const, d.pos),
    key: parseKey(r.key, d.key),
  }
}

const parseSends = (x: unknown, d: Send[]): Send[] => d.map((s, i) => {
  const r = obj(arr(x)[i])
  const out: Send = { level: num(r.level, s.level, OFF_DB, FADER_MAX), on: bool(r.on, s.on) }
  if (SEND_TAPS.includes(r.tap as SendTap)) out.tap = r.tap as SendTap
  if (typeof r.pan === 'number') out.pan = num(r.pan, 0, -100, 100)
  return out
})

const level = (x: unknown, d: number) => num(x, d, OFF_DB, FADER_MAX)
const color = (x: unknown, d: ScribbleColor) => pick(x, COLORS, d)

const insertOf = (x: unknown) => (typeof x === 'number' && x >= 1 && x <= 8 ? Math.round(x) : 0)

function parseFx(x: unknown, d: FxSlot[]): FxSlot[] {
  return d.map((f, i) => {
    const r = obj(arr(x)[i])
    const type = pick(r.type, FX_TYPES, f.type)
    const def = type === f.type ? f.params : defaultParams(type)
    // a list of another length was saved before this type took the X32's own parameters (Dec 30, 2026): its factory values
    const raw = arr(r.params)
    const fits = raw.length === defaultParams(type).length
    return {
      type,
      params: def.map((v, k) => {
        const p = FX_DEFS[type].params[k]
        return p ? (fits ? num(raw[k], v, p.min, p.max) : defaultParams(type)[k]) : 0
      }),
      source: int(r.source, f.source, i < 4 ? FX_INSERT : 0, BUSES - 1),
      sourceR: int(r.sourceR, f.sourceR, 0, BUSES - 1),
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
    insertSlot: insertOf(r.insertSlot) || insertOf(r.insert) || d.insertSlot,
    insertPos: pick(r.insertPos, ['pre', 'post'] as const, d.insertPos),
    link: bool(r.link, d.link),
    delay: parseDelay(r.delay, d.delay),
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
    insertSlot: insertOf(r.insertSlot) || insertOf(r.insert) || d.insertSlot,
    insertPos: pick(r.insertPos, ['pre', 'post'] as const, d.insertPos),
    link: bool(r.link, d.link),
    eq: parseEq(r.eq, d.eq),
    dyn: parseDyn(r.dyn, d.dyn),
    tap: pick(r.tap, SEND_TAPS, d.tap),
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

function parseCues(raw: unknown): Cue[] {
  return arr(raw).map(obj).filter((x) => typeof x.num === 'number' && x.num >= 0 && x.num <= 99999).slice(0, CUE_SLOTS).map((x) => {
    const m = obj(x.midi)
    const slot = (v: unknown) => (typeof v === 'number' && v >= 0 && v < SCENE_SLOTS ? Math.round(v) : -1)
    return {
      num: Math.round(x.num as number), name: str(x.name, '', 32), skip: bool(x.skip, false), scene: slot(x.scene), bit: slot(x.bit),
      midi: { type: int(m.type, 0, 0, 3), ch: int(m.ch, 1, 1, 16), p1: int(m.p1, 0, 0, 127), p2: int(m.p2, 0, 0, 127) },
    }
  }).sort((a, b) => a.num - b.num)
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
  const cues = parseCues(r.cues)
  return {
    version: 1,
    rev: 2,
    strips,
    buses: f.buses.map((d, k) => parseBus(arr(r.buses)[k], d)),
    main: parseMaster(r.main, f.main),
    mainC: parseMaster(r.mainC, f.mainC),
    matrices: f.matrices.map((d, k) => parseMaster(arr(r.matrices)[k], d)),
    dcas: f.dcas.map((d, k) => {
      const x = obj(arr(r.dcas)[k])
      return { name: str(x.name, d.name), color: color(x.color, d.color), fader: level(x.fader, d.fader), mute: bool(x.mute, d.mute), solo: bool(x.solo, d.solo) }
    }),
    muteGroups: flagsOf(r.muteGroups, f.muteGroups),
    monitor: {
      phones: level(mon.phones, f.monitor.phones), level: level(mon.level, f.monitor.level), mono: bool(mon.mono, f.monitor.mono), dim: bool(mon.dim, f.monitor.dim),
      source: r.rev !== 2 && mon.source === 'LR PFL' ? 'LR AFL' : pick(mon.source, MON_SOURCES, 'LR AFL'), trim: num(mon.trim, 0, -20, 20), delay: parseDelay(mon.delay, f.monitor.delay),
    },
    routing: {
      out: f.routing.out.map((v, i) => pick(arr(rt.out)[i], OUT_SOURCES as readonly string[], v)),
      aux: f.routing.aux.map((v, i) => pick(arr(rt.aux)[i], OUT_SOURCES as readonly string[], v)),
      outTap: f.routing.outTap.map((v, i) => pick(arr(rt.outTap)[i], OUT_TAPS as readonly string[], v)),
      auxTap: f.routing.auxTap.map((v, i) => pick(arr(rt.auxTap)[i], OUT_TAPS as readonly string[], v)),
      outDelay: f.routing.outDelay.map((v, i) => parseDelay(arr(rt.outDelay)[i], v)),
      p16: f.routing.p16.map((v, i) => pick(arr(rt.p16)[i], OUT_SOURCES as readonly string[], v)),
      p16Tap: f.routing.p16Tap.map((v, i) => pick(arr(rt.p16Tap)[i], OUT_TAPS as readonly string[], v)),
      card: f.routing.card.map((v, i) => pick(arr(rt.card)[i], OUT_BLOCKS as readonly string[], v)),
      aes50a: f.routing.aes50a.map((v, i) => pick(arr(rt.aes50a)[i], OUT_BLOCKS as readonly string[], v)),
      aes50b: f.routing.aes50b.map((v, i) => pick(arr(rt.aes50b)[i], OUT_BLOCKS as readonly string[], v)),
      xlr: f.routing.xlr.map((v, i) => pick(arr(rt.xlr)[i], xlrBlocks(i), v)),
      userIn: f.routing.userIn.map((v, i) => pick(arr(rt.userIn)[i], USER_INS, v)),
      userOut: f.routing.userOut.map((v, i) => pick(arr(rt.userOut)[i], USER_OUTS, v)),
    },
    fx: parseFx(r.fx, f.fx),
    setup: {
      ...fill(f.setup, su),
      // saves from before the preferences worked start at the factory's
      prefs: r.rev === 2 ? flagsOf(su.prefs, f.setup.prefs) : f.setup.prefs,
      rate: pick(su.rate, ['48K', '44.1K'] as const, '48K'),
      lamp: { level: num(obj(su.lamp).level, 50, 0, 100), on: bool(obj(su.lamp).on, false) },
      showControl: pick(su.showControl, SHOW_CONTROLS, 'Scenes'),
      lcd: num(su.lcd, f.setup.lcd, 0, 100),
      led: num(su.led, f.setup.led, 0, 100),
      card: { port: pick(obj(su.card).port, ['USB', 'FireWire'] as const, 'USB'), config: pick(obj(su.card).config, CARD_CONFIGS, '32/32') },
      icons: Object.fromEntries(Object.entries(obj(su.icons)).filter(([k, v]) => typeof v === 'number' && v >= 1 && v <= ICONS && (isSelectable(k) || /^dca[1-8]$/.test(k))).map(([k, v]) => [k, Math.round(v as number)])),
      dim: num(su.dim, f.setup.dim, -40, 0),
      soloExclusive: bool(su.soloExclusive, f.setup.soloExclusive),
      soloFollowsSel: bool(su.soloFollowsSel, false),
      selFollowsSolo: bool(su.selFollowsSolo, false),
      soloAfl: bool(su.soloAfl, false),
    },
    talk: {
      a: bool(tk.a, false), b: bool(tk.b, false), level: num(tk.level, f.talk.level, OFF_DB, FADER_MAX),
      destA: flagsOf(tk.destA, f.talk.destA), destB: flagsOf(tk.destB, f.talk.destB), latch: bool(tk.latch, true),
      extA: bool(tk.extA, false), extB: bool(tk.extB, false), autoDim: bool(tk.autoDim, false),
    },
    rta: { ...fill(f.rta, r.rta), gain: num(obj(r.rta).gain, 0, 0, 30), overlay: num(obj(r.rta).overlay, 50, 0, 100), source: pick(obj(r.rta).source, RTA_SOURCES, 'Mon') },
    osc: {
      on: bool(os.on, false), level: num(os.level, f.osc.level, OFF_DB, 0), f1: num(os.f1, f.osc.f1, 20, 20000), f2: num(os.f2, f.osc.f2, 20, 20000),
      alt: bool(os.alt, false), type: pick(os.type, OSC_TYPES, f.osc.type), dest: pick(os.dest, OSC_DESTS, f.osc.dest),
    },
    usb: {
      src: [pick(arr(us.src)[0], USB_SOURCES as readonly string[], 'mainL'), pick(arr(us.src)[1], USB_SOURCES as readonly string[], 'mainR')],
      trim: num(us.trim, 0, -18, 18),
      folder: bool(us.folder, false),
      tap: f.usb.tap.map((v, i) => pick(arr(us.tap)[i], OUT_TAPS as readonly string[], v)),
    },
    assign: {
      knobs: f.assign.knobs.map((v, i) => (typeof arr(as.knobs)[i] === 'string' ? knownTarget(arr(as.knobs)[i] as string, true) : v)),
      buttons: f.assign.buttons.map((v, i) => (typeof arr(as.buttons)[i] === 'string' ? knownTarget(arr(as.buttons)[i] as string, false) : v)),
      color: f.assign.color.map((v, i) => color(arr(as.color)[i], v)),
      invert: flagsOf(as.invert, f.assign.invert),
    },
    libFx: listOf(r.libFx, LIBRARY_SLOTS, (x) => ('fx' in x ? { name: str(x.name, '', 32), fx: x.fx } : null)),
    libRoute: listOf(r.libRoute, LIBRARY_SLOTS, (x) => ('routing' in x ? { name: str(x.name, '', 32), routing: x.routing } : null)),
    scenes: listOf(r.scenes, SCENE_SLOTS, (x) => ('snap' in x ? { name: str(x.name, '', 32), snap: x.snap } : null)),
    sceneSkip: flagsOf(r.sceneSkip, f.sceneSkip),
    snippets: listOf(r.snippets, SCENE_SLOTS, (x) => ('snap' in x ? { name: str(x.name, '', 32), params: flagsOf(x.params, f.snipFilter.params), chans: flagsOf(x.chans, f.snipFilter.chans), snap: x.snap } : null)),
    cues,
    snipFilter: { params: flagsOf(obj(r.snipFilter).params, f.snipFilter.params), chans: flagsOf(obj(r.snipFilter).chans, f.snipFilter.chans) },
    paramSafe: flagsOf(r.paramSafe, f.paramSafe),
    chanSafe: flagsOf(r.chanSafe, f.chanSafe),
    libScope: { ch: flagsOf(obj(r.libScope).ch, f.libScope.ch), route: flagsOf(obj(r.libScope).route, f.libScope.route) },
    library: listOf(r.library, LIBRARY_SLOTS, (x) => ('strip' in x ? { name: str(x.name, '', 32), strip: x.strip } : null)),
    ui: {
      inputLayer: int(ui.inputLayer, f.ui.inputLayer, 0, 3) as InputLayer,
      groupLayer: int(ui.groupLayer, f.ui.groupLayer, 0, 3) as GroupLayer,
      selected: sel,
      sendsOnFader: int(ui.sendsOnFader, f.ui.sendsOnFader, -2, BUSES - 1),
      sendBank: int(ui.sendBank, f.ui.sendBank, 0, 3),
      eqBand: int(ui.eqBand, f.ui.eqBand, 0, 5),
      page: pick(page, PAGES, f.ui.page),
      tab: int(ui.tab, 0, 0, 9),
      row: int(ui.row, 0, 0, 99),
      fxSlot: int(ui.fxSlot, 0, 0, FX_SLOTS - 1),
      scene: int(ui.scene, 0, 0, SCENE_SLOTS - 1),
      sceneLoaded: int(ui.sceneLoaded, -1, -1, SCENE_SLOTS - 1),
      cue: int(ui.cue, 0, 0, Math.max(0, cues.length - 1)),
      cueLoaded: int(ui.cueLoaded, -1, -1, cues.length - 1),
      snip: int(ui.snip, 0, 0, SCENE_SLOTS - 1),
      assignSet: int(ui.assignSet, 0, 0, 2),
      namePreset: int(ui.namePreset, 0, 0, 99),
      layer: int(ui.layer, 0, 0, 10),
      picks: f.ui.picks.map((v, i) => int(arr(ui.picks)[i], v, 0, 999)),
      confirm: null,
      power: 'on',
      locked: false,
      midi: {},
      daw: f.ui.daw,
      nameEdit: ne ? { cursor: int(ne.cursor, 0, 0, NAME_LEN), set: int(ne.set, 0, 0, 2), pick: int(ne.pick, 0, 0, 99) } : null,
    },
  }
}
