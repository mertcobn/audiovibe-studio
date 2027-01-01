// The PM7's saved settings (spec 2026-12-25-pm7-rpio622-design.md): plain JSON in the project's
// deviceState. Structure and sizes from the RIVAGE PM Operation Manual (OM) and the CSD-R7 data sheet.
// `parsePm7State` repairs broken or partial saves and clamps numbers, so a damaged project always opens.
// Later stages add their own parts (scenes, plug-ins, monitor, screens); a new field needs no new version.

import { repairCards } from './twin'
import { createIo, repairIo, type IoState } from './ioState'
import { createRack, repairRack, type RackState } from './rackState'
import { createDante, repairDante, type DanteState } from './dante'
import type { LoadFile, UsbFile } from './files'

export const VERSION = 1
/** OM p.312. */
export const SCENES_MAX = 1000
export const CHANNELS = 120
export const MIXES = 60
export const MATRICES = 24
export const DCAS = 24
export const MUTE_GROUPS = 12
/** Outputs of the HY144-D in HY slot 2; those of the Rio OUTPUTs are the first 16 for each of UNIT ID 1-4. */
export const DANTE_OUTS = 144
/** Outputs of eight RPio622s on TWINLANe (model/patch.ts RACK_OUTS). */
export const RACK_OUT_PORTS = 8 * 24
/** An I/O rack on the TWINLANe network as SYSTEM CONFIG shows it: its power switches and +48V MASTER. */
export interface IoRack { unit: number; psuA: boolean; psuB: boolean; v48: boolean }
/** Channel colours (OM p.159), in the order of the NAME window. */
export const COLOR_NAMES = ['BLUE', 'ORANGE', 'YELLOW', 'PURPLE', 'CYAN', 'MAGENTA', 'RED', 'GREEN', 'LTGREEN', 'WHITE', 'OFF'] as const
/** The kinds of library (OM p.93). */
export const LIBRARY_KINDS = ['ch-in', 'ch-out', 'eq', 'dyn', 'name-ch', 'name-mix', 'name-mtx', 'dca', 'mute', 'setup', 'overlay', 'plug', 'geq', 'peq'] as const
/** Tabs of the PATCH screen with a grid. */
export const PATCH_TABS = ['in', 'out', 'direct', 'port', 'rec'] as const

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

/** Insert, direct out and delay points of a channel, in the order of the signal (OM p.209-215); outputs have DYNA for DYN1. */
export const INSERT_POINTS = ['PRE FILTER', 'PRE EQ', 'PRE DYN1', 'PRE DYN2', 'PRE FADER', 'POST ON'] as const
export const OUT_INSERT_POINTS = ['PRE FILTER', 'PRE EQ', 'PRE DYNA', 'PRE DELAY', 'PRE FADER', 'POST ON'] as const
export const DIRECT_POINTS = ['PRE FILTER', 'PRE EQ', 'PRE DYN1', 'PRE DYN2', 'PRE FADER', 'POST FADER', 'POST ON'] as const
export const DELAY_POINTS = ['PRE HPF', 'PRE EQ', 'PRE DYN1', 'PRE DYN2', 'PRE FADER', 'POST FADER'] as const
/** TO STEREO send point of a MIX (OM p.228). */
export const ST_POINTS = ['PRE FILTER', 'PRE EQ', 'PRE DYNA', 'PRE DELAY', 'PRE FADER', 'POST FADER'] as const
/** MONITOR and CUE (OM p.164, p.172-173, p.177, p.186). */
export const MONITOR_MODES = ['LR+C DOWNMIX', 'MONO', 'LCR'] as const
export const IN_CUE_POINTS = ['PFL PRE FILTER', 'PFL PRE FADER', 'AFL', 'POST PAN'] as const
export const DCA_CUE_POINTS = ['PRE PAN', 'POST PAN'] as const
export const OUT_CUE_POINTS = ['PFL', 'AFL'] as const
export const CUE_MODES = ['STEREO', 'MONO'] as const
export const PHONES_POINTS = ['PRE DELAY', 'POST DELAY'] as const
export const OSC_MODES = ['SINE WAVE', 'SINE WAVE 2CH', 'PINK NOISE', 'BURST NOISE'] as const
/** Bits of a FOLLOW setting: FAD, ON, DCA. */
export const FOLLOW = { fad: 1, on: 2, dca: 4 } as const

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
  /** KEY IN SOURCE: 'SELF PRE EQ', 'SELF POST EQ', a strip ('ch 5': its signal after the EQ) or an input port ('OMNI 2'). */
  keySrc: string
  /** KEY IN FILTER: '' none, HPF, BPF, LPF. */
  keyFilter: string
  keyQ: number
  keyFreq: number
}

/** Sends as columns (120 channels × 84 buses): far smaller to save than one object per send. */
export interface Sends {
  level: number[]
  on: boolean[]
  pre: boolean[]
  /** Per bus pair: pan / balance into a stereo bus (its left knob, OM p.222), −63…+63. */
  pan: number[]
  /** FOLLOW of a channel's send, whatever its send point (OM p.219): bits of FOLLOW. */
  follow: number[]
  /** Send point while PRE is on: 0 PRE FILTER … 4 PRE FADER, and while it is off: 0 POST FADER, 1 POST ON (OM p.142-144). */
  prePoint: number[]
  postPoint: number[]
}

export interface Delay {
  on: boolean
  /** ms, 0…1000 */
  ms: number
  /** Input channels: where it sits in the signal (DELAY_POINTS). */
  point: string
}

/** The other set of the A/B switches of EQ and DYNAMICS 1, 2 (OM p.199, p.203), as JSON; '' as from the factory. */
export interface Banks {
  /** Bank B is in use. */
  b: boolean[]
  other: string[]
}

/** What every channel strip, input or output, has. */
export interface Strip {
  name: string
  /** Channel colour name (COLOR_NAMES). */
  color: string
  /** Channel icon as the NAME window calls it (ui/icons.ts). */
  icon: string
  hpf: Filter
  lpf: Filter
  eq: Eq
  dyn: Dynamics[]
  delay: Delay
  /** [ON] of INSERT 1 and 2. */
  insert: boolean[]
  insertPoint: string[]
  banks: Banks
  fader: number
  on: boolean
  /** −63…+63; balance on a stereo strip. */
  pan: number
  dca: boolean[]
  muteGroups: boolean[]
  recallSafe: boolean
  muteSafe: boolean
  soloSafe: boolean
  isolate: boolean
}

/** LCR mode of TO STEREO (OM p.226-227): one switch for STEREO A and B, CSR 0…100 %. */
export interface Lcr { on: boolean; send: boolean; csr: number }

export interface Channel extends Strip {
  /** Analog gain, +48V and SILK belong to the head amp in use; the panel shares them with the RPio622 / Rio. */
  gain: number
  phantom: boolean
  silk: { on: boolean; color: 'BLUE' | 'RED'; texture: number }
  /** Gain compensation. */
  gc: boolean
  /** The analog gain when GC was turned on: what the network keeps (OM p.25). */
  gcGain: number
  dgain: number
  invert: boolean
  toStereo: boolean[]
  lcr: Lcr
  /** DIRECT OUT; its ports are those of `patch` that play 'dout n'. */
  direct: { on: boolean; level: number; point: string; follow: number }
  /** MIX 1-60, then MATRIX 1-24. */
  sends: Sends
}

/** MIX: sends into MATRIX 1-24 and STEREO A, B. */
export interface MixBus extends Strip {
  toStereo: boolean[]
  /** TO STEREO send point (ST_POINTS). */
  stPoint: string
  lcr: Lcr
  sends: Sends
}

