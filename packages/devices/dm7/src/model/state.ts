// The DM7's saved settings (spec 2026-12-19-dm7-design.md): plain JSON in the project's
// deviceState. Sizes from the data sheet p2. `parseDm7State` repairs broken or partial saves and
// clamps numbers into range, so an old or damaged project always opens.

import { createDelayScale, type DelayScale } from '@audiovibe/cl5/model/delay'
import { DANTE_OUTS, RIO_OUTS } from './patch'
import { createNet, repairNet, type DanteNet } from './danteNet'
import { AES_FS, createIo, OUT_GAIN, SIDE, type Io } from './ports'
import { createCtl, repairCtl, type Ctl } from './ctl'
import { createUsers, repairUsers, type Users } from './users'
import { createDaw, type DawRemote } from './dawRemote'
import { ROUTE_FACTORY } from './sendPoint'
import { FACTORY_FX, fxDefaults, PEQ_FACTORY, PREMIUM_SLOTS, repairFxParams } from './rack'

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
  /** Bypass of the band (RM p.63). */
  bypass: boolean
}

/** What a bank of the EQ holds (RM p.62-65). */
export interface EqBank {
  /** `type`: PRECISE, AGGRESSIVE, SMOOTH or LEGACY (model/eq.ts). */
  type: string
  bands: EqBand[]
  /** EQ ATT, dB. */
  att: number
  /** Bands 1 and 4 as shelves (the photo's SELECTED CHANNEL VIEW has both lit) or bells. */
  loShelf: boolean
  hiShelf: boolean
}

export interface Dynamics {
  on: boolean
  /** RM p.68: one of model/dynamics.ts DYN_TYPES. */
  type: string
  /** Gate, Ducking: how far down, dB; Hold and Knee (0 Hard, 1-5 Soft); make-up gain, dB; De-Esser frequency, Hz. */
  range: number
  hold: number
  knee: number
  gain: number
  freq: number
  /** Key In Source: -1 Self, else the channel that triggers it. */
  key: number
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
  /** Slopes in dB/oct: HPF -6 … -24, LPF -6 or -12 (RM p.63). */
  hpf: { on: boolean; freq: number; slope: number }
  lpf: { on: boolean; freq: number; slope: number }
  /** The bank in use; `alt` is the other one (`bank` 'A' or 'B' names the one in use). */
  eq: EqBank & { on: boolean; bank: string; alt: EqBank }
  dyn1: Dynamics
  dyn2: Dynamics
  fader: number
  mute: boolean
  pan: number
  toStereo: boolean
  /** ST mode (Reference Manual, ST Mode and LCR Mode): STEREO A and STEREO B are switched on/off on their own, one TO ST PAN for both. */
  toStereoB: boolean
  sends: Send[]
  /** Sends to MATRIX 1-12. */
  mtx: Send[]
  /** Send point of each send, MIX 1-48 then MATRIX 1-12 (model/sendPoint.ts). */
  route: number[]
  /** Delay screen (RM p.260-261): on, time and the insert point 'PRE FILTER', 'PRE DYN1', 'PRE FADER' or 'POST FADER'. */
  delay: { on: boolean; ms: number; point: string }
  /** To Stereo screen (RM p.264, ST Mode and LCR Mode p.330): LCR mode sends to STEREO A (L/R) and STEREO B (C) together,
   * their level ratio set by CSR 0-100 %; `toStereo` is then the one switch for both. */
  lcr: boolean
  csr: number
  /** The channel's inserts (the Premium racks on it, A-D) on or passed by. */
  insOn: boolean
  /** Insert Point (RM p.259): 'PRE FILTER', 'PRE DYN1', 'PRE FADER' or 'POST ON'. */
  insPt: string
  /** [ON] Keys › During MUTE › Override (RM p.101): passes although its mute group is on. */
  over: boolean
  /** GC (RM p.254): D.Gain makes up for A.Gain turned since it was switched on at `gcRef`. */
  gc: boolean
  gcRef: number
  /** Mute Safe (RM p.57): no mute group silences the channel. */
  muteSafe: boolean
  /** Direct Out (RM p.255): on, level, and its point (sendPoint.ts DIRECT_POINTS), Follow ON, Fader and DCA; the port is an output port playing 'ch n'. */
  direct: { on: boolean; level: number; point: string; follow: { on: boolean; fader: boolean; dca: boolean } }
  dca: boolean[]
  muteGroups: boolean[]
  /** CH LINK group (RM p.219-220, Channel Link p.339): 0 none, 1-52 (input channels have up to 52 link groups). */
  link: number
}

