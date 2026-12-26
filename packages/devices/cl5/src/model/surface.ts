// Surface state: what the top panel and the touch screen are showing.
// This is the operator's view of the console (selected channel, banks,
// current screen). Functions here mutate a draft (use with immer's produce).

import type { RackKind } from './rack'
import type { BandOnMemory, GeqRef } from './geq'
import type { PeqUnit } from './peq'
import type { PremiumRef, PremiumSnapshot } from './premium'
import type { SceneSlot, SceneSort } from './scene'
import type { GlobalPasteSel, GpTab } from './globalPaste'
import type { Assignment, KeyDraft, LoginTarget } from './userSetup'
import type { ClockFields, DateFormat, NetworkSetup } from './systemSetup'
import type { MidiPort } from './midi'
import type { PcEvent } from './midiTables'
import type { ConsoleId } from './danteSetup'
import type { SurroundCh } from './buses'
import type { SurroundPan } from './surroundPan'

export type MountMode = 'NO ASSIGN' | 'DEVICE LIST' | 'SUPPORTED DEVICE' | 'DVS' | 'MANUAL'
export interface DeviceSelect {
  slot: number
  mode: MountMode
  listIdx: number
  typeIdx: number
  unitId: number
  label: string
  inputs: number
  outputs: number
}

export type MidiGpiTab = 'MIDI SETUP' | 'PROGRAM CHANGE' | 'CONTROL CHANGE' | 'GPI' | 'FADER START'
import type { EqSettings } from './eq'
import type { DynamicsState } from './dynamics'
import { ALL_CHANNEL_IDS, MIX_COUNT, MATRIX_COUNT } from './ids'
import { bankStrips, BLOCK_A_BANKS, BLOCK_C_BANKS, centralogicBanks, isDca, pairOf, stripChannels, type StripTarget } from './banks'
import { SCENE_000 } from './scene000'
import { createSof, type SofState } from './sendsOnFader'
import type { SortSelection } from './chsort'
import { createRollOut, type RollOutState } from './rollOut'

export type MainScreen =
  | 'SELECTED_CHANNEL_VIEW'
  | 'OVERVIEW'
  | 'IO_DEVICE'
  | 'RACK'
  | 'MONITOR'
  | 'METER'
  | 'SETUP'
  | 'RECORDER'
  | 'SCENE'
  | 'HELP'

export type KnobFunction = 'gain' | 'pan' | 'assign'
export type BankMode = 'input' | 'output'

export interface CentralogicBankRef {
  mode: BankMode
  key: number
}