/** STEREO A, B: sends into MATRIX 1-24. `mono`: both sides carry L + R (OM p.33, STEREO B as LCR centre). */
export interface StereoBus extends Strip {
  mono: boolean
  sends: Sends
}

export type SendKind = 'mix' | 'mtx'
export const METER_IN = ['PRE HPF', 'PRE FADER', 'POST ON'] as const
export const METER_OUT = ['PRE EQ', 'PRE FADER', 'POST ON'] as const
export const DELAY_SCALES = ['meter', 'feet', 'sample', 'msec', 'frame'] as const
export const FRAME_RATES = ['30', '29.97', '25', '30D', '29.97D', '24'] as const
export const BANKS = ['in1', 'in2', 'mix', 'mtx', 'dca', 'c1', 'c2'] as const
export type Bank = (typeof BANKS)[number]
/** What a bay is set to; all of it is what [HOME] keeps (OM p.71). */
export interface BayView {
  bank: string
  /** Layer Select [A]-[F]: 0…5. */
  layer: number
  view: string
  /** The bank of 12 send buses the OVERVIEW shows ([MIX]/[MATRIX], [1-12]…). */
  sendKind: string
  sendBank: number
  selected: string
}
export interface Bay extends BayView {
  /** Channel strip encoder function shown now: an index of `ui.encoders`. */
  enc: number
  sof: boolean
  /** The channel selected last on each layer (seven banks × six layers), 0…11. */
  last: number[]
  home: BayView
}

/** PREFERENCES (OM p.354-357), by the words of their lists. */
export const PREF_LISTS = {
  cueSelTo: ['INPUT', 'OUTPUT', 'INPUT / OUTPUT'], bayLink: ['NONE', 'L+R', 'L+C', 'C+R', 'L+C+R'], cueL: ['A', 'B', 'A+B'], cueC: ['A', 'B', 'A+B'], cueR: ['A', 'B', 'A+B'], cueMode: ['BAY', 'CH'],
  touchSense: ['1', '2', '3', '4', '5'], rollBays: ['1', '2'], fn: ['NONE', 'INPUT A/B', 'ISOLATE', 'ALTERNATE CUE', 'ENCODER PARAM'], onMute: ['OVERRIDE', 'CHANNEL OFF'],
  gainL: ['ANALOG GAIN', 'DIGITAL GAIN'], gainC: ['ANALOG GAIN', 'DIGITAL GAIN'], gainR: ['ANALOG GAIN', 'DIGITAL GAIN'], sofShows: ['FADER LEVEL', 'SEND PAN', 'SEND LEVEL'],
  mouse: ['1', '2', '3', '4', '5'], keyboard: ['ENGLISH', 'JAPANESE', 'GERMAN', 'FRENCH', 'ITALIAN', 'SPANISH'],
} as const
// TODO(verify) factory settings: those of the manual's pictures; [CUE]-[SEL] LINK off, as nothing says a cue selects
const PREFS = {
  cueSelTo: 'INPUT / OUTPUT', bayLink: 'NONE', cueL: 'A', cueC: 'A', cueR: 'A+B', cueMode: 'CH',
  /** SEL LINK (model/selLink.ts): screen and [SEL] keys of bays L and C, keys of L and C, of C and R, the external screen. */
  selScrL: true, selScrC: true, selLC: true, selCR: true, selExt: true,
  cueSelL: false, cueSelC: false, cueSelR: false,
  autoIn: false, autoOut: false, useTouch: true, touchSense: '2', bankSelIn: true, bankSelOut: true, bankSelCustom: false, rollBays: '2', fn: 'ENCODER PARAM', panelAssist: true, nominal: true, onMute: 'OVERRIDE',
  gainL: 'ANALOG GAIN', gainC: 'ANALOG GAIN', gainR: 'ANALOG GAIN', sofShows: 'FADER LEVEL', store: true, update: true, recall: true, patchChange: false, patchSteal: false, errDigital: true, errMidi: true, errDante: true,
  mouse: '3', keyboard: 'ENGLISH',
}
export type Prefs = typeof PREFS
const bright = (): Pm7State['bright'] => ({ contrast: 0.5, name: 1, color: 1, panel: 1, screen: 1, lamp: 1 })

/** A stored scene: the mix as its differences from the factory mix (model/scenes.ts). `num`: 100 = scene 1.00. */
export interface Scene extends SceneSet {
  num: number
  title: string
  protect: boolean
  data: string
  /** When it was stored, ms. */
  time: number
}
/** A scene with nothing set. */
export const newScene = (num: number, title: string, data = '{}'): Scene => ({ num, title, protect: false, data, time: 0, ...sceneSet() })

/** An event of the EVENT LIST (model/events.ts): what sets it off and what it does. */
export interface ShowEvent { trig: string; what: string }

/** Switches of FOCUS, RECALL SAFE or GLOBAL PASTE as text (model/filters.ts): strips, their parameters, BUS / OTHERS, PLUG-IN / GEQ; '' as they start. */
export interface Filters { on: string; rows: string; bus: string; racks: string }
/** What a scene carries beside the mix (CURRENT SETTING, OM p.321-328): comment, Focus, Fade with its strips (0 and 1, '' none), GPI OUT of CS 1-8 and DSP 1-8 ('-', 'T' trigger, 'Y' tally), PLAYBACK LINK with the file and the seconds until it starts. */
export interface SceneSet { comment: string; focusOn: boolean; focus: Filters; fadeOn: boolean; fade: number; fadeTo: string; gpiOn: boolean; gpi: string; playOn: boolean; song: string; offset: number }
const filters = (): Filters => ({ on: '', rows: '', bus: '', racks: '' })
export const sceneSet = (): SceneSet => ({ comment: '', focusOn: false, focus: filters(), fadeOn: false, fade: 0, fadeTo: '', gpiOn: false, gpi: '----------------', playOn: false, song: '', offset: 0 })

/** A preset of a library (model/library.ts). */
export interface LibItem { no: number; title: string; type: string; data: string }