/** An input to TALKBACK or COMM (RM p.243): INPUT n with +48V, A.Gain, gain compensation (`gcRef`: A.Gain when it was turned on) and HPF. */
export interface TalkInput { src: number; phantom: boolean; gain: number; gc: boolean; gcRef: number; hpfOn: boolean; hpf: number }
export interface TalkAssign { mixes: boolean[]; mtx: boolean[]; st: boolean; stb: boolean }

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
  /** DIM B; `dim` is DIM A. */
  dimB: boolean
  dimLevel: number
  /** Monitor A's Speaker Select (RM p.228) and ALT1's, ALT2's output ports for L, R, C (-1 none); MAIN plays where PATCH has MON A. */
  speaker: string
  spk: number[][]
  /** MONITOR screen (RM p.226-227) for A and B: Delay, Out Mode 'DOWNMIX' (LR + C DOWNMIX), 'MONO' or 'LCR', Center CH, CUE and COMM
   * Interrupt, Insert ON (the plug-ins: Premium racks on MON_INSERTS, model/rack.ts). */
  mon: { delay: { on: boolean; ms: number }; mode: string; center: boolean; cueInt: boolean; comm: boolean; insOn: boolean }[]
  /** CUE: 'mix' (all cued) or 'last' (last cued), level, AFL (post fader) or PFL. */
  cueMode: string
  cueLevel: number
  cuePost: boolean
  /** CUE Settings (RM MONITOR › CUE): each channel's cue destination, 'A', 'B' or 'AB' (CUE A, CUE B, A+B). */
  cueDest: string[]
  /** CUE screen (RM p.232-233), per CUE A (0) and B (1): Input point 'PFL PRE FILTER' | 'PFL' | 'AFL' | 'POST PAN' (A's AFL/POST PAN = cuePost),
   * DCA point 'PRE PAN' | 'POST PAN', Output point 'PFL' | 'AFL', Mode 'mix' | 'last' (A's = cueMode), Level (A's = cueLevel), Output on. */
  cues: { inPt: string; dcaPt: string; outPt: string; mode: string; level: number; out: boolean
    /** PFL Trim (input), DCA Trim, PFL Trim (output), Follow Pan, Unity, Out Mode MONO. */
    inTrim: number; dcaTrim: number; outTrim: number; followPan: boolean; unity: boolean; mono: boolean }[]
  /** PHONES screen (RM p.235) for MONITOR A and B: Phones Level Link, CUE Interrupt, COMM Interrupt, Center CH, and the
   * Monitor and CUE points at Pre Delay (else Post Delay). `phIns`: the PHONES' Insert ON. */
  ph: { link: boolean; cue: boolean; comm: boolean; center: boolean; monPre: boolean; cuePre: boolean }[]
  phIns: boolean
  /** SOLO Safe per input channel. */
  soloSafe: boolean[]
  /** Fader CUE Release (on, threshold dB), Backstop PFL, SOLO ON. */
  cueRelease: boolean; cueThreshold: number; backstop: boolean; solo: boolean
  /** `type` 'sine', 'sine2' (odd / even: `freq2`, `level2` are the even side's), 'pink' or 'burst' (`width`, `interval` in s); into
   * MIX, MATRIX, STEREO A / B, input channels and MONITOR. */
  osc: { on: boolean; type: string; freq: number; level: number; mixes: boolean[]; st: boolean
    freq2: number; level2: number; hpfOn: boolean; hpf: number; lpfOn: boolean; lpf: number; width: number; interval: number
    mtx: boolean[]; stb: boolean; chs: boolean[]; mon: boolean }
  /** `src`: 0 the TALKBACK jack, n INPUT n (RM p.243). `outs`: the Talkback Output field's jacks (OMNI OUT 1-16, AES/EBU OUT 1/2, 3/4). */
  talkback: TalkInput & { level: number; mixes: boolean[]; st: boolean; outs: boolean[]; outOn: boolean; mtx: boolean[]; stb: boolean
    /** Dimmer For Buses, dB; the Talk Group in use (its assign is `mixes`, `mtx`, `st`, `stb`) and what the eight hold. */
    dim: number; group: number; groups: TalkAssign[]; bySel: boolean }
  /** COMM Input: `src` 0 none, n INPUT n; heard over the monitor. */
  comm: TalkInput & { level: number; on: boolean }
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
  /** CH LINK group of an output channel (Channel Link p.339: up to 30 link groups for output channels): 0 none, 1-30. */
  link: number
}

/** A send into MATRIX 1-12 (from a MIX or STEREO). */
export interface MatrixSend {
  level: number
  on: boolean
  pre: boolean
}

/** MIX 1-48: a bus with its sends into the matrices. */
export interface MixBus extends Bus {
  matrix: MatrixSend[]
  /** Send point of each MATRIX send, and of TO STEREO (RM p.264). */
  route: number[]
  stPoint: string
}

/** RACK (model/rack.ts): an FX rack fed from MIX `src` (-1 none), returned into STEREO at `ret` dB; `tempo` 0-3: the Tempo 1-4 it follows. */
export interface FxRack { type: string; on: boolean; src: number; ret: number; tempo: number; params: number[] }
/** A Premium rack inserted on channel `ch` (-1 none); `params` = JSON of the CL5 processor's parameters; `keySrc`: Key In source (rack.ts `keyName`). */
export interface PremiumRack { type: string; on: boolean; ch: number; tempo: number; keySrc: number; params: string }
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
  /** Patch, racks, bus setup and fader layers; a scene stored before 26 Dec 2026 has none of them and leaves them as they are. */
  patch?: { inputs: string[]; inputsB: string[]; useB: boolean[]; outputs: string[] }
  rack?: Dm7State['rack']
  bus?: { fixed: boolean[]; pair: boolean[] }
  layer?: { bank: number; bankC: number; layerL: number; layerC: number }
}

/** FOCUS and Recall Safe screens (RM p.77-78, 86-87): what a recall brings back, or leaves alone. `ch` / `out` / `dca`: a bit
 * per parameter column (FOCUS_PARAMS …), counted for the rows that are on in `chOn` / `outOn` / `dcaOn`. */
export interface SceneFocus {
  chOn: boolean[]
  outOn: boolean[]
  dcaOn: boolean[]
  ch: number[]
  out: number[]
  dca: number[]
  fx: boolean[]
  premium: boolean[]
  geq: boolean[]
  busType: boolean
  link: boolean
  layer: boolean
}