/** Popup windows in the main area (OM p19). */
export type Popup =
  /** category -1: show the category of the current patch */
  | { kind: 'PATCH_NAME'; channel: string; tab: 'patch' | 'icon' | 'name'; category: number }
  /** `scale`: the DELAY SCALE window is open (RM p19, p41). */
  | { kind: 'OUTPUT_PORT'; page: number; scale?: boolean }
  /** INPUT DELAY window (RM p40-42). */
  | { kind: 'INPUT_DELAY'; tab: '8ch' | '1-48' | '49-72'; scale?: boolean }
  /** `lib`: the DANTE INPUT PATCH LIBRARY window is open (RM p155 1). */
  | { kind: 'DANTE_INPUT_PATCH'; lib?: LibUi | null }
  /** GAIN/PATCH window (RM p29-32). */
  | { kind: 'GAIN_PATCH'; tab: '1ch' | '8ch' | '1-48' | '49-72' | 'output'; param: 'analog' | 'digital' | 'patch' }
  /** OUTPUT PATCH of an I/O device (RM p156). */
  | { kind: 'IO_OUTPUT_PATCH'; device: number }
  /** TO STEREO/MONO window (RM p34-35). */
  | { kind: 'TO_STEREO'; tab: '8ch' | '1-48' | '49-72' | 'output' }
  /** INSERT/DIRECT OUT window (RM p21-24). */
  | { kind: 'INSERT_DO'; tab: '1ch' | 'ins8' | 'do8' }
  /** BUS SETUP window: tab 0 = MIX 1-16, 1 = MIX 17-24/MATRIX (RM p223). */
  | { kind: 'BUS_SETUP'; tab: 0 | 1 }
  /** CH LINK MODE window (RM p77, p79) and its CH LINK SET window (RM p80). */
  | { kind: 'CH_LINK'; output: boolean; set: boolean; picked: string[] }
  /** CH JOB menu (RM p65). */
  | { kind: 'CH_JOB' }
  /**
   * RECALL SAFE MODE window (RM p74): `unit` is the channel shown ("CH5", "STIN2", "ST", "DCA3");
   * `global` opens the GLOBAL RECALL SAFE window.
   */
  | { kind: 'RECALL_SAFE'; unit: string; setBySel: boolean; global: boolean; focus?: SceneSlot }
  /** MIX MINUS window (RM p84-85): input units removed with [SEL], destination bus (0-23 MIX, 24-31 MATRIX). */
  | { kind: 'MIX_MINUS'; removed: string[]; dest: number | null }
  /** DCA ROLL-OUT window (RM p69); its settings live in SurfaceState.rollOut. */
  | { kind: 'DCA_ROLL_OUT' }
  /** CH COPY / MOVE / DEFAULT MODE windows (RM p81-84). */
  | ({ kind: 'CH_SORT' } & SortSelection)
  /** DCA/MUTE GROUP ASSIGN MODE window (RM p66, p71). */
  | { kind: 'GROUP_ASSIGN'; tab: 'dca' | 'mute'; group: number; muteSafe: boolean; nameEdit: boolean }
  /** MIX SEND / MATRIX SEND window for one destination (RM p38-39). */
  | { kind: 'SEND'; dest: number }
  /**
   * HPF/EQ window (RM p58-60). `range`: channels picked with the channel select buttons of the
   * 8ch or grid tabs (OM p24); empty means the selected channel. `confirm`: DEFAULT dialog (OM p26).
   */
  | { kind: 'EQ'; tab: ProcTab; range: string[]; confirm: boolean; lib: LibUi | null }
  /** DYNAMICS 1/2 window (RM p61-64); `keySource` opens KEY IN SOURCE SELECT (RM p63). */
  | { kind: 'DYNAMICS'; d: 0 | 1; tab: ProcTab; range: string[]; confirm: boolean; keySource: boolean; lib: LibUi | null }
  /** Channel library opened from the LIBRARY tab of SELECTED CHANNEL VIEW (RM p48, p57). */
  | { kind: 'CH_LIBRARY'; lib: LibUi }
  /** MONITOR, CUE, OSCILLATOR and TALKBACK windows (RM p105, p112, p115, p117). `oscTab`: ASSIGN tab of OSCILLATOR. */
  | { kind: 'MONITOR_WIN'; which: 'monitor' | 'cue' | 'osc' | 'talkback'; oscTab: OscTab }
  /** A window that is not drawn yet: shows only its title. */
  /** RACK MOUNTER / PREMIUM RACK MOUNTER (RM p128, p145): the module chosen before OK. */
  | { kind: 'RACK_MOUNTER'; rack: RackKind; n: number; module: string; mount: 'DUAL' | 'STEREO' }
  /**
   * GEQ EDIT (RM p129-131). assign: FADER ASSIGN group on the Centralogic faders; memory: group
   * last used per unit while the window is open; bandOn: restore memory of the band [ON] keys.
   */
  | { kind: 'GEQ_EDIT'; ref: GeqRef; assign: number | null; memory: Record<string, number>; bandOn: BandOnMemory | null; rta: boolean; hold: boolean; rackLink: boolean; lib: LibUi | null }
  /** EFFECT EDIT (RM p140-141) of EFFECT rack n; typeWin: the EFFECT TYPE window is open. */
  | { kind: 'EFFECT_EDIT'; n: number; typeWin: boolean; lib: LibUi | null; confirm: boolean }
  /** PEQ EDIT (RM p132-134): the 8PEQ page or the HPF/LPF NOTCH page. */
  | { kind: 'PEQ_EDIT'; ref: GeqRef; page: 'peq' | 'filter'; rta: boolean; hold: boolean; rackLink: boolean; lib: LibUi | null; confirm: boolean }
  /** PREMIUM RACK window of a processor unit (RM p146-152). */
  | { kind: 'PREMIUM_EDIT'; ref: PremiumRef; lib: LibUi | null; confirm: boolean }
  /** AUTOMIXER window (RM p135-137): channels 1-8 or 9-16 in the channel control field; reset dialog. */
  | { kind: 'AUTOMIXER_EDIT'; bank: 0 | 1; confirm: boolean }
  /**
   * SCENE STORE window (RM p87): destination numbers, title and comment being edited, the field
   * the keyboard writes to, and the STORE CONFIRMATION dialog.
   */
  | { kind: 'SCENE_STORE'; numbers: number[]; title: string; comment: string; field: 'title' | 'comment'; confirm: boolean }
  /** SCENE TITLE EDIT / SCENE COMMENT EDIT windows (RM p88 4, p91 3-4). */
  | { kind: 'SCENE_TEXT'; n: number; field: 'title' | 'comment'; text: string }
  /** CONFIRMATION dialogs of the scene operations (RM p89-92). */
  | { kind: 'SCENE_CONFIRM'; action: SceneAction; numbers: number[]; held?: string[] }
  /** FADE TIME window (RM p97) of a scene or the CURRENT SETTING: the channels and time being set, applied with OK. */
  | { kind: 'SCENE_FADE'; slot: SceneSlot; targets: string[]; time: number }
  /** SONG SELECT window of PLAYBACK LINK (RM p100). */
  | { kind: 'SONG_SELECT'; slot: SceneSlot; offset: number }
  /** GLOBAL PASTE window (RM p93-94): tab, selection, SET BY SEL, destination FROM/TO (knobs 7 and 8). */
  | { kind: 'GLOBAL_PASTE'; tab: GpTab; sel: GlobalPasteSel; setBySel: boolean; from: number; to: number; sendWin: boolean; pasted: number[] | null }
  /** USER SETUP window (RM p193-209). */
  | {
      kind: 'USER_SETUP'
      tab: UserSetupTab
      forGuest: boolean
      /** USER DEFINED KEY / KNOB SETUP or ASSIGNABLE ENCODER SETUP window in progress. */
      assign: { what: 'key' | 'knob' | 'encoder'; index: number; x: Assignment; col: 0 | 1 | 2 } | null
      /** CUSTOM FADER page: bank ("A1"…, "MASTER") and the selected fader; fader assign select window. */
      bank: string
      fader: number
      faderSelect: boolean
      /** USER LEVEL page: channel shown, SET BY SEL, RACK USER LEVEL window. */
      levelUnit: string
      levelSetBySel: boolean
      rackWin: boolean
      confirm: 'clearKeys' | 'clearFaders' | null
    }
  /** SAVE/LOAD window (RM p211-216; the site saves and opens a JSON file instead of the USB drive): last message. */
  | { kind: 'SAVE_LOAD'; message: string | null; withDante?: boolean; row?: number }
  /** LOGIN window (RM p191): the chosen user; `password` = the password keyboard is open. */
  | { kind: 'LOGIN'; sel: LoginTarget | null; password: boolean }
  /** PASSWORD CHANGE (RM p189, p192): the current password is asked first when one is set. */
  | { kind: 'PASSWORD_CHANGE'; checked: boolean }
  /** COMMENT EDIT of the logged-in User (RM p186 3). */
  | { kind: 'COMMENT_EDIT' }
  /** CREATE USER KEY window (RM p190), its keyboard field and the CREATE KEY destination window. */
  | {
      kind: 'CREATE_USER_KEY'
      draft: KeyDraft
      field: 'name' | 'comment' | 'password' | null
      levelUnit: string
      levelSetBySel: boolean
      rackWin: boolean
      dest: boolean
      slot: number | null
      confirm: boolean
    }
  /** SAVE KEY window (RM p193): destination slot and the overwrite confirmation. */
  | { kind: 'SAVE_KEY'; slot: number | null; confirm: boolean }
  /** DATE/TIME window (RM p225): the fields and formats being edited; OK applies them. */
  | { kind: 'DATE_TIME'; f: ClockFields; dateFormat: DateFormat; time24: boolean }
  /** NETWORK window (RM p226): the addresses being edited; OK applies them. */
  | { kind: 'NETWORK'; net: NetworkSetup }
  /** AUTHORIZATION window of CONSOLE LOCK when the user has a password (RM p188). */
  | { kind: 'LOCK_AUTH' }
  /** WORD CLOCK/SLOT SETUP window (RM p219). */
  | { kind: 'WORD_CLOCK' }
  /** CASCADE window (RM p221-222): IN/OUT PATCH tab; the bus whose PORT SELECT window is open. */
  /** MIDI/GPI screen (RM p165-172, p237-242): its tab and the MIDI SETUP port/channel window in progress. */
  | {
      kind: 'MIDI_GPI'
      tab: MidiGpiTab
      select: { what: 'port' | 'ch'; dir: 'tx' | 'rx'; port: MidiPort } | null
      /** GPI IN / OUT SETUP window in progress (RM p238, p240). */
      gpiAssign: { dir: 'in' | 'out'; port: number; x: Assignment; col: 0 | 1 | 2 } | null
      /** FADER START: the GPI OUT port being set. */
      fsPort: number
      /** PROGRAM CHANGE / CONTROL CHANGE lists: the highlighted row (scroll knob, RM p169 4, p171 6). */
      pcScroll: number
      ccScroll: number
      /** MIDI PROGRAM CHANGE window (RM p170) and MIDI CONTROL CHANGE window (RM p172) in progress. */
      pcEdit: { ch: number; no: number; e: PcEvent } | null
      ccEdit: { no: number; x: Assignment; col: 0 | 1 | 2 } | null
    }
  /** DANTE SETUP window (RM p226-234). */
  | {
      kind: 'DANTE_SETUP'
      tab: 'SETUP' | 'DEVICE MOUNT' | 'REMOTE HA ASSIGN'
      /** CONSOLE ID / SECONDARY PORT changed but not applied yet (RM p228). */
      pending: { consoleId: ConsoleId; secondary: 'DAISY CHAIN' | 'REDUNDANT' } | null
      confirm: boolean
      /** DEVICE SELECT window (RM p231-233). */
      select: DeviceSelect | null
      /** DANTE REMOTE HA SELECT window (RM p234): chosen device ID (null = NO ASSIGN). */
      haSelect: { slot: number; device: number | null; withRecall: boolean } | null
    }
  /** RECORDER: CH SELECT window of a recorder input or output (RM p174), NUENDO LIVE SETUP window (RM p184). */
  | { kind: 'REC_SELECT'; which: 'in' | 'out'; side: 'L' | 'R'; category: number }
  | { kind: 'NUENDO_SETUP' }
  /** I/O DEVICE EXTERNAL HA page: EXTERNAL HA PORT SELECT and EXTERNAL HA windows (RM p163-164). */
  | { kind: 'EXHA_PORT' }
  | { kind: 'EXHA_EDIT'; rack: number }
  /** SURROUND SETUP window (RM p187): the mode and MIX1-6 channels being set, and the APPLY confirmation. */
  | { kind: 'SURROUND_SETUP'; on: boolean; assign: SurroundCh[]; confirm: boolean }
  /** SURROUND PAN window (RM p46): tab and the COPY buffer. */
  | { kind: 'SURROUND_PAN'; tab: 'ch1' | 'ch48' | 'ch72'; clip: SurroundPan | null }
  | { kind: 'CASCADE'; tab: 'in' | 'out'; bus: string | null; category: number }
  | { kind: 'STUB'; title: string }