export interface Pm7Ui {
  /** Bays L, C, R. */
  bays: Bay[]
  /** Selected Channel section: SENDS bus bank, EQ [5-8], page of each dynamics display. */
  sendKind: string
  sendBank: number
  eqHigh: boolean
  dynPage: number[]
  /** SENDS ON FADER destination and SELECTED SEND: 'mix n' or 'mtx n'. */
  sendTo: string
  /** The five functions of the channel strip encoders (factory: OM p.364). */
  encoders: string[]
  /** The parameter the screen encoders of the OVERVIEW and the TOUCH AND TURN knob turn. */
  touch: string
  /** The window of a touched knob that is no strip's ('' a strip's), the screen it was touched on, and what the parts parted by SEL LINK have selected (model/selLink.ts). */
  touchIn: string; touchBay: number; sels: string[]
  /** DCA ROLL-OUT (OM p.234): the DCA (-1 none), the bay of its fader, first member shown. */
  rollout: { dca: number; bay: number; first: number }
  /** An open popup window ('' none; ui/Popups.tsx), the bay it is on, and the scene number it is about. */
  popup: string
  popupBay: number; /** Slots whose TWINLANe assignment waits for APPLY. */ ioDraft: string
  /** HY SLOT2 windows (model/dante.ts): DEVICE SELECT's page, row and what it mounts; DANTE SETUP's ID and SECONDARY PORT waiting for APPLY; the DANTE PATCH grid. */
  dt: { tab: string; pick: number; unit: number; label: string; ins: number; outs: number; id: number; sec: string; top: number; left: number; row: number; col: number; /** The patch as it was before the diagonal button. */ cont: string; sort: string }
  /** SAVE/LOAD (model/files.ts): what is asked of the drive ('<n> save|ALL|name|comment', '<n> load'…), and the window's choices. */
  file: string; fs: { tab: string; data: string; name: string; comment: string; field: string; row: number; sort: string; load: LoadFile | null; src: number; to: number; multi: boolean; checks: number[]; direct: boolean; /** The open directory; the text of the keyboard windows; the file COPY took. */ dir: string; text: string; clip: { name: string; comment: string; type: string } | null }
  popupNum: number
  udkBank: number
  /** What is open on top of the window: a list ('list …'), a question or a chooser (model/screen.ts). */
  sub: string
  /** Text typed into it. */
  entry: string
  /** The knob each screen encoder turns: which of those over it, in SELECTED CHANNEL VIEW and in a window. */
  picks: number[]
  winPicks: number[]
  /** Meter area: INPUT, OUTPUT or IN/OUT; METERING POINT of inputs and outputs; PEAK HOLD (OM p.190-192). */
  meters: string
  meterIn: string
  meterOut: string
  peakHold: boolean
  /** DELAY SCALE and its frame rate (OM p.217). */
  delayScale: string
  frameRate: string
  /** SHOW GRAPH of the EQ window (OM p.199). */
  graph: { eq: boolean; rta: boolean; peak: boolean; hold: boolean; ballistics: boolean; slow: boolean }
  /** The DCA and mute group shown by DCA/MUTE ASSIGN, and SET BY SEL. */
  assign: { dca: number; mute: number; bySel: boolean }
  /** [COPY] buffers of the windows: EQ, dynamics, delay ('' empty). */
  buffers: { eq: string; dyn: string; delay: string }
  /** PARAMETER COPY and SET: ranges of channels and of buses to copy to, 0-based, both ends in. */
  copy: { ch: number[]; bus: number[] }
  /**
   * PATCH: per tab (PATCH_TABS) the crosspoint of its two knobs and the first row and column shown; SHOW PORT; the patch as it was
   * before a continuous patch ('' none going on); DISPLAY MODE of PORT-PORT. `nameTop`: first row of the NAME columns.
   */
  patch: { row: number[]; col: number[]; top: number[]; left: number[]; show: string; cont: string; mode: string; nameTop: number[] }
  /** The keyboard window: cursor, SHIFT LOCK, its clipboard. */
  kbd: { caret: number; shift: boolean; clip: string }
  hideIcons: boolean
  /** The temporary link ('ch 1|ch 5'), and the windows of CH JOB: the chosen strips, the one copied from or moved to, the step, the page. */
  temp: string
  job: { picks: string; from: string; step: string; page: number; out: boolean; bySel: boolean; mtx: boolean }
  /** A question over all else, 'TITLE|text|the button OK stands for, its | as ~' ('' none), and the text the keyboard window edits. */
  over: string
  edit: string
  /** The preset number on a library's knob; the group of a port window; tabs of OSCILLATOR and pages of CUE SETTINGS. */
  lib: number
  port: number
  oscTab: number
  cueTop: number[]
  /** Templates of the NAME window that were saved over the factory ones: 'icon|n' → name. */
  templates: Record<string, string>
  /** ALTERNATE FUNCTION is on; what USER DEFINED keys remember (udk.ts), by bank and key. */
  alt: boolean
  marks: string[]
  /** The console is locked (OM p.399). */
  locked: boolean
  /**
   * SETUP windows: bank shown of USER DEFINED, the words chosen in its window; bay and layer (0-5 L1, L2, C1 …, 6 MASTER), fader and
   * clipboard of CUSTOM FADER BANK; block of twelve and bus of SEND POINT (INPUT, OUTPUT); buses shown by BUS SETUP.
   */
  setup: { udkTab: number; pick: string; fbay: number; flayer: number; ffader: number; fclip: string; spTop: number[]; spTo: string[]; busTab: number; date: Clock; dev: string; init: boolean[]; calib: boolean[]; test: boolean[]; pass: string[]; passAt: number
    /** MAINTENANCE: PORT TRIM's component and card; FADER CALIB's tab (0 MOTOR DRIVE, 1 POSITIONING) and step (-1 waiting, 0 running, 1-4 the positions, 5 done), TOUCH CALIB's cross (-1 waiting, 0-3, 4 done); the SYSTEM LOG's first row. */
    trimComp: string; trimCard: string; cal: number[]; logTop: number }
  /**
   * SCENE LIST and its windows: view, sort column and direction; MULTI SELECT with its first scene; scene the window is about (-1 CURRENT SETTING);
   * opened categories of the grids, first row and column shown; the chosen cell of OVERLAY.
   */
  sc: { tab: string; sort: string; down: boolean; multi: boolean; from: number; at: number; open: string; row: number; col: number; rackTab: number; cell: string
    /** SCENE STORE window: what it does, the two texts, the one the keyboard writes into, WITH OVERLAY APPLIED, what it closes back to. */
    does: string; title: string; comment: string; field: string; overlay: boolean; back: string
    /** Windows with CANCEL: what they started from. FADE: page of strips, SET BY SEL. */
    draft: string; fadePage: number; bySel: boolean
    /** GLOBAL PASTE: its switches, the scenes ('100|200'), SELECT MODE, the scene on the knob. */
    paste: Filters; to: string; many: string; pick: number }
  /** MIDI/GPI pages: the lines chosen, the window of a program, the port of FADER START; the bank received last (MSB, LSB). `gpo`: model/gpo.ts. */
  midi: { row: number; no: number; cc: number; scene: boolean; direct: boolean; pick: number; port: number; bySel: boolean; bank: number[] }
  gpo: number[]
  /** EVENT LIST: the chosen event, the one recalled last and when, UNDO; the time code where it was started (`since`, ms), the last frame looked at; what its windows hold. */
  ev: { at: number; last: number; lastAt: number; follow: boolean; capture: boolean; undo: string; play: boolean; tc: number; since: number; seen: number; draft: string; field: number }
  /**
   * RACK&REC and the INSERT windows: first of the plug-ins and of the GEQs shown; the unit and the GEQ half chosen, the side of a DUAL one; tab, type and
   * version chosen in the mount window, where it will go, and what for (model/rack.ts Target); group of knobs on the encoders, ASSIST; the page a window closes back
   * to; FADER ASSIGN of the GEQ window (−1 none); what CUE A and B hear of the rack ('plug 0 1', '' nothing); clipboards; taps of TAP TEMPO, ms.
   */
  rk: { top: number; insTop: number; geqTop: number; at: number; gat: number; side: number; tab: string; pick: string; ver: string; place: number; to: string; group: number; assist: boolean; back: string; faders: number; cue: string[]; clip: string; geqClip: string; auTop: number; auSel: number; taps: number[]; links: number; h3: number; typed: string; zoom: number; eqZoom: number }
  /** Faders under way to a recalled scene (OM p.326): strip, from, to; when it began and how long it takes, ms. */
  fading: { list: [string, number, number][]; at: number; ms: number }
}

/** USB RECORDER (OM p.299-306); its songs and its transport are in recorder.ts. `gain`: RECORDER INPUT and PLAYBACK OUT. `titles`: the list shows SONG TITLE, not FILE NAME. `follow`: NOW PLAYING. `cmd`: '<number> <what>', the last thing asked of the transport or the list. */
export interface RecorderSet { gain: [number, number]; single: boolean; repeat: boolean; titles: boolean; follow: boolean; format: string; rate: string; cmd: string }