/** FADE TIME (RM p.80-81): the channels and DCAs that fade; Individual: each one's own time, start offset, Fader and Pan. */
export interface SceneFade {
  ch: boolean[]
  dca: boolean[]
  ind: boolean
  chTime: number[]
  chOffset: number[]
  fader: boolean[]
  pan: boolean[]
  dcaTime: number[]
  dcaOffset: number[]
}

/** A stored scene (RM p.73): number 1-500, title, comment, FOCUS, FADE TIME, time stamp, its mix data. */
export interface SceneEntry {
  no: number
  title: string
  /** Protect (lock) symbol (RM p.74, UTILITY SCENE LIST p.289): a write-protected scene is not overwritten, updated or deleted. */
  protect: boolean
  comment: string
  focus: boolean
  /** What is recalled when FOCUS is on. */
  sel: SceneFocus
  fade: number
  fadeOn: boolean
  fader: SceneFade
  /** PLAYBACK LINK (RM p.83-84): the file on the USB drive that plays `offset` seconds after the recall. */
  play: boolean
  song: string
  songTitle: string
  offset: number
  stamp: string
  data: SceneData
}

/** A CH LIBRARY preset (model/chlib.ts); `data`: the channel's EQ, filters and dynamics as JSON. */
export interface ChPreset { title: string; focus: string; data: string }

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
  patch: { inputs: string[]; inputsB: string[]; useB: boolean[]; outputs: string[]
    /** Sub In (RM p.168): a port that joins an output bus, with its ATT. */
    sub: Record<string, { src: string; att: number }>
    /** Recording (RM p.167): the checked channels play their Playback In while Virtual Sound Check is on. */
    rec: { check: boolean[]; playIn: string[]; vsc: boolean } }
  rack: { fx: FxRack[]; premium: PremiumRack[]; geq: GeqRack[] }
  /** Tempo 1-4, BPM (RM p.250): not in the scenes. */
  tempos: number[]
  /**
   * SETUP (RM p.93-158): screen brightness 1-4, GENERAL / USER SETUP / DM7 CONTROL switches, BUS SETUP
   * (MIX FIXED, stereo pairs), WORD CLOCK master, MIDI, date format, network.
   */
  setup: {
    brightness: number; fixed: boolean[]; pair: boolean[]
    clock: string; midiCh: number; midiPc: boolean; midiCc: boolean; dateFmt: string; h24: boolean; dhcp: boolean; ip: string
    /** UTILITY › SYSTEM › UNIT MODE (RM p.302): 'Default' or 'Split', and Split's MIX buses for side A (12, 24, 36; B has the rest). */
    unitMode: string; splitA: number
    /** `panLink`: per stereo pair (RM p.116). GENERAL (RM p.93-97): +48V Active, fan, the console password and lock, DELAY COMPENSATION (Input Inserts, Output Buses, Output Inserts), panel lights. */
    /** DELAY SCALE popup (RM p.260): the unit the delay times are shown in beside ms. */
    delayScale: DelayScale
    panLink: boolean[]; active48: boolean; fan: string; password: string; locked: boolean; comp: boolean[]; bank: string; lights: Lights; lightsB: Lights
  }
  pref: Pref
  /** I/O DEVICE > DANTE SETUP (RM p.169-174). */
  dante: { consoleId: number; secondary: string; latency: number; bits: number; patchBy: string; leader: boolean; external: boolean } & DanteNet
  /** CONSOLE I/O: the settings of the console's own ports (model/ports.ts). */
  io: Io
  /** USER SETUP: who is logged in, the keys, the guest's rights (model/users.ts). */
  users: Users
  /** The DM7 Control's assignments and DM7 CONTROL SETUP (model/ctl.ts). */
  ctl: Ctl
  /** Stored scenes, sorted by number. */
  scenes: SceneEntry[]
  /** SAVE/LOAD › INTERNAL storage: settings files saved on the console (USB1/USB2 have no drive here). */
  files: Dm7File[]
  /** CH LIBRARY (RM p.268). */
  chLib: ChPreset[]
  /** ASSIST (RM ASSIST screen; DM7 training video #8): HA Assist's assigned channels, Target Level, Max Gain, Enable. */
  /** `tab` (Assist Type) 'HA', 'Comp', 'Fader'. Comp Assist: `comp` channels, `compOn`. Fader Assist: each channel's group
   * (`fader`, 0 none, 1-4), Enable `fOn`, Auto mode `fAuto` (RM p.405-408). */
  assist: { tab: string; ha: boolean[]; target: number; maxGain: number; on: boolean; bySel: boolean
    comp: boolean[]; compOn: boolean; fader: number[]; fOn: boolean; fAuto: boolean }
  /** DAW REMOTE (model/dawRemote.ts). */
  daw: DawRemote
  /** RECORDER (RM p.201-206): Recorder Input L/R (an output source, patch.ts) with its Gain and CUE, Playback Out L/R (the channel
   * whose Input A plays it, -1 none), Song Title (or File Name) in the list, Single, Repeat and Rec Format. Its CUEs are `ui.cueOut` 'rec in' / 'rec out'. */
  recorder: { inputs: string[]; inGain: number; outs: number[]; outGain: number; titles: boolean; single: boolean; repeat: boolean; format: string }
  /** Recall Safe (RM p.86-87). */
  safe: SceneFocus
  /** Input channel stereo pairs (CH 2k+1 / 2k+2), made and undone by holding one [SEL] and pressing the neighbour's (the console's Shortcuts: CHANNEL PAIR). */
  chPair: boolean[]
  /** GANG of a channel pair (RM p.255-256 Gain screens, p.261 Delay screen): A.Gain and D.Gain (`gain`), delay time (`delay`)
   * change together keeping their difference; off, each side on its own. */
  chGang: { gain: boolean[]; delay: boolean[] }
  /** LOUDNESS METER SETUP (RM p.299): the absolute unit, the Target Level the LU readings are measured from, and the Short-Term Tolerance. */
  loudness: { unit: string; target: number; tol: number }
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
    /** Everything cued, oldest first: 'ch n' and the ids of `cueOut` (`cue` / `cueOut` hold the last one); Mix CUE hears them all. */
    cueSet: string[]
    /** [PREVIEW] of the DM7 Control: the panel shows the selected scene, the sound stays (model/scenes.ts). */
    preview: boolean
    /** `selOut`: an output or DCA strip selected with its [SEL] ('mix n', 'dca n', 'st', 'mono'; '' a channel is selected). */
    selOut: string
    bankC: number; viewL: string; viewC: string; sofScreen: number; encScreen: number; sofLast: number
    layerL: number; layerC: number; cue: number; sof: number; encoder: string; talkback: boolean; scene: number
    /** The touch screens (ui/screen/touch.ts): the field the TOUCH AND TURN knob turns, the utility screen's USER DEFINED KEYS bank, the name keyboard. */
    /** `udkTap`: the right USER DEFINED KEYS are on the bank with TAP Tempo 1-4; the last taps (model/rack.ts `tapTempo`). */
    udkTap: boolean; taps: { of: number; at: number[] }
    tt: string; udkBank: number; kbd: string; kbdOn: boolean
    /** Scene last recalled or stored (0 none); the SCENE list's first row; what the keyboard names ('ch' or 'scene'). */
    sceneCur: number; sceneTop: number; kbdFor: string
    /** A question waiting for OK or Cancel (model/confirm.ts); '' none. */
    ask: string
    /** Counts the panel's [SEL] presses, for the screens' Set by SEL. */
    selTap: number
    /** A text typed for the recorder, taken by ui/recall.ts. */
    kbdOut: string
    /** A text typed for a window: '<count>|<field>|<text>' (touch.ts `useTyped`). */
    typed: string
    /** Counts the edits the user's level refused ("Permission Denied", RM p.114). */
    denied: number
    /** The window opened from the SELECTED CHANNEL VIEW or OVERVIEW (ui/screen/ChannelPages.tsx), '' none. */
    chWin: string
    /** [FADER BANK] > [SEL] Link: the output and, per 12 channels, the channel selected last (-1 none yet). */
    lastOut: string; lastIn: number[]
    /** The 7" UTILITY screen's page (RM UTILITY Screen): 'home' (status, menu), 'udk', 'monitor', 'scenes' (SCENE LIST). */
    util: string
    /** PATCH: the selection window patches Input B (`pickB`); the Input Ch Grid screen (`grid`, its first port `gridCol`, A or B
     * `gridB`); a "Steal this patch?" question waiting for OK or Cancel (`steal`: 'ch|src', '' none). */
    pickB: boolean; grid: boolean; gridCol: number; gridB: boolean; steal: string
    /** Grid Continuous Patch (RM p.159): on, the touched square (`ch`, `port`) it starts from, channels patched (`n`), the patch before it (`back`, for NG). */
    cont: { on: boolean; ch: number; port: string; n: number; back: string[] }
    /** [DCA/DAW] bank on DAW: the first DAW track bay L / C shows (-1: the bank shows DCAs). */
    dawL: number; dawC: number
    /** DCA Roll-out (model/rollOut.ts): the DCA (-1 none), the bay its members are on, the first member shown. */
    roll: { dca: number; bay: number; first: number }
    /** Temporary link (RM p.342: [SHIFT] + [SEL]); a plain [SEL] ends it. Not saved across power-off: `repair` keeps it, a load clears it. */
    tempLink: boolean[] }
}