/**
 * Library window state (OM p24-26): highlighted number, the LIBRARY STORE / TITLE EDIT
 * keyboard window and the confirmation dialog.
 */
export interface LibUi {
  sel: number
  keyboard: 'store' | 'title' | null
  confirm: 'store' | 'clear' | null
}

export function createLibUi(sel: number): LibUi {
  return { sel, keyboard: null, confirm: null }
}

/** ASSIGN tabs of the OSCILLATOR window and screen field (RM p117-118). */
export type OscTab = 'in1' | 'in2' | 'out'

/** Tabs of the HPF/EQ and DYNAMICS windows (RM p58-64). */
export type ProcTab = '1ch' | '8ch' | '1-48' | '49-72' | 'output'

/** CH SELECT window opened from OUTPUT PORT (RM p19-20). */
export interface ChSelect {
  port: string
  category: number
}

/**
 * PORT SELECT window opened from DANTE INPUT PATCH or an I/O device OUTPUT PATCH (RM p155),
 * or from the INSERT OUT / INSERT IN / DIRECT OUT PATCH buttons (RM p23, p25).
 */
export interface PortSelect {
  target:
    | { kind: 'danteIn'; ch: number }
    | { kind: 'ioOut'; device: number; jack: number }
    | { kind: 'insOut' | 'insIn'; ch: string; n: 1 | 2 }
    | { kind: 'doOut'; ch: string }
    /** MONITOR OUT / CUE OUT PATCH: output ports of a monitor source, several allowed (RM p106, p113). */
    | { kind: 'monOut'; source: string }
    /** INPUT TO TALKBACK patch (RM p115). */
    | { kind: 'tbIn' }
  /** -1: the category of the current port */
  category: number
}