export interface Pm7State {
  version: number
  channels: Channel[]
  mixes: MixBus[]
  matrices: Strip[]
  stereos: StereoBus[]
  dcas: { name: string; color: string; icon: string; fader: number; on: boolean; recallSafe: boolean; isolate: boolean }[]
  /** Mute groups that are muting now. */
  muteGroups: boolean[]
  muteNames: string[]
  /** MUTE GROUP DIMMER LEVEL (OM p.236): what a muted group still lets through, dB. */
  muteDimmer: number[]
  /** BUS SETUP per pair, MIX 1-60 then MATRIX 1-24 (OM p.141). FIXED: MIX pairs only. */
  buses: { stereo: boolean[]; fixed: boolean[]; panLink: boolean[]
    /** MIX MINUS of a pair, and the OWNER channel of every bus, whose own voice it leaves out ('' none). */
    minus: boolean[]; owner: string[]
    /** Input channel pairs (Pairing, OM p.96-97): each channel's partner (-1 none), odd/even or even/odd neighbours; the lower one is L.
     * `chGang` by the pair's L channel: GANG on GAIN/SILK (OM p.195), A.GAIN and D.GAIN move together keeping their difference. */
    chMate: number[]; chGang: boolean[] }
  /**
   * PATCH. `inputs` and `inputsB`: port of each channel's INPUT A and B ('' = none, as from the factory:
   * System Setup Guide p.37). `useB`: the channel plays INPUT B. `outputs`: what OUTPUT_JACKS play ('' = nothing).
   * `dante`: what the Dante outputs play, `twin`: those of the racks M1-M8. `rec`: the USB recorder's L and R. Names: model/patch.ts.
   */
  patch: { inputs: string[]; inputsB: string[]; useB: boolean[]; outputs: string[]; dante: string[]; twin: string[]; rec: string[] }
  /** The RPio622s found on TWINLANe (the panel's switched-on ones). Not in scenes. */
  racks: IoRack[]
  /** M1-M8 set to an RPio622 by RACK SELECT while no rack is there (offline setting, OM p.112). */
  offRacks: number[]
  /** Those of `offRacks` that are RPio222. */
  off222: number[]
  /** The cards chosen in racks set offline ('V2:RY3') and in CS1's MY slots, by slot; none where it is blank (twin.ts). */
  offCards: Record<string, string>
  /** The racks on the Dante network of HY SLOT2 (the panel's switched-on Rios): UNIT ID and model. Not in scenes. */
  online: { unit: number; model: string }[]
  /** HY SLOT2: the DEVICE RACK, the DANTE PATCH and DANTE SETUP (model/dante.ts). Not in scenes. */
  dante: DanteState
  /** SAVE/LOAD: the files saved to or loaded from the USB flash drive (model/files.ts). Not in scenes. */
  usbFiles: UsbFile[]
  /** SYSTEM LOG (OM p.393-394): when (ms), FATAL / WARNING / CAUTION / INFO, what. Not in scenes. */
  log: { at: number; type: string; text: string }[]
  /** PORT-PORT (OM p.160): destination → the input port or bridge channel it plays. Not in scenes. */
  portToPort: Record<string, string>
  /** Settings of the ports themselves (model/ioState.ts). */
  io: IoState
  /** The selected strip: 'ch n', 'mix n', 'mtx n', 'st a', 'st b' (1-based). */
  selected: string
  ui: Pm7Ui
  /** Channels whose mute group is defeated with their [ON] key (OM p.237), by strip name. */
  override: Record<string, boolean>
  /**
   * CUE keys (model/cue.ts), in the order ch, mix, mtx, st, dca. `dest`: 1 CUE A, 2 CUE B, 3 both.
   * `mix`: MIX CUE instead of LAST CUE.
   */
  cue: { on: boolean[]; dest: number[]; mix: boolean[]; level: number[]; out: boolean[]
    /** KEY IN CUE: 'ch 3|0' hears the key-in signal of its DYNAMICS 1 on CUE A ('' off). */
    key: string
    /** Of CUE A and B (OM p.172-173): cue points and trims, FOLLOW PAN, UNITY, CUE OUT MODE, the EQ of the output. */
    inPoint: string[]; followPan: boolean[]; inTrim: number[]; dcaPoint: string[]; dcaTrim: number[]; unity: boolean[]; outPoint: string[]; outTrim: number[]
    outMode: string[]; eq: Eq[]; insert: boolean[]
    /** SOLO mode (OM p.175). */
    solo: boolean }
  /** MONITOR A, B: fader and output (strips of the MATRIX bank), and the UTILITY knobs, 0…1 of their travel. */
  monitor: { fader: number[]; on: boolean[]; knob: number[]; talkback: boolean; talkbackLevel: number; talkback48: boolean; dimmer: boolean
    /** On the front edge (OM p.72): PHONES A, B [LEVEL] and BRIGHTNESS, 0…1 of their travel, and the jack the headphones are in. */
    phones: number[]; plug: number; light: number
    /** DIMMER LEVEL, DIMMER ON CUE, DIMMER ON TALKBACK (OM p.164), dB. */
    dimLevel: number; dimCue: number; dimTalk: number
    delay: { on: boolean; ms: number }[]; interrupt: boolean[]; outMode: string[]; center: boolean[]; eq: Eq[]; insert: boolean[]; link: boolean[]
    /** DEFINE 1-8 of MONITOR SOURCE SELECT, up to eight sources each ('ch n', 'mix n', 'mtx n', 'st a l', 'tb', 'din n'), and the one MONITOR A and B play (OM p.163-166). */
    defines: string[][]; source: number[]
    /** DIRECT IN 1-16 (OM p.166): input port and the side it is heard on. */
    directIn: { port: string; side: string }[] }
  /** PHONES A, B (OM p.186): where they take the monitor and the cue, and CENTER CH. */
  phones: { mon: string; cue: string; center: boolean; insert: boolean }[]
  /** OSCILLATOR (OM p.177-180): level, frequency and filters; `to`: strips and monitor sides it plays into. `level`, `freq`: odd and even channels. */
  osc: { on: boolean; mode: string; level: number[]; freq: number[]; hpf: { on: boolean; freq: number }; lpf: { on: boolean; freq: number }; width: number; interval: number; to: Record<string, boolean> }
  /** TALKBACK (OM p.181-184): the jack's Ø, gain and HPF, a second input from any port, the talk groups, DIM LEVEL FOR BUSES, TALKBACK OUT. */
  talk: { invert: boolean; gain: number; hpf: { on: boolean; freq: number }
    input: { port: string; on: boolean; phantom: boolean; invert: boolean; gain: number; gc: boolean; silk: { on: boolean; color: string; texture: number }; hpf: { on: boolean; freq: number } }
    group: number; groups: Record<string, boolean>[]; dimBus: number; out: boolean }
  /** RTA window (OM p.187): signals A and B, which of them it shows, CUE OVERRIDE. */
  rta: { src: string[]; show: string; cue: string }
  /** CUSTOM banks: per bay two banks of six layers of twelve strip names ('' none), and the two master faders. */
  custom: string[][][]
  masters: string[]
  scenes: Scene[]
  /**
   * SCENE MEMORY: `cur` recalled or stored last (0 = 0.00, the factory mix), `sel` the number shown. `live`: in PREVIEW
   * the mix that keeps sounding ('' = not in PREVIEW). `undo`: what [UNDO] puts back.
   */
  scene: { cur: number; sel: number; title: string; live: string; set: SceneSet; /** What the UNDO of DELETE and DUPLICATE puts back: 'number|scene' as it was. */ back: string; undo: { kind: string; num: number; cur: number; title: string; data: string } }
  /** EVENT LIST: DISABLE, MANUAL or ENABLE, the time code's source, rate and start or offset in frames. */
  events: { mode: string; source: string; rate: string; offset: number; comments: boolean; list: ShowEvent[] }
  /** RECALL SAFE: parameters and others; the strips' own switch is their `recallSafe`. */
  safe: Filters
  /** OVERLAY: `exclude`: strips left out; offsets by 'fader|<strip>' or 'send|<strip>|<bus index>', −20…+10 dB (OM p.341). */
  overlay: { on: boolean; edit: boolean; offsets: Record<string, number>; exclude: Record<string, boolean> }
  /** USER DEFINED keys and knobs by bank A-D: 'FUNCTION|PARAMETER' ('' NO ASSIGN; factory pages: OM p.364, p.366). */
  udk: { keys: string[][]; knobs: string[][] }
  /** BRIGHTNESS and the CONTRAST of the name displays, 0…1 (OM p.109). */
  bright: { contrast: number; name: number; color: number; panel: number; screen: number; lamp: number }
  prefs: Prefs
  /** SETUP screen: +48V MASTER, WORD CLOCK, DELAY COMPENSATION, banks A-D of PANEL SETTINGS (`banks`: what each holds). */
  setup: { phantom: boolean; clock: string; compIn: boolean; compBus: boolean; compOut: boolean; bank: number; banks: Pm7State['bright'][]
    sync: boolean[]; date: Clock; net: Net; dnet: Net; pass: string; remember: boolean
    /** MAINTENANCE: PORT TRIM by port ('in:OMNI 3', 'out:5' an output place), dB; the SYSTEM LOG's shown message types (FATAL, WARNING, CAUTION, INFO). */
    trim: Record<string, number>; logShow: boolean[]
    midi: { txCh: string; rxCh: string; pcTx: boolean; pcRx: boolean; pcEcho: boolean; ccTx: boolean; ccRx: boolean; ccEcho: boolean; echo: boolean; pcMode: string; omni: boolean; bankSel: boolean }
    /** GPI (OM p.381-384): what the ports do; `high`: POLARITY MODE. */
    gpi: { latch: boolean[]; inHigh: boolean[]; outHigh: boolean[]; in: string[]; out: string[] }
    /** MIDI assignments: scene by 'channel or bank|program', parameter by control number; FADER START: thresholds, mode and faders by GPI OUT port. */
    pc: Record<string, number>; cc: string[]; fstart: { up: number; down: number; mode: string[]; on: Record<string, boolean>[] } }
  /** Names of the custom fader banks: per bay CUSTOM 1 A-F, then CUSTOM 2. */
  customNames: string[]
  /** CH LINK (model/links.ts): the group of each strip in the order of SELECTABLE (-1 none), and by group the parameters and buses that go along, as rows of 0 and 1 ('' all). */
  links: { of: number[]; params: string[]; buses: string[] }
  /** Plug-ins, GEQs and the Automixer (model/rackState.ts). */
  rack: RackState
  recorder: RecorderSet
  /** The libraries, by kind (LIBRARY_KINDS), each in the order of its numbers. */
  libs: Record<string, LibItem[]>
  /** [COPY] buffer: the kind of strip and its parameters ('' empty). */
  clip: string
}