/** PREFERENCE (RM p.100-102) with the switches as the manual's figure shows them. */
export interface Pref {
  storeAsk: boolean; updateAsk: boolean; recallAsk: boolean; patchAsk: boolean; stealAsk: boolean; pasteAsk: boolean
  autoIn: boolean; autoOut: boolean; autoTouch: boolean; touchSense: number
  bankSelIn: boolean; bankSelOut: boolean; bankSelCustom: boolean
  assist: boolean
  /** [ON] keys: 'Send' or 'Channel' during SENDS ON FADER, 'Override' or 'Channel Off' while muted. */
  sofOn: string; muteOn: string
  sofCue: boolean; cueSel: boolean; cueSelOut: boolean
  errDigital: boolean; errMidi: boolean; errDante: boolean
  homeSel: boolean; homeOver: boolean; bankMeter: boolean; view: string
  /** DCA Roll-out › Roll-out to (model/rollOut.ts). */
  rollTo: string
}
export const createPref = (): Pref => ({
  storeAsk: true, updateAsk: true, recallAsk: false, patchAsk: false, stealAsk: true, pasteAsk: true,
  autoIn: false, autoOut: false, autoTouch: false, touchSense: 2, bankSelIn: true, bankSelOut: true, bankSelCustom: true, assist: false,
  sofOn: 'Send', muteOn: 'Override', sofCue: true, cueSel: true, cueSelOut: true, errDigital: true, errMidi: true, errDante: true,
  homeSel: true, homeOver: true, bankMeter: true, view: 'Module', rollTo: 'Next Bay',
})