export type IoTab = 'dante' | 'io' | 'amp' | 'wireless' | 'exha'

export interface SurfaceState {
  /** CONSOLE LOCK (RM p210): every control but MONITOR LEVEL is inoperable, the screen shows CONSOLE LOCK. */
  locked: boolean
  /** Channel controlled by the SELECTED CHANNEL section (OM p28). */
  selected: string
  blockABank: number
  blockCBank: number
  centralogic: {
    /** Which label column the Bank Select keys use ([INPUT]/[OUTPUT], OM p13). */
    mode: BankMode
    /** Bank on the Centralogic faders, [ON], [CUE] and [SEL] keys. */
    faderBank: CentralogicBankRef
    /** Bank shown on the OVERVIEW screen and multifunction knobs. */
    overviewBank: CentralogicBankRef
    /** Faders retained by holding a Bank Select key for 2 seconds (OM p28). */
    retained: boolean
  }
  /** [GAIN/PAN/ASSIGN] key per block (OM p11). Block C's key also drives the Master section on CL5 (OM p15). */
  knobFunction: { A: KnobFunction; C: KnobFunction }
  /** SELECTED CHANNEL [MIX1-16] / [MIX17-24/MATRIX] key (OM p12). */
  sendBank: 0 | 1
  screen: MainScreen
  /** Most recent of SELECTED CHANNEL VIEW / OVERVIEW, to return to (OM p20). */
  lastMixScreen: 'SELECTED_CHANNEL_VIEW' | 'OVERVIEW'
  /** On-screen knob row selected for the multifunction knobs (OM p18), on OVERVIEW or in a popup. */
  overviewFocus: string | null
  /** SENDS ON FADER mode (OM p30). */
  sof: SofState
  /** APPLY TO ALL INPUT / OUTPUT in the INSERT/DIRECT OUT window (RM p21). */
  insertApplyAll: { input: boolean; output: boolean }
  /** The on-screen knob that was touched (pink frame); the rest of its row gets a white frame (OM p18, p20). */
  focusKnob: string | null
  /** DCA/MUTE field tab on SELECTED CHANNEL VIEW (RM p11). */
  dcaMuteTab: 'dca' | 'mute'
  /** DCA Roll-out (RM p68-69). */
  rollOut: RollOutState
  popup: Popup | null
  /** Buffer memory of the EQ and dynamics tool buttons (OM p26-27). */
  eqBuffer: EqSettings | null
  dynBuffer: DynamicsState | null
  geqBuffer: number[] | null
  peqBuffer: PeqUnit | null
  /** COPY buffer of the PREMIUM RACK windows (RM p146 screenshot). */
  premiumBuffer: PremiumSnapshot | null
  /** ASSIST button of the PREMIUM RACK windows (RM p146 1); lit on every screenshot. TODO(verify) */
  premiumAssist: boolean
  /** Effect COPY buffer (RM p141 tool buttons). */
  fxBuffer: { type: string; params: Record<string, number | string>; mixBal: number } | null
  chSelect: ChSelect | null
  portSelect: PortSelect | null
  /** VIRTUAL RACK tab (RM p125). */
  rackTab: 'geq1' | 'geq2' | 'fx' | 'premium'
  /** CH SELECT window of a rack INPUT/OUTPUT PATCH button (RM p126): the rack port. */
  rackSelect: { port: string; category: number } | null
  /** I/O DEVICE screen tab and the device shown on the I/O tab (RM p154-156). */
  io: { tab: IoTab; device: number }
  /**
   * Scene memory operator state (RM p86-92): E symbol, the selected number, MULTI SELECT with its
   * anchor, the list sort and the right-hand tab of SCENE LIST.
   */
  scene: { edited: boolean; selectNumber: number; multi: boolean; anchor: number | null; sort: SceneSort; tab: SceneTab }
  /**
   * USER DEFINED key states (RM p197-203): the key held down, ALTERNATE mode, GAIN KNOB FUNCTION,
   * BRIGHTNESS bank B, GPI OUT ports, PAGE CHANGE bookmarks per key, FADER BANK SNAPSHOT and tap
   * tempo presses.
   */
  userKeys: {
    held: number | null
    alt: boolean
    gainDigital: boolean
    brightnessB: boolean
    gpi: boolean[]
    bookmarks: Record<number, { screen: MainScreen; popup: Popup | null; selected?: string }>
    snapshot: { a: number; c: number; centralogic: SurfaceState['centralogic'] } | null
    taps: number[]
    /** SELECTED CH ASSIGN settings stored per key ("bank:key"), recalled by pressing the key (RM p200-202). */
    assignMemo: Record<string, string[]>
  }
}