/** The internal clock: format (0 M/D/Y, 1 D/M/Y, 2 Y/M/D), and how far it is set from the computer's own, ms. */
export interface Clock { order: number; h12: boolean; offset: number }
const clock = (): Clock => ({ order: 2, h12: true, offset: 0 })
export interface Net { dhcp: boolean; ip: number[]; mask: number[]; gw: number[] }
// TODO(verify) the factory addresses: the numbers of the picture (OM p.131)
const net = (...ip: number[]): Net => ({ dhcp: false, ip, mask: [255, 255, 0, 0], gw: [0, 0, 0, 0] })
export const MIDI_CH = Array.from({ length: 16 }, (_, i) => `CH${i + 1}`)

const times = <T>(n: number, f: (i: number) => T): T[] => Array.from({ length: n }, (_, i) => f(i))

/**
 * What a dynamics type starts from. GATE and COMP260: every untouched channel on the front photo's screens and on
 * the pictures of OM p.99, 203, 204 shows these. TODO(verify) the other types and the output EQ: no picture has them.
 */
export function dynHome(type: string): Pick<Dynamics, 'threshold' | 'ratio' | 'attack' | 'release' | 'hold' | 'range' | 'gain' | 'knee' | 'freq' | 'q'> {
  const own = type === 'GATE' || type === 'DUCKING' ? { threshold: -26, range: -56, attack: 0, hold: 2.54, release: 323 }
    : type === 'COMP260' ? { threshold: 0, ratio: 8, attack: 3.148, release: 290.6 } : {}
  return { threshold: -20, ratio: 2, attack: 30, release: 250, hold: 10, range: -40, gain: 0, knee: 2, freq: 2000, q: 1, ...own }
}
const dynamics = (type: string): Dynamics => ({
  on: false, type, ...dynHome(type),
  keySrc: 'SELF POST EQ', keyFilter: '', keyQ: 0.7, keyFreq: 12500,
})
const band = (freq: number): EqBand => ({ freq, gain: 0, q: 1.4, bypass: false })
/** Input: as the screen of the product photo and OM p.99, 198 show it. */
const INPUT_EQ = [125, 355, 3550, 6300]
const OUTPUT_EQ = [63, 125, 250, 500, 1000, 2000, 4000, 8000]

const flatEq = (): Eq => ({ on: true, type: 'PRECISE', bands: OUTPUT_EQ.map(band), lowShelf: false, highShelf: false })
// TODO(verify) the factory POST point of the buses, which have no FOLLOW: with POST FADER their [ON] would not mute the send
const sends = (n: number, post = 0): Sends => ({ level: times(n, () => OFF_DB), on: times(n, () => true), pre: times(n, () => false), pan: times(n / 2, () => 0),
  // both SENDS pictures of a console with factory names have FOLLOW [ON] lit (OM p.219-220)
  follow: times(n, () => FOLLOW.on), prePoint: times(n, () => 4), postPoint: times(n, () => post) })
const lcr = (): Lcr => ({ on: false, send: true, csr: 50 })

function strip(name: string, input: boolean): Strip {
  return {
    name,
    // the pictures of a console with factory names (OM p.156-158): blue inputs with a microphone, orange buses, yellow DCAs
    color: input ? 'BLUE' : 'ORANGE',
    icon: input ? 'Dynamic' : 'Blank',
    hpf: { on: false, freq: 80, slope: 18 },
    lpf: { on: false, freq: 16000, slope: 12 },
    eq: { on: true, type: 'PRECISE', bands: (input ? INPUT_EQ : OUTPUT_EQ).map(band), lowShelf: false, highShelf: false },
    dyn: input ? [dynamics('GATE'), dynamics('COMP260')] : [dynamics('COMP260')],
    delay: { on: false, ms: 0, point: 'PRE FADER' },
    insert: [false, false],
    insertPoint: ['PRE EQ', 'PRE EQ'],
    banks: { b: [false, false, false], other: ['', '', ''] },
    fader: input ? OFF_DB : 0,
    on: true,
    pan: 0,
    dca: times(DCAS, () => false),
    muteGroups: times(MUTE_GROUPS, () => false),
    recallSafe: false,
    muteSafe: false,
    soloSafe: false,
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
  gcGain: GAIN_MIN,
  dgain: 0,
  invert: false,
  toStereo: [true, false],
  lcr: lcr(),
  direct: { on: false, level: 0, point: 'PRE FILTER', follow: 0 },
  sends: sends(MIXES + MATRICES),
})

const view = (bay: number): BayView => ({ bank: 'in1', layer: bay, view: bay === 1 ? 'selected' : 'overview', sendKind: 'mix', sendBank: 0, selected: 'ch 1' })
export const CUES = CHANNELS + MIXES + MATRICES + 2 + DCAS