/** GENERAL › Contrast, Brightness (0-15) of the top panel (RM p.94), one set per bank A / B. The touch screen's is `setup.brightness`. */
export interface Lights { contrast: number; lcd: number; bar: number; panel: number; screen: number }
const lights = (): Lights => ({ contrast: 10, lcd: 15, bar: 15, panel: 15, screen: 4 })

/** The output buses a Sub In port can join, in `audio/protocol.ts` node order. */
export const SUB_BUSES: readonly string[] = [...Array.from({ length: 48 }, (_, k) => `mix${k + 1}`), 'stL', 'stR', ...Array.from({ length: 12 }, (_, k) => `mtx${k + 1}`), 'stbL', 'stbR']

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
const dyn = (type: string): Dynamics => ({ on: false, type, threshold: -20, ratio: 4, attack: 30, release: 250, range: type === 'Gate' ? -60 : -40, hold: 20, knee: 2, gain: 0, freq: 5000, key: -1 })
const eqBank = (): EqBank => ({ type: 'PRECISE', bands: EQ_FACTORY.map(([q, freq]) => ({ freq, gain: 0, q, bypass: false })), att: 0, loShelf: true, hiShelf: true })
const talkInput = (src: number): TalkInput => ({ src, phantom: false, gain: -6, gc: false, gcRef: -6, hpfOn: true, hpf: 80 }) // A.Gain and HPF as the RM's figure (p.243)
const talkAssign = (): TalkAssign => ({ mixes: times(MIXES, () => false), mtx: times(MATRICES, () => false), st: false, stb: false })
const send = (): Send => ({ level: OFF_DB, on: true, pre: false })

function channel(i: number): Channel {
  return {
    name: i < 9 ? `ch ${i + 1}` : `ch${i + 1}`, // the console pads names to 4 characters
    gain: GAIN_MIN,
    dgain: 0,
    phantom: false,
    invert: false,
    hpf: { on: false, freq: 80, slope: -12 },
    lpf: { on: false, freq: 16000, slope: -12 },
    eq: { on: true, bank: 'A', ...eqBank(), alt: eqBank() },
    dyn1: dyn('Gate'),
    dyn2: dyn('Legacy Comp'),
    fader: OFF_DB,
    mute: false,
    pan: 0,
    toStereo: true,
    toStereoB: false,
    sends: times(MIXES, send),
    mtx: times(MATRICES, send),
    route: times(MIXES + MATRICES, () => ROUTE_FACTORY),
    delay: { on: false, ms: 0, point: 'PRE FADER' }, // TODO(verify) factory delay point: the RM lists the choices only
    lcr: false,
    csr: 50, // TODO(verify) factory CSR: not in the RM (the CL5's figure shows 50 %)
    insOn: true,
    insPt: 'PRE FADER', // TODO(verify) factory insert point
    over: false,
    gc: false,
    gcRef: GAIN_MIN,
    muteSafe: false,
    direct: { on: false, level: 0, point: 'PRE FADER', follow: { on: false, fader: false, dca: false } },
    dca: times(DCAS, () => false),
    muteGroups: times(MUTE_GROUPS, () => false),
    link: 0,
  }
}

const matrixSends = (): MatrixSend[] => times(MATRICES, () => ({ level: OFF_DB, on: true, pre: false }))
const bus = (name: string): Bus => ({ name, fader: 0, mute: false, pan: 0, toStereo: false, toStereoB: false, link: 0 })