export type UserSetupTab = 'PREFERENCE' | 'USER DEFINED KEYS' | 'USER DEFINED KNOBS' | 'CUSTOM FADER' | 'USER LEVEL'

export type SceneAction = 'recall' | 'copy' | 'paste' | 'clear' | 'cut' | 'insert'

export type SceneTab = 'COMMENT' | 'FOCUS' | 'FADE TIME' | 'GPI OUT' | 'PLAYBACK LINK'

/** Scene numbers the SCENE LIST operations act on: the selection, or the MULTI SELECT range. */
export function sceneTargets(s: SurfaceState): number[] {
  const { selectNumber: n, anchor } = s.scene
  if (anchor === null || anchor === n) return [n]
  const [a, b] = anchor < n ? [anchor, n] : [n, anchor]
  return Array.from({ length: b - a + 1 }, (_, i) => a + i)
}

export function createInitialSurface(): SurfaceState {
  const clBank = { mode: SCENE_000.centralogicBank.mode, key: SCENE_000.centralogicBank.key }
  return {
    selected: 'CH1',
    locked: false,
    blockABank: BLOCK_A_BANKS.findIndex((b) => b.label === SCENE_000.blockABank),
    blockCBank: BLOCK_C_BANKS.findIndex((b) => b.label === SCENE_000.blockCBank),
    centralogic: { mode: clBank.mode, faderBank: { ...clBank }, overviewBank: { ...clBank }, retained: false },
    knobFunction: { A: 'gain', C: 'gain' }, // TODO(verify)
    sendBank: 0,
    screen: 'SELECTED_CHANNEL_VIEW', // OM p20 shows this screen at Initial Data. TODO(verify) power-on screen
    lastMixScreen: 'SELECTED_CHANNEL_VIEW',
    overviewFocus: null,
    insertApplyAll: { input: false, output: false }, // TODO(verify) power-on state
    sof: createSof(),
    focusKnob: null,
    dcaMuteTab: 'dca',
    rollOut: createRollOut(),
    popup: null,
    eqBuffer: null,
    dynBuffer: null,
    geqBuffer: null,
    peqBuffer: null,
    premiumBuffer: null,
    premiumAssist: true,
    fxBuffer: null,
    chSelect: null,
    portSelect: null,
    rackTab: 'geq1', // TODO(verify) tab shown first
    rackSelect: null,
    io: { tab: 'dante', device: 1 },
    scene: { edited: false, selectNumber: 0, multi: false, anchor: null, sort: { key: 'NO', desc: false }, tab: 'COMMENT' },
    userKeys: { held: null, alt: false, gainDigital: false, brightnessB: false, gpi: Array(5).fill(false), bookmarks: {}, snapshot: null, taps: [], assignMemo: {} },
  }
}