export function createPm7State(): Pm7State {
  const pairs = (MIXES + MATRICES) / 2
  return {
    version: VERSION,
    channels: times(CHANNELS, channel),
    mixes: times(MIXES, (i) => ({ ...strip(`MX${String(i + 1).padStart(2)}`, false), toStereo: [false, false], stPoint: 'POST FADER', lcr: lcr(), sends: sends(MATRICES, 1) })),
    matrices: times(MATRICES, (i) => strip(`MT${String(i + 1).padStart(2)}`, false)),
    stereos: ['ST A', 'ST B'].map((n) => ({ ...strip(n, false), mono: false, sends: sends(MATRICES, 1) })),
    dcas: times(DCAS, (i) => ({ name: `DCA${String(i + 1).padStart(2)}`, color: 'YELLOW', icon: 'Blank', fader: 0, on: true, recallSafe: false, isolate: false })),
    muteGroups: times(MUTE_GROUPS, () => false),
    muteNames: times(MUTE_GROUPS, (i) => `Mute${String(i + 1).padStart(2)}`),
    muteDimmer: times(MUTE_GROUPS, () => OFF_DB),
    buses: { stereo: times(pairs, () => false), fixed: times(pairs, () => false), panLink: times(pairs, () => false), minus: times(pairs, () => false), owner: times(pairs * 2, () => ''), chMate: times(CHANNELS, () => -1), chGang: times(CHANNELS, () => true) }, // TODO(verify) factory GANG
    patch: {
      inputs: times(CHANNELS, () => ''),
      inputsB: times(CHANNELS, () => ''),
      useB: times(CHANNELS, () => false),
      // OMNI OUT 1-8 and AES/EBU OUT 1/2 … 7/8 (layout.ts OUTPUT_JACKS)
      outputs: times(12, () => ''),
      dante: times(DANTE_OUTS, () => ''),
      twin: times(RACK_OUT_PORTS, () => ''),
      rec: ['', ''],
    },
    racks: [],
    offRacks: [],
    off222: [],
    offCards: {},
    online: [],
    dante: createDante(),
    usbFiles: [],
    log: [],
    portToPort: {},
    io: createIo(),
    links: { of: times(CHANNELS + MIXES + MATRICES + 2, () => -1), params: times(104, () => ''), buses: times(104, () => '') },
    rack: createRack(),
    recorder: { gain: [0, 0], single: false, repeat: false, titles: true, follow: false, format: 'WAV 16bit', rate: '48kHz', cmd: '' },
    libs: Object.fromEntries(LIBRARY_KINDS.map((k) => [k, []])),
    selected: 'ch 1',
    ui: {
      bays: times(3, (b) => ({ ...view(b), enc: 0, sof: false, last: times(BANKS.length * 6, () => 0), home: view(b) })),
      sendKind: 'mix', sendBank: 0, eqHigh: false, dynPage: [0, 0], sendTo: 'mix 1',
      encoders: ['ANALOG GAIN', 'HPF FREQUENCY', 'DYNAMICS1 THRESHOLD', 'DYNAMICS2 THRESHOLD', 'PAN/BALANCE'],
      touch: 'gain', touchIn: '', touchBay: 1, sels: times(4, () => 'ch 1'),
      rollout: { dca: -1, bay: 0, first: 0 },
      popup: '', ioDraft: '', popupBay: 1, popupNum: 0, udkBank: 0,
      sub: '', entry: '', picks: times(12, () => 0), winPicks: times(12, () => 0),
      meters: 'INPUT', meterIn: 'PRE HPF', meterOut: 'POST ON', peakHold: false,
      delayScale: 'msec', frameRate: '30',
      graph: { eq: true, rta: false, peak: false, hold: false, ballistics: false, slow: false },
      assign: { dca: 0, mute: 0, bySel: false }, buffers: { eq: '', dyn: '', delay: '' }, copy: { ch: [0, 0], bus: [0, 0] },
      patch: { row: [0, 0, 0, 0, 0], col: [0, 0, 0, 0, 0], top: [0, 0, 0, 0, 0], left: [0, 0, 0, 0, 0], show: 'A', cont: '', mode: 'HY1', nameTop: [0, 0, 0, 0, 0] },
      kbd: { caret: 0, shift: false, clip: '' }, dt: { tab: 'DEVICE LIST', pick: 0, unit: 1, label: '', ins: 64, outs: 64, id: 1, sec: 'DAISY CHAIN', top: 0, left: 0, row: 0, col: 0, cont: '', sort: 'id' }, file: '', fs: { tab: 'ALL', data: '', name: '', comment: '', field: 'name', row: 0, sort: 'name', load: null, src: 0, to: 1, multi: false, checks: [], direct: false, dir: '', text: '', clip: null }, hideIcons: false, temp: '', job: { picks: '', from: '', step: 'from', page: 0, out: false, bySel: true, mtx: false }, over: '', edit: '', lib: 1, port: 0, oscTab: 0, cueTop: [0, 0], templates: {}, alt: false, marks: times(48, () => ''), locked: false,
      setup: { udkTab: 0, pick: '', fbay: 0, flayer: 0, ffader: 0, fclip: '', spTop: [0, 0], spTo: ['mix 1', 'mtx 1'], busTab: 0, date: clock(), dev: 'CS1', init: times(4, () => true), calib: [true, true], test: times(8, () => false), pass: ['', ''], passAt: 0, trimComp: 'CS1', trimCard: 'CS1:OMNI', cal: [0, -1, -1], logTop: 0 },
      sc: { tab: 'comment', sort: 'no', down: false, multi: false, from: 0, at: -1, open: '', row: 0, col: 0, rackTab: 0, cell: 'fader|ch 1', does: 'store', title: '', comment: '', field: 'title', overlay: false, back: '', draft: '', fadePage: 0, bySel: true, paste: filters(), to: '', many: 'SINGLE', pick: 0 },
      rk: { top: 0, insTop: 0, geqTop: 0, at: 0, gat: 0, side: 0, tab: 'REVERB', pick: '', ver: 'STEREO', place: 0, to: '', group: 0, assist: false, back: 'rack/send', faders: -1, cue: ['', ''], clip: '', geqClip: '', auTop: 0, auSel: 0, taps: [], links: 0, h3: 0, typed: '', zoom: 3, eqZoom: 1 },
      midi: { row: 0, no: 0, cc: 0, scene: false, direct: false, pick: 0, port: 0, bySel: false, bank: [0, 0] }, gpo: times(8, () => 0),
      ev: { at: 0, last: -1, lastAt: 0, follow: false, capture: false, undo: '', play: false, tc: 0, since: 0, seen: -1, draft: '', field: 0 },
      fading: { list: [], at: 0, ms: 0 },
    },
    override: {},
    // factory cue points (OM p.171-172, the pictures): input PFL (PRE FADER), DCA PRE PAN, output AFL
    cue: { on: times(CUES, () => false), dest: times(CUES, () => 1), mix: [false, false], level: [0, 0], out: [true, true], key: '',
      inPoint: ['PFL PRE FADER', 'PFL PRE FADER'], followPan: [false, false], inTrim: [0, 0], dcaPoint: ['PRE PAN', 'PRE PAN'], dcaTrim: [0, 0], unity: [false, false], outPoint: ['AFL', 'AFL'], outTrim: [0, 0],
      outMode: ['STEREO', 'STEREO'], eq: times(2, flatEq), insert: [false, false], solo: false },
    // the pictures of p.162-164 stand at these levels. TODO(verify) MONITOR OUT MODE from the factory
    monitor: { fader: [0, 0], on: [true, true], knob: [0.7, 0.7], phones: [0.754, 0.754], plug: 0, light: 0, talkback: false, talkbackLevel: 0, talkback48: false, dimmer: false,
      dimLevel: -20, dimCue: -20, dimTalk: -20, delay: times(2, () => ({ on: false, ms: 0 })), interrupt: [true, true], outMode: ['LCR', 'LCR'], center: [true, true],
      eq: times(2, flatEq), insert: [false, false], link: [true, true],
      // TODO(verify) the factory DEFINEs: the OM prints none; as on the DM7, DEFINE 1 = STEREO A
      defines: times(8, (i) => (i ? [] : ['st a l', 'st a r'])).map((l) => times(8, (k) => l[k] ?? '')), source: [0, 0], directIn: times(16, () => ({ port: '', side: 'L' })) },
    phones: times(2, () => ({ mon: 'PRE DELAY', cue: 'PRE DELAY', center: true, insert: false })),
    // 1 kHz and 400 Hz: OM p.178. TODO(verify) level and burst from the factory; the picture shows -14.00
    osc: { on: false, mode: 'SINE WAVE', level: [-14, -14], freq: [1000, 400], hpf: { on: false, freq: 20 }, lpf: { on: false, freq: 20000 }, width: 0.5, interval: 1, to: {} },
    talk: { invert: false, gain: 0, hpf: { on: false, freq: 80 },
      input: { port: '', on: false, phantom: false, invert: false, gain: GAIN_MIN, gc: false, silk: { on: false, color: 'BLUE', texture: 0 }, hpf: { on: false, freq: 80 } },
      group: 0, groups: times(8, () => ({})), dimBus: -20, out: true },
    rta: { src: ['st a l', 'st a r'], show: 'A+B MIX', cue: 'OFF' },
    custom: times(3, () => times(2, () => times(72, () => ''))),
    masters: ['st a', 'st b'],
    scenes: [],
    // TODO(verify) what a factory-fresh console calls its scene
    scene: { cur: 0, sel: 0, title: 'Initial Data', live: '', set: sceneSet(), back: '', undo: { kind: '', num: 0, cur: 0, title: '', data: '' } },
    events: { mode: 'DISABLE', source: 'INTERNAL', rate: '30', offset: 0, comments: false, list: [] },
    safe: filters(),
    overlay: { on: false, edit: false, offsets: {}, exclude: {} },
    udk: {
      keys: times(4, () => times(12, () => '')),
      knobs: times(4, (b) => times(4, (i) => (b ? '' : ['BRIGHTNESS|NAME', 'BRIGHTNESS|SCREEN', 'BRIGHTNESS|PANEL', 'BRIGHTNESS|LAMP'][i]))),
    },
    bright: bright(),
    prefs: { ...PREFS },
    setup: { phantom: true, clock: '96 kHz', compIn: true, compBus: false, compOut: false, bank: 0, banks: times(4, bright),
      sync: times(9, () => true), date: clock(), net: net(192, 168, 0, 128), dnet: net(169, 254, 58, 234), pass: '', remember: false, trim: {}, logShow: [true, true, true, true],
      midi: { txCh: 'CH1', rxCh: 'CH1', pcTx: false, pcRx: false, pcEcho: false, ccTx: false, ccRx: false, ccEcho: false, echo: false, pcMode: 'SINGLE', omni: false, bankSel: true },
      gpi: { latch: times(8, () => true), inHigh: times(8, () => true), outHigh: times(8, () => false), in: times(8, () => ''), out: ['CUE ON', 'DCA ONLY', 'INPUT ONLY', 'OUTPUT ONLY'].flatMap((w) => [`CUE ACTIVE|${w}|A`, `CUE ACTIVE|${w}|B`]) },
      pc: {}, cc: times(120, () => ''), fstart: { up: -60, down: OFF_DB, mode: times(8, () => 'NO ASSIGN'), on: times(8, () => ({})) } },
    customNames: times(36, (i) => `Custom${Math.floor(i / 6) % 2 + 1}${'ABCDEF'[i % 6]}`),
    clip: '',
  }
}