export function createDm7State(): Dm7State {
  return {
    version: VERSION,
    channels: times(CHANNELS, channel),
    mixes: times(MIXES, (i) => ({ ...bus(`MIX ${i + 1}`), matrix: matrixSends(), route: times(MATRICES, () => ROUTE_FACTORY), stPoint: 'POST ON' })),
    matrices: times(MATRICES, (i) => bus(`MTRX ${i + 1}`)),
    stereo: { fader: 0, mute: false, matrix: matrixSends() },
    mono: { fader: 0, mute: false, monoSum: false },
    dcas: times(DCAS, (i) => ({ name: `DCA ${i + 1}`, fader: 0, mute: false })),
    muteGroups: times(MUTE_GROUPS, () => false),
    monitor: {
      phones: -20, level: -20, sel: 'A', srcA: 0, srcB: 0, defines: times(8, (n) => MONITOR_SOURCE_IDS.map((id) => n === 0 && (id === 'stL' || id === 'stR'))), outB: true, levelB: -20, dim: false, dimB: false, dimLevel: -20, speaker: 'MAIN', spk: [[-1, -1, -1], [-1, -1, -1]], mon: times(2, () => ({ delay: { on: false, ms: 0 }, mode: 'LCR', center: true, cueInt: true, comm: true, insOn: true })), cueMode: 'last', cueLevel: 0, cuePost: false, cueDest: times(CHANNELS, () => 'A'), cues: times(2, () => ({ inPt: 'PFL', dcaPt: 'PRE PAN', outPt: 'AFL', mode: 'last', level: 0, out: true, inTrim: 0, dcaTrim: 0, outTrim: 0, followPan: false, unity: false, mono: false })), ph: times(2, () => ({ link: false, cue: true, comm: true, center: true, monPre: false, cuePre: false })), phIns: true, soloSafe: times(CHANNELS, () => false), cueRelease: false, cueThreshold: -60, backstop: true, solo: false,
      osc: { on: false, type: 'sine', freq: 1000, level: -20, mixes: times(MIXES, () => false), st: false,
        freq2: 1000, level2: -20, hpfOn: false, hpf: 80, lpfOn: false, lpf: 16000, width: 0.1, interval: 1, mtx: times(MATRICES, () => false), stb: false, chs: times(CHANNELS, () => false), mon: false },
      talkback: { ...talkInput(0), level: -10, ...talkAssign(), outs: times(18, () => false), outOn: true, dim: 0, group: 0, groups: times(8, talkAssign), bySel: false },
      comm: { ...talkInput(0), level: 0, on: true },
      out: true,
    },
    patch: {
      inputs: times(CHANNELS, (k) => (k >= 96 && k < 96 + 2 * FACTORY_FX_UNITS ? `FX ${k - 95}` : '')),
      inputsB: times(CHANNELS, () => ''),
      useB: times(CHANNELS, () => false),
      outputs: [...FACTORY_OUTPUT_PATCH],
      sub: Object.fromEntries(SUB_BUSES.map((b) => [b, { src: '', att: 0 }])),
      rec: { check: times(CHANNELS, () => false), playIn: times(CHANNELS, (k) => `DANTE ${k + 1}`), vsc: false },
    },
    rack: {
      fx: times(16, (i) => ({ type: FACTORY_FX[i] ?? '', on: true, src: i < FACTORY_FX_UNITS ? 36 + i : -1, ret: 0, tempo: 0, params: FACTORY_FX[i] ? fxDefaults(FACTORY_FX[i]) : [0, 0, 0, 0, 0, 0] })),
      premium: times(PREMIUM_SLOTS, () => ({ type: '', on: true, ch: -1, tempo: 0, keySrc: -1, params: '{}' })),
      geq: times(16, () => ({ node: -1, on: true, bands: times(31, () => 0), kind: 'GEQ', peq: PEQ_FACTORY.map((b) => ({ ...b })), att: 0 })),
    },
    tempos: [120, 120, 120, 120],
    setup: {
      brightness: 4, fixed: times(MIXES, () => false),
      pair: times(MIXES / 2, () => false), clock: 'INT 48k', midiCh: 1, midiPc: true, midiCc: false, dateFmt: 'YYYY/MM/DD', h24: true, dhcp: false, ip: '192.168.0.128', unitMode: 'Default', splitA: 24,
      delayScale: createDelayScale(), panLink: times(MIXES / 2, () => true), active48: true, fan: 'LOW', password: '', locked: false, comp: [true, false, false], bank: 'A', lights: lights(), lightsB: lights(),
    },
    pref: createPref(),
    dante: { consoleId: 1, secondary: 'DAISY CHAIN', latency: 1, bits: 24, patchBy: 'This Console', leader: true, external: false, ...createNet() },
    io: createIo(),
    users: createUsers(),
    ctl: createCtl(),
    scenes: [],
    files: [], chLib: [],
    assist: { tab: 'HA', ha: times(CHANNELS, () => false), target: -18, maxGain: 40, on: false, bySel: false, comp: times(CHANNELS, () => false), compOn: false, fader: times(CHANNELS, () => 0), fOn: false, fAuto: false },
    daw: createDaw(),
    recorder: { inputs: ['stL', 'stR'], inGain: 0, outs: [0, 1], outGain: 0, titles: true, single: true, repeat: false, format: 'WAV 96kHz 24bit' }, // as the RM's figure (p.201)
    safe: noSafe(),
    chPair: times(CHANNELS / 2, () => false),
    chGang: { gain: times(CHANNELS / 2, () => true), delay: times(CHANNELS / 2, () => true) }, // TODO(verify) factory GANG: the RM does not say
    loudness: { unit: 'LUFS', target: -23, tol: 1 }, // TODO(verify) factory Target Level (EBU R128's −23) and Tolerance: not in the RM
    ui: { selected: 0, rta: true, bank: 0, screen: 'home', tab: 0, menu: false, top: 0, pick: -1, pickCat: 'OMNI', seq: 1, layerL: 0, layerC: 1, cue: -1, cueOut: '', preview: false, cueSet: [], selOut: '', bankC: 0, viewL: 'overview', viewC: 'selected', sofScreen: -1, encScreen: -1, sofLast: 0, sof: -1, encoder: 'gain', talkback: false, scene: 0, tt: 'gain', udkTap: false, taps: { of: -1, at: [] }, udkBank: 1, kbd: '', kbdOn: false, sceneCur: 0, sceneTop: 0, kbdFor: 'ch', ask: '', selTap: 0, kbdOut: '', typed: '', denied: 0, chWin: '', lastOut: '', lastIn: times(CHANNELS / 12, () => -1), util: 'udk', pickB: false, grid: false, gridCol: 0, gridB: false, steal: '', cont: { on: false, ch: 0, port: 'OMNI 1', n: 1, back: [] }, dawL: -1, dawC: -1, roll: { dca: -1, bay: 1, first: 0 }, tempLink: times(CHANNELS, () => false) },
  }
}