export function centralogicStrips(ref: CentralogicBankRef): StripTarget[] {
  return bankStrips(centralogicBanks(ref.mode)[ref.key])
}

/**
 * [SEL] key on a strip. A stereo pair strip alternates between L and R on
 * each press (OM p11, p15). DCA strips do not change the selected channel.
 */
export function pressSel(s: SurfaceState, target: StripTarget): void {
  if (target === '' || isDca(target)) return
  const [left, right] = stripChannels(target)
  if (left === undefined) return // the MONITOR fader
  if (right === undefined) {
    s.selected = left
    return
  }
  s.selected = s.selected === left ? right : left
}

/** True if the strip's [SEL] LED should be lit. */
export function isStripSelected(s: SurfaceState, target: StripTarget): boolean {
  if (target === '') return false
  return target === s.selected || pairOf(s.selected) === target
}

/** Channel select field in the function access area: left half = previous, right half = next (OM p20). */
export function stepSelected(s: SurfaceState, delta: 1 | -1): void {
  const i = ALL_CHANNEL_IDS.indexOf(s.selected)
  const n = ALL_CHANNEL_IDS.length
  s.selected = ALL_CHANNEL_IDS[(i + delta + n) % n]
}

/** METER screen: pressing a meter group assigns its fader bank to the Centralogic section (RM p120 NOTE). */
export function assignCentralogicFromMeter(s: SurfaceState, mode: BankMode, key: number): void {
  s.centralogic.mode = mode
  pressCentralogicBank(s, key, false)
}