// Repair: every value is taken from the saved data only when it has the factory value's type; numbers are
// clamped to the field's range (by its path from the strip down); arrays keep the factory length.
const RANGES: Record<string, [number, number]> = {
  gain: [GAIN_MIN, GAIN_MAX],
  gcGain: [GAIN_MIN, GAIN_MAX],
  dgain: [-96, 24],
  'silk.texture': [0, 10],
  'hpf.freq': [20, 2000],
  'lpf.freq': [20, 20000],
  'bands.freq': [20, 20000],
  'bands.gain': [-18, 18],
  'bands.q': [0.1, 16],
  'dyn.threshold': [-72, 0],
  'dyn.ratio': [1, 1000],
  'dyn.attack': [0, 120],
  // data list, DYNAMICS: the widest of the six types; model/params.ts has each type's own
  'dyn.release': [3.34, 42700],
  'dyn.hold': [0.02, 1960],
  'dyn.range': [-138, 0],
  'dyn.gain': [-20, 40],
  'dyn.knee': [0, 5],
  'dyn.freq': [20, 20000],
  'dyn.q': [0.1, 16],
  'dyn.keyQ': [0.1, 10],
  'dyn.keyFreq': [20, 20000],
  'direct.level': [OFF_DB, FADER_MAX],
  'direct.follow': [0, 7],
  'sends.follow': [0, 7],
  csr: [0, 100],
  muteDimmer: [OFF_DB, -3],
  picks: [0, 90], winPicks: [0, 90], mute: [0, MUTE_GROUPS], ch: [0, CHANNELS - 1], bus: [0, MIXES + MATRICES - 1],
  'delay.ms': [0, 1000],
  'sends.level': [OFF_DB, FADER_MAX],
  dimLevel: [OFF_DB, 0], dimCue: [OFF_DB, 0], dimTalk: [OFF_DB, 0], dimBus: [OFF_DB, 0],
  inTrim: [-20, 10], dcaTrim: [-20, 10], outTrim: [-20, 10], width: [0.1, 10], interval: [1, 30], group: [0, 7], ms: [0, 1000],
  'osc.level': [-96, 0], 'osc.freq': [20, 20000],
  fader: [OFF_DB, FADER_MAX],
  pan: [-63, 63],
  'sends.pan': [-63, 63],
  layer: [0, 5], sendBank: [0, 4], enc: [0, 4], last: [0, 11], udkBank: [0, 3], dynPage: [0, 1],
  dca: [-1, DCAS - 1], bay: [0, 2], popupBay: [0, 1], first: [0, 200], popupNum: [0, 99999],
  dest: [1, 3], level: [OFF_DB, FADER_MAX], knob: [0, 1], phones: [0, 1], plug: [0, 1], light: [0, 1], talkbackLevel: [0, 1], source: [0, 7],
  cur: [0, 99999], sel: [0, 99999], num: [0, 99999],
  row: [0, 1200], col: [0, 1200], top: [0, 1200], left: [0, 1200], nameTop: [0, 120], lib: [1, 200], port: [0, 60], oscTab: [0, 4], cueTop: [0, 9], caret: [0, 64],
  contrast: [0, 1], color: [0, 1], bank: [0, 3], udkTab: [0, 3], fbay: [0, 6], flayer: [0, 5], ffader: [0, 11], spTop: [0, 9], busTab: [0, 3], 'sends.prePoint': [0, 4], 'sends.postPoint': [0, 1],
  of: [-1, 103], page: [0, 4], fade: [0, 60], at: [-1, 99999], from: [0, 99999], fadePage: [0, 4], rackTab: [0, 4], pick: [0, 1000],
  order: [0, 2], ip: [0, 255], mask: [0, 255], gw: [0, 255], passAt: [0, 1],
  name: [0, 1], screen: [0, 1], panel: [0, 1], lamp: [0, 1],
}
/** Objects whose number fields have a range of their own ('hpf.freq', not 'freq'). */
const SCOPES = new Set(['silk', 'hpf', 'lpf', 'bands', 'dyn', 'delay', 'sends', 'direct', 'osc', 'events'])
/** Text fields with a fixed list; anything else falls back to the factory value. */
const LISTS: Record<string, readonly string[]> = { ...PREF_LISTS, 'events.mode': ['DISABLE', 'MANUAL', 'ENABLE'], 'events.rate': FRAME_RATES, clock: ['96 kHz', '88.2 kHz', '48 kHz', '44.1 kHz', 'WORD CLOCK IN', 'HY SLOT 2', 'SLAVE'], step: ['from', 'to'], txCh: MIDI_CH, rxCh: MIDI_CH, pcMode: ['SINGLE', 'MULTI'], color: COLOR_NAMES, show: ['A', 'B', 'A+B', 'A+B MIX'], mode: ['HY1', 'HY2', 'HY3', 'LOCAL', 'SLOT BRIDGE'], 'eq.type': EQ_TYPES, 'dyn.type': DYN_TYPES, 'silk.color': ['BLUE', 'RED'], bank: BANKS, view: ['overview', 'selected'], sendKind: ['mix', 'mtx'],
  insertPoint: [...INSERT_POINTS, ...OUT_INSERT_POINTS], 'delay.point': DELAY_POINTS, 'direct.point': DIRECT_POINTS, stPoint: ST_POINTS, 'dyn.keyFilter': ['', 'HPF', 'BPF', 'LPF'],
  outMode: [...MONITOR_MODES, ...CUE_MODES], inPoint: IN_CUE_POINTS, dcaPoint: DCA_CUE_POINTS, outPoint: OUT_CUE_POINTS, mon: PHONES_POINTS, cue: ['OFF', 'CUE A', 'CUE B', ...PHONES_POINTS], side: ['L', 'R', 'C'], 'osc.mode': OSC_MODES,
  meters: ['INPUT', 'OUTPUT', 'IN/OUT'], meterIn: METER_IN, meterOut: METER_OUT, delayScale: DELAY_SCALES, frameRate: FRAME_RATES }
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
  const r = raw as Partial<Pm7State>
  const scenes = (Array.isArray(r.scenes) ? r.scenes : []).filter((x) => x && typeof x === 'object' && typeof x.data === 'string' && x.num > 0)
    .map((x) => repair(newScene(0, '', ''), x))
  const s = repair(factory, raw)
  // a channel pair holds only between neighbours that name each other
  s.buses.chMate = s.buses.chMate.map((m, i) => (Math.abs(m - i) === 1 && s.buses.chMate[m] === i ? m : -1))
  s.rack = repairRack(r.rack)
  s.io = repairIo(r.io)
  s.dante = repairDante({ ...s.dante, off: (r.dante?.off ?? []) as number[] })
  s.offRacks = [...new Set((Array.isArray(r.offRacks) ? r.offRacks : []).filter((u) => Number.isInteger(u) && u >= 1 && u <= 8))].sort((a, b) => a - b)
  s.off222 = s.offRacks.filter((u) => Array.isArray(r.off222) && r.off222.includes(u))
  s.offCards = repairCards(r.offCards, s)
  s.online = (Array.isArray(r.online) ? r.online : []).filter((x) => x && Number.isInteger(x.unit) && typeof x.model === 'string').map((x) => ({ unit: x.unit, model: x.model }))
  s.talk.groups = s.talk.groups.map((_, i) => record(r.talk?.groups?.[i], (v) => v === true))
  s.osc.to = record(r.osc?.to, (v) => v === true)
  s.setup.pc = record(r.setup?.pc, (v) => typeof v === 'number' && v > 0)
  s.setup.cc = s.setup.cc.map(ccWords)
  s.setup.trim = Object.fromEntries(Object.entries(record<number>(r.setup?.trim, (v) => typeof v === 'number' && Number.isFinite(v))).map(([k, v]) => [k, Math.min(1.5, Math.max(-1.5, v))]))
  s.log = (Array.isArray(r.log) ? r.log : []).filter((x) => x && typeof x.text === 'string' && typeof x.at === 'number').slice(-400).map((x) => repair({ at: 0, type: 'INFO', text: '' }, x))
  s.setup.fstart.on = s.setup.fstart.on.map((_, i) => record(r.setup?.fstart?.on?.[i], (v) => v === true))
  s.ui.gpo.fill(0)
  return {
    ...s,
    version: VERSION,
    // a question or list left open is not asked again
    ui: { ...s.ui, fs: factory.ui.fs, rk: { ...s.ui.rk, at: 0, gat: 0, faders: -1, cue: ['', ''], taps: [] }, ev: { ...s.ui.ev, at: 0, last: -1, play: false }, sub: '', entry: '', over: '', edit: '', file: '', popup: /^(ch|meter)/.test(s.ui.popup) ? '' : s.ui.popup, patch: { ...s.ui.patch, cont: '' }, templates: record(r.ui?.templates, (v) => typeof v === 'string'), assign: { ...s.ui.assign, dca: Math.max(0, s.ui.assign.dca) } },
    scenes: scenes.slice(0, SCENES_MAX),
    libs: Object.fromEntries(LIBRARY_KINDS.map((k) => [k, libItems(r.libs?.[k])])),
    events: { ...s.events, list: (Array.isArray(r.events?.list) ? r.events.list : []).filter((x) => x && /^(M|[IT][\d.]+)$/.test(x.trig) && typeof x.what === 'string').map((x) => ({ trig: x.trig, what: x.what })) },
    portToPort: record(r.portToPort, (v) => typeof v === 'string'),
    usbFiles: (Array.isArray(r.usbFiles) ? r.usbFiles : []).filter((x) => x && typeof x.name === 'string' && x.name).slice(0, 200).map((x) => repair({ dir: '', name: '', comment: '', type: 'ALL', stamp: '', lock: false }, x)),
    override: record(r.override, (v) => v === true),
    overlay: { ...s.overlay, offsets: record(r.overlay?.offsets, (v) => typeof v === 'number' && v >= -20 && v <= 10), exclude: record(r.overlay?.exclude, (v) => v === true) },
  }
}

/** An assignment saved with the words this list had before the Data List was at hand. */
const ccWords = (a: string) => a.replace(/^MATRIX (\d)/, 'MATRIX$1').replace(/^(DCA\d+)\|CH ON\|ON$/, '$1|ON').replace(/\|(CH ON|PHASE)\|ON$/, '|$1').replace(/^MUTE MASTER\|MASTER /, 'MUTE MASTER|MUTE MASTER ').replace(/^(MIX\d+)\|PAN\/BALANCE$/, '$1|TO ST PAN')
function libItems(raw: unknown): LibItem[] {
  return (Array.isArray(raw) ? raw : []).filter((x) => x && typeof x === 'object' && typeof x.data === 'string' && x.no > 0).map((x) => repair({ no: 1, title: '', type: '', data: '' }, x))
}
function record<T>(raw: unknown, keep: (v: unknown) => boolean): Record<string, T> {
  return raw !== null && typeof raw === 'object' ? (Object.fromEntries(Object.entries(raw).filter(([, v]) => keep(v))) as Record<string, T>) : {}
}
/** A repaired copy of a part of the state (scenes, [PASTE]). */
export const repairPart = <T>(factory: T, raw: unknown): T => repair(factory, raw)