// Repair: every value is taken from the saved data only when it has the factory value's type; numbers
// are clamped to the field's range; arrays keep the factory length.
type Range = [number, number]
const RANGES: Record<string, Range> = {
  gain: [GAIN_MIN, GAIN_MAX],
  dgain: [-96, 24],
  udkBank: [0, 3],
  'dyn1.gain': [-18, 18],
  'dyn2.gain': [-18, 18],
  'bands.gain': [-18, 18],
  'peq.gain': [-18, 18],
  'peq.freq': [20, 20000],
  'peq.q': [0.1, 16],
  att: [-96, 0],
  fader: [OFF_DB, FADER_MAX],
  level: [OFF_DB, FADER_MAX],
  pan: [-63, 63],
  // FOCUS and Recall Safe rows are bit sets, not channel numbers
  'safe.ch': [0, 2 ** 20 - 1],
  'sel.ch': [0, 2 ** 20 - 1],
  freq: [20, 20000],
  q: [0.1, 16],
  threshold: [-54, 0],
  ratio: [1, 100],
  attack: [0, 120],
  release: [5, 4000],
  phones: [OFF_DB, 10],
  link: [0, 52],
  csr: [0, 100],
  route: [0, 127],
  tol: [0, 10],
  brightness: [1, 4],
  midiCh: [1, 16],
  consoleId: [0, 4],
  latency: [0.25, 5],
  bits: [16, 32],
  src: [-1, 47],
  ret: [OFF_DB, 10],
  ch: [-1, CHANNELS + 7], // after the channels: MONITOR A, B and PHONES inserts (rack.ts MON_INSERTS)
  tempo: [0, 3],
  tempos: [20, 300],
  keySrc: [-1, 167],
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
  slope: [-24, -6],
  'in.freq': [20, 2000],
  'in.gain': [GAIN_MIN, GAIN_MAX],
  sGain: SIDE,
  'out.gain': OUT_GAIN,
  ms: [0, 1000],
  range: [-60, 0],
  hold: [0, 2000],
  knee: [0, 5],
  key: [-1, CHANNELS - 1],
  dim: [-96, 0],
  spk: [-1, 81],
  group: [0, 7],
  gcRef: [GAIN_MIN, GAIN_MAX],
  hpf: [20, 20000],
  lpf: [20, 20000],
  freq2: [20, 20000],
  level2: [-96, 0],
  width: [0.1, 10],
  interval: [1, 30],
  inTrim: [-20, 20],
  dcaTrim: [-20, 20],
  outTrim: [-20, 20],
  inGain: [-96, 24],
  outGain: [-96, 24],
  outs: [-1, CHANNELS - 1],
  touchSense: [1, 5],
  contrast: [0, 15], lcd: [0, 15], bar: [0, 15], panel: [0, 15], screen: [1, 4],
  chTime: [0, 60], chOffset: [0, 60], dcaTime: [0, 60], dcaOffset: [0, 60], offset: [0, 99],
}

function repair<T>(factory: T, raw: unknown, key = ''): T {
  if (Array.isArray(factory)) {
    const list = Array.isArray(raw) ? raw : []
    return factory.map((f, i) => repair(f, list[i], key)) as T
  }
  if (factory !== null && typeof factory === 'object') {
    const obj = raw !== null && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {}
    const out: Record<string, unknown> = {}
    for (const [k, f] of Object.entries(factory)) out[k] = repair(f, obj[k], key === 'bands' || key === 'peq' || key === 'dyn1' || key === 'dyn2' || key === 'safe' || key === 'sel' || key === 'in' || key === 'out' ? `${key}.${k}` : k)
    if (key === 'fx') out.params = repairFxParams(String(out.type), obj.params)
    return out as T
  }
  if (typeof factory === 'number') {
    if (typeof raw !== 'number' || !Number.isFinite(raw)) return factory
    const r = RANGES[key] ?? RANGES[key.slice(key.indexOf('.') + 1)]
    return (r ? Math.min(r[1], Math.max(r[0], raw)) : raw) as T
  }
  return (typeof raw === typeof factory ? raw : factory) as T
}

export function parseDm7State(raw: unknown): Dm7State {
  const factory = createDm7State()
  if (raw === null || typeof raw !== 'object' || (raw as { version?: unknown }).version !== VERSION) return factory
  const out = { ...repair(factory, raw), version: VERSION }
  out.scenes = repairScenes((raw as { scenes?: unknown }).scenes, factory)
  // Recall Safe before 26 Dec 2026: a switch per channel and per MIX
  const safe = (raw as { safe?: { ch?: unknown[]; mix?: unknown[] } }).safe
  if (Array.isArray(safe?.mix)) {
    out.safe.chOn = out.safe.chOn.map((_, i) => safe.ch?.[i] === true)
    out.safe.outOn = out.safe.outOn.map((_, i) => safe.mix?.[i] === true)
  }
  Object.assign(out.dante, repairNet((raw as { dante?: unknown }).dante))
  out.io.aesFs = out.io.aesFs.map((f) => (AES_FS.includes(f) ? f : AES_FS[0]))
  out.ctl = repairCtl(out.ctl)
  // before 2 Jan 2027 one dimmer switch for both monitors, and no scene preview to come back from
  if ((raw as { monitor?: { dimB?: unknown } }).monitor?.dimB === undefined) out.monitor.dimB = out.monitor.dim
  out.ui.preview = false
  out.users = repairUsers((raw as { users?: unknown }).users)
  out.ui.roll = { ...factory.ui.roll }
  // MONITOR's MONO before 1 Jan 2027: one switch for both
  if ((raw as { monitor?: { mono?: unknown } }).monitor?.mono === true) for (const m of out.monitor.mon) m.mode = 'MONO'
  // output channels have 30 link groups (Channel Link p.339)
  for (const b of [...out.mixes, ...out.matrices]) b.link = Math.min(30, b.link)
  out.files = repairFiles((raw as { files?: unknown }).files)
  out.chLib = repairLib((raw as { chLib?: unknown }).chLib, factory.channels[0])
  return out
}