/**
 * Centralogic Bank Select key. A short press assigns the bank and shows the
 * OVERVIEW screen. Holding for 2 s retains the faders; while retained, a
 * short press only changes the OVERVIEW channels (not to a DCA bank).
 * Holding again releases the retain (OM p28, p29).
 */
export function pressCentralogicBank(s: SurfaceState, key: number, long: boolean): void {
  const ref = { mode: s.centralogic.mode, key }
  const strips = centralogicStrips(ref)
  const cl = s.centralogic
  if (long) {
    if (cl.retained) {
      cl.retained = false
      cl.faderBank = ref
      cl.overviewBank = { ...ref }
    } else {
      cl.retained = true
      cl.faderBank = ref
      if (!strips.some(isDca)) cl.overviewBank = { ...ref }
    }
  } else if (cl.retained) {
    if (strips.some(isDca)) return
    cl.overviewBank = ref
  } else {
    cl.faderBank = ref
    cl.overviewBank = { ...ref }
  }
  if (!(s.screen === 'HELP' || s.screen === 'METER' || s.screen === 'SCENE')) {
    // OVERVIEW does not open while HELP, METER or SCENE is shown (OM p21)
    showMixScreen(s, 'OVERVIEW')
  }
}

export function showMixScreen(s: SurfaceState, screen: 'SELECTED_CHANNEL_VIEW' | 'OVERVIEW'): void {
  s.screen = screen
  s.lastMixScreen = screen
}

/**
 * Function access area buttons. Pressing the highlighted button again
 * returns to the last SELECTED CHANNEL VIEW or OVERVIEW screen (OM p20).
 */
export function pressFunctionButton(s: SurfaceState, screen: MainScreen): void {
  closePopup(s)
  if (s.screen === screen) s.screen = s.lastMixScreen
  else s.screen = screen
}

/** Index range of the 16 SEND knobs for the current SELECTED CHANNEL send bank (OM p12). */
export function sendKnobIndices(sendBank: 0 | 1): number[] {
  if (sendBank === 0) return Array.from({ length: 16 }, (_, i) => i)
  return [...Array.from({ length: MIX_COUNT - 16 }, (_, i) => 16 + i), ...Array.from({ length: MATRIX_COUNT }, (_, i) => MIX_COUNT + i)]
}

/** Label for send index i on an input channel ("MIX 3", "MATRIX 2"). */
export function sendLabel(i: number): string {
  return i < MIX_COUNT ? `MIX${i + 1}` : `MATRIX${i - MIX_COUNT + 1}`
}

/** SCENE MEMORY [INC]/[DEC] (OM p14). Scene numbers 000-300 (RM p86). */
export function changeSceneSelect(s: SurfaceState, delta: number, extend = false): void {
  // MULTI SELECT on, or the knob pressed while turning, selects a range (RM p87 NOTE)
  if (extend || s.scene.multi) s.scene.anchor ??= s.scene.selectNumber
  else s.scene.anchor = null
  s.scene.selectNumber = Math.min(300, Math.max(0, s.scene.selectNumber + delta))
}

/**
 * ALTERNATE FUNCTION LATCH ends when the screen changes or a window opens (RM p197); while a key
 * is held (UNLATCH: ALT only lasts while held) it stays.
 */
export function endAltLatch(prev: SurfaceState, next: SurfaceState): SurfaceState {
  if (!next.userKeys.alt || !prev.userKeys.alt || next.userKeys.held !== null) return next
  const opened = !!next.popup && next.popup.kind !== prev.popup?.kind
  if (next.screen === prev.screen && !opened) return next
  return { ...next, userKeys: { ...next.userKeys, alt: false } }
}

export function openPopup(s: SurfaceState, popup: Popup): void {
  // Opening DCA/MUTE GROUP ASSIGN MODE or RECALL SAFE MODE ends DCA Roll-out mode (RM p68 NOTE)
  if (popup.kind === 'GROUP_ASSIGN' || popup.kind === 'RECALL_SAFE') s.rollOut.dca = null
  s.popup = popup
  s.chSelect = null
  s.portSelect = null
  s.rackSelect = null
  s.overviewFocus = null
  s.focusKnob = null
}

export function closePopup(s: SurfaceState): void {
  s.popup = null
  s.chSelect = null
  s.portSelect = null
  s.rackSelect = null
  s.overviewFocus = null
  s.focusKnob = null
}