/** CH LIBRARY presets: a list of any length, each one's settings repaired against a new channel's. */
function repairLib(raw: unknown, blank: Channel): ChPreset[] {
  if (!Array.isArray(raw)) return []
  return raw.flatMap((p: Partial<ChPreset> | null) => {
    if (typeof p?.title !== 'string' || typeof p.data !== 'string') return []
    try {
      const { eq, hpf, lpf, dyn1, dyn2 } = repair(blank, JSON.parse(p.data))
      return [{ title: p.title, focus: typeof p.focus === 'string' ? p.focus : 'All', data: JSON.stringify({ eq, hpf, lpf, dyn1, dyn2 }) }]
    } catch {
      return []
    }
  })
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
  const blank: SceneEntry = { ...sceneEntry(1, ''), data: sceneData(factory) }
  const seen = new Set<number>()
  return raw
    .filter((e): e is Record<string, unknown> => e !== null && typeof e === 'object' && typeof (e as { no?: unknown }).no === 'number')
    .map((e) => {
      const out = repair(blank, e)
      const had = (e.data ?? {}) as Record<string, unknown>
      for (const k of ['patch', 'rack', 'bus', 'layer'] as const) if (!had[k]) delete out.data[k]
      if (!e.sel && Array.isArray(e.focusCats)) out.sel = oldFocus(e.focusCats as boolean[])
      return out
    })
    .filter((e) => !seen.has(e.no) && seen.add(e.no))
    .sort((a, b) => a.no - b.no)
}

/** FOCUS as the scenes stored before 26 Dec 2026 had it: eight categories for all channels. */
function oldFocus(cats: boolean[]): SceneFocus {
  const f = allFocus(true)
  const CATS = [['HA', 'D.Gain'], ['EQ'], ['DYN1', 'DYN2'], ['CH ON', 'Fader', 'Pan/To ST'], ['To MX1-12', 'To MX13-24', 'To MX25-36', 'To MX37-48', 'To MT1-12'], ['Name'], ['DCA Assign', 'Mute Assign']]
  const bits = CATS.flatMap((ids, k) => (cats[k] === false ? ids : [])).reduce((b, id) => b & ~(1 << FOCUS_PARAMS.indexOf(id)), ALL_BITS)
  f.ch = f.ch.map(() => bits)
  if (cats[7] === false) f.outOn = f.outOn.map(() => false)
  if (cats[6] === false) f.dcaOn = f.dcaOn.map(() => false)
  return f
}

/** The FOCUS screen's columns for an input channel (RM p.77; SURR is not here: no surround bus), an output and a DCA. */
export const FOCUS_PARAMS: readonly string[] = ['Patch', 'Name', 'HA', 'D.Gain', 'EQ', 'DYN1', 'DYN2', 'Delay', 'D.Out', 'Insert', 'DCA Assign', 'Mute Assign',
  'To MX1-12', 'To MX13-24', 'To MX25-36', 'To MX37-48', 'To MT1-12', 'CH ON', 'Fader', 'Pan/To ST']
export const OUT_PARAMS: readonly string[] = ['Patch', 'Name', 'CH ON', 'Fader', 'Pan/To ST', 'To MT1-12']
export const DCA_PARAMS: readonly string[] = ['Name', 'DCA ON', 'Fader']
export const ALL_BITS = (1 << 20) - 1
/** Rows of the FOCUS Output tab: MIX 1-48, MATRIX 1-12, STEREO A, STEREO B. */
export const OUT_ROWS = MIXES + MATRICES + 2

/** Recall Safe as delivered: no row on; a row turned on is safe with all its parameters. */
export function noSafe(): SceneFocus {
  const f = allFocus(true)
  const off = (l: boolean[]) => l.map(() => false)
  return { ...f, chOn: off(f.chOn), outOn: off(f.outOn), dcaOn: off(f.dcaOn), fx: off(f.fx), premium: off(f.premium), geq: off(f.geq), busType: false, link: false, layer: false }
}

export function allFocus(on: boolean): SceneFocus {
  const b = on ? ALL_BITS : 0
  return {
    chOn: times(CHANNELS, () => true), outOn: times(OUT_ROWS, () => true), dcaOn: times(DCAS, () => true), ch: times(CHANNELS, () => b), out: times(OUT_ROWS, () => b), dca: times(DCAS, () => b),
    fx: times(16, () => on), premium: times(PREMIUM_SLOTS, () => on), geq: times(16, () => on), busType: on, link: on, layer: false,
  }
}

/** An empty scene: everything in FOCUS, every fader in the fade. */
export function sceneEntry(no: number, title: string): Omit<SceneEntry, 'data'> {
  return {
    no, title, protect: false, comment: '', focus: false, sel: allFocus(true), fade: 0, fadeOn: false,
    fader: {
      ch: times(CHANNELS, () => true), dca: times(DCAS, () => true), ind: false, chTime: times(CHANNELS, () => 0), chOffset: times(CHANNELS, () => 0),
      fader: times(CHANNELS, () => true), pan: times(CHANNELS, () => false), dcaTime: times(DCAS, () => 0), dcaOffset: times(DCAS, () => 0),
    },
    play: false, song: '', songTitle: '', offset: 0, stamp: '',
  }
}

/** The mix data a scene stores (a deep copy). */
export function sceneData(s: Dm7State): SceneData {
  const { channels, mixes, matrices, stereo, mono, dcas, muteGroups, rack } = s
  const { inputs, inputsB, useB, outputs } = s.patch
  const { bank, bankC, layerL, layerC } = s.ui
  return JSON.parse(JSON.stringify({
    channels, mixes, matrices, stereo, mono, dcas, muteGroups, rack,
    patch: { inputs, inputsB, useB, outputs }, bus: { fixed: s.setup.fixed, pair: s.setup.pair }, layer: { bank, bankC, layerL, layerC },
  })) as SceneData
}
