// The Rio3224-D3 front panel as a pure state machine: which screen the LCD shows, what is selected,
// and what every key and encoder action does (Reference Manual, "RM p.", pages 13-31).

import {
  AES_OUTS,
  ANALOG_OUTS,
  createRio3224D3State,
  defaultDantePort,
  defaultHa,
  defaultOut,
  DELAY_MAX,
  DIMMER_MS,
  DIMMERS,
  FAN_SPEEDS,
  FUNCTION_LIST_MAX,
  GAIN_MAX,
  GAIN_MIN,
  HPF_FREQS,
  IMPEDANCES,
  INITIALIZE,
  INPUTS,
  isIpv4,
  LED_ACTIONS,
  LED_COLORS,
  NETWORK_MODES,
  OUT_GAIN_MAX,
  OUT_GAIN_MIN,
  PHONES_L,
  PHONES_R,
  SEC_PORTS,
  START_UP_MODES,
  unitIdText,
  type PortAddress,
  type Rio3224D3State,
  type SetupParams,
} from './state'

/** Meter ports: 0-31 INPUT, 32-47 OUTPUT, 48-55 AES. */
export const METER_PORTS = INPUTS + ANALOG_OUTS + AES_OUTS
export const OUT_BASE = INPUTS
export const AES_BASE = INPUTS + ANALOG_OUTS
/** PHONES/METER cycles PHONES → IN 1-8 … IN 25-32 → OUT 1-8, 9-16 → AES 1-8 (RM p.16). */
export const METER_PAGES = ['IN1-8', 'IN9-16', 'IN17-24', 'IN25-32', 'OUT1-8', 'OUT9-16', 'AES1-8'] as const
export const meterPageOf = (port: number) => Math.floor(port / 8)

export const portName = (p: number) => (p < OUT_BASE ? `IN${p + 1}` : p < AES_BASE ? `OUT${p - OUT_BASE + 1}` : `AES${p - AES_BASE + 1}`)
/** Index into Rio3224D3State.out of an output or AES port. */
export const outIndex = (p: number) => p - OUT_BASE
export const sourcePort = (src: string): number | null => {
  const m = /^(IN|OUT|AES)(\d+)$/.exec(src)
  if (!m) return null
  const n = +m[2] - 1
  return m[1] === 'IN' ? n : m[1] === 'OUT' ? OUT_BASE + n : AES_BASE + n
}

export const MENU_TOP = ['SETUP', 'CONTROL', 'SYSTEM', 'DANTE'] as const
export type MenuName = (typeof MENU_TOP)[number]

/** SETUP pages in encoder order (RM p.19). */
export const SETUP_PAGES = [
  'UNIT ID', 'START UP', 'SEC.PORT', 'FAN SPEED', 'BRIGHTNESS', 'CONTRAST',
  'LED COLOR', 'LED ACTION', 'DIMMER', 'IMPEDANCE', 'REBOOT', 'INITIALIZE',
] as const
/** CONTROL pages (RM p.20): NW PORT then DANTE PORT, four items each. */
export const CONTROL_ITEMS = ['NETWORK MODE', 'IP ADDRESS', 'SUBNET MASK', 'DEFAULT GW'] as const
export const CONTROL_PAGES = 8
/** SYSTEM pages (RM p.21). */
export const SYSTEM_PAGES = ['NAME', 'MODEL VER', 'HAAD VER', 'DANTE VER', 'SYSTEM', 'SYNC', 'LICENSE'] as const
/** DANTE pages (RM p.22). */
export const DANTE_PAGES = [
  'DANTE NAME', 'S.RATE', 'ENCODING', 'LATENCY', 'P.LEADER', 'SEC.PORT',
  'PRIMARY', 'SECONDARY', 'DEV.LOCK', 'AES67 MODE', 'DDM STATE',
] as const
const PAGE_COUNT: Record<MenuName, number> = { SETUP: SETUP_PAGES.length, CONTROL: CONTROL_PAGES, SYSTEM: SYSTEM_PAGES.length, DANTE: DANTE_PAGES.length }

export const IN_PARAMS = ['GAIN', '48V', 'HPF', 'HPF F', 'GC'] as const
export const OUT_PARAMS = ['GAIN', 'PHS', 'DLY', 'DELAY'] as const
/** On PHONES the INPUT source has no GC ("use the METER screen", RM p.28). */
export const PHONES_IN_PARAMS = ['GAIN', '48V', 'HPF', 'HPF F'] as const

export type Screen =
  | { kind: 'HOME' }
  | { kind: 'PHONES' }
  | { kind: 'METER'; page: number }
  | { kind: 'EDIT'; port: number; param: number; from: 'METER' | 'PHONES'; pending: boolean | null }
  | { kind: 'MENU' }
  | { kind: 'PAGE'; menu: MenuName; page: number }
  | { kind: 'FLIST' }

export type Popup =
  | { kind: 'icon'; icon: StatusIcon }
  | { kind: 'msg'; lines: string[]; until: number }
  /** A question with buttons; `sel` is the highlighted button. */
  | { kind: 'ask'; lines: string[]; buttons: string[]; sel: number; then: AskThen }
  | { kind: 'contbright'; param: 0 | 1 }

type AskThen =
  | { do: 'reboot' }
  | { do: 'init'; what: number }
  | { do: 'rebootAfterInit' }
  | { do: 'assign'; name: string }
  | { do: 'remove'; index: number }
  | { do: 'none' }

export type StatusIcon = 'ERROR' | 'INFORMATION' | 'PANEL LOCK' | 'REMOTE ONLY' | 'MUTE' | 'DAISY CHAIN'

export interface PanelState {
  screen: Screen
  popup: Popup | null
  /** HOME: the status bar icon picked with the encoder (index into the shown icons). */
  homeIcon: number | null
  menuSel: number
  /** The page of each menu last shown. */
  pages: Record<MenuName, number>
  /** SETUP / CONTROL value being edited (not yet confirmed), or null. */
  editValue: number | null
  /** CONTROL: IP octet being edited, with the four octets. */
  ipEdit: { octet: number; values: number[] } | null
  /** LICENSE text highlighted and scrolled with the encoder (RM p.21). */
  license: { on: boolean; scroll: number }
  meterSel: number
  phonesSide: 'L' | 'R'
  flistSel: number
  /** Next FUNCTION LIST entry the [FUNCTION] key recalls. */
  fnNext: number
  /** Port Identify: the port whose LEDs light up once (RM p.26). */
  identify: { port: number; until: number } | null
  lastOp: number
  peaks: number[]
  /** Inputs and outputs muted after a REFRESH with MUTE start-up, until a console sends the HA settings (RM p.29). */
  muted: boolean
  /** Set by the mixer (RM p.34): INPUT and OUTPUT parameters are read-only here. Stays when the connection is lost; off after a power cycle. */
  remoteOnly: boolean
  /** The LCD is dark while the unit starts or reboots. */
  bootUntil: number
  /** "SYNCHRONIZING WITH CONSOLE OR CONTROLLER" shows until then while muted (RM p.29, p.36: up to 45 seconds). */
  syncUntil: number
}

/** RM p.36: synchronization "may take up to 45 seconds". TODO(verify) the message's end without a console. */
export const SYNC_MS = 45_000

export const createPanelState = (now = 0): PanelState => ({
  screen: { kind: 'HOME' },
  popup: null,
  homeIcon: null,
  menuSel: 0,
  pages: { SETUP: 0, CONTROL: 0, SYSTEM: 0, DANTE: 0 },
  editValue: null,
  ipEdit: null,
  license: { on: false, scroll: 0 },
  meterSel: 0,
  phonesSide: 'L',
  flistSel: 0,
  fnNext: 0,
  identify: null,
  lastOp: now,
  peaks: Array(METER_PORTS).fill(-Infinity),
  muted: false,
  remoteOnly: false,
  bootUntil: 0,
  syncUntil: 0,
})

export type Key = 'pm' | 'fn' | 'mh' | 'bk' | 'enc'

export type Action =
  | { type: 'key'; key: Key; long?: boolean }
  | { type: 'turn'; delta: number }
  /** [MENU/HOME] held: the Contrast/Brightness popup (RM p.23). */
  | { type: 'cbOpen' }
  | { type: 'cbClose' }
  | { type: 'cbNext' }
  | { type: 'cbTurn'; delta: number }
  /** [MENU/HOME] + [Back] held 3 s (RM p.24). */
  | { type: 'lock' }
  | { type: 'power'; held?: Partial<Record<Key, boolean>> }
  | { type: 'active48v' }
  /** The console finished sending the HA settings (ends the start-up mute). */
  | { type: 'synced' }
  /** The mixer's REMOTE ONLY button. */
  | { type: 'remoteOnly'; on: boolean }

export interface Both {
  dev: Rio3224D3State
  ui: PanelState
}

export const MSG_MS = 2000
export const IDENTIFY_MS = 1000
/** TODO(verify): how long the unit takes to start / reboot. */
export const BOOT_MS = 3000

/** Icons shown on the home screen's status bar (RM p.15), in drawing order. */
export function statusIcons(dev: Rio3224D3State, ui: PanelState): StatusIcon[] {
  const icons: StatusIcon[] = []
  if (dev.panelLock) icons.push('PANEL LOCK')
  // its place on the screen is the lock's too, which goes first (RM p.34)
  else if (ui.remoteOnly) icons.push('REMOTE ONLY')
  if (ui.muted) icons.push('MUTE')
  if (dev.setup.secPort === 0) icons.push('DAISY CHAIN')
  return icons
}

export const ICON_TEXT: Record<StatusIcon, string[]> = {
  ERROR: ['AN ERROR', 'HAS OCCURRED'],
  INFORMATION: ['THERE IS A', 'NOTIFICATION'],
  'PANEL LOCK': ['PANEL LOCK', 'IS ENABLED'],
  'REMOTE ONLY': ['REMOTE ONLY', 'IS ENABLED'],
  MUTE: ['MUTED'],
  'DAISY CHAIN': ['SECONDARY PORT', 'DAISY CHAIN'],
}

/** Effective display / colour bar brightness 0…20: DIMMER caps it at 10 after its time (RM p.20). */
export function brightnessNow(dev: Rio3224D3State, ui: PanelState, now: number): number {
  const b = dev.setup.brightness
  return now - ui.lastOp >= DIMMER_MS[dev.setup.dimmer] ? Math.min(b, 10) : b
}
export const dimmed = (dev: Rio3224D3State, ui: PanelState, now: number) => now - ui.lastOp >= DIMMER_MS[dev.setup.dimmer]
export const lcdOn = (dev: Rio3224D3State, ui: PanelState, now: number) => dev.power && now >= ui.bootUntil

const wrap = (v: number, n: number) => ((v % n) + n) % n
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v))
const msg = (lines: string[], now: number): Popup => ({ kind: 'msg', lines, until: now + MSG_MS })
const identify = (ui: PanelState, port: number, now: number): PanelState => ({ ...ui, identify: { port, until: now + IDENTIFY_MS } })

export function apply(s: Both, a: Action, now: number): Both {
  const { dev } = s
  let ui = s.ui
  if (a.type === 'power') return power(s, a.held ?? {}, now)
  if (a.type === 'active48v') return { dev: { ...dev, active48v: !dev.active48v }, ui }
  if (a.type === 'synced') return { dev, ui: { ...ui, muted: false } }
  if (a.type === 'remoteOnly') return { dev, ui: { ...ui, remoteOnly: a.on } }
  if (!dev.power || now < ui.bootUntil) return s

  // after the DIMMER time the first operation only brings the display back. TODO(verify)
  const wasDimmed = dimmed(dev, ui, now) && brightnessNow(dev, ui, now) < dev.setup.brightness
  ui = { ...ui, lastOp: now }
  if (wasDimmed && a.type !== 'cbClose') return { dev, ui }

  if (a.type === 'lock') {
    const locked = !dev.panelLock
    return { dev: { ...dev, panelLock: locked }, ui: { ...ui, popup: msg(['FRONT PANEL', locked ? 'LOCKED' : 'UNLOCKED'], now), screen: { kind: 'HOME' }, homeIcon: null } }
  }
  if (a.type === 'cbOpen') {
    // opening it sets CONTRAST and BRIGHTNESS back to their initial values (RM p.23)
    return { dev: { ...dev, setup: { ...dev.setup, contrast: 10, brightness: 20 } }, ui: { ...ui, popup: { kind: 'contbright', param: 0 } } }
  }
  if (a.type === 'cbClose') return { dev, ui: ui.popup?.kind === 'contbright' ? { ...ui, popup: null } : ui }
  if (a.type === 'cbNext' || a.type === 'cbTurn') {
    if (ui.popup?.kind !== 'contbright') return { dev, ui }
    if (a.type === 'cbNext') return { dev, ui: { ...ui, popup: { kind: 'contbright', param: ui.popup.param === 0 ? 1 : 0 } } }
    const key = ui.popup.param === 0 ? 'contrast' : 'brightness'
    return { dev: { ...dev, setup: { ...dev.setup, [key]: clamp(dev.setup[key] + a.delta, 0, 20) } }, ui }
  }

  if (dev.panelLock) {
    // TODO(verify): what a locked panel shows when a key is pressed.
    return { dev, ui: { ...ui, popup: msg(['FRONT PANEL', 'LOCKED'], now) } }
  }

  if (ui.popup) return popupAction({ dev, ui }, a, now)

  if (a.type === 'key' && a.key === 'mh') {
    if (ui.screen.kind === 'HOME') return { dev, ui: { ...ui, screen: { kind: 'MENU' }, editValue: null, ipEdit: null } }
    return { dev, ui: home(ui) }
  }
  if (a.type === 'key' && a.key === 'pm') {
    const sc = ui.screen
    if (a.long) {
      // press and hold on a level meter screen clears PEAK HOLD of all ports (RM p.24)
      if (sc.kind === 'METER' || sc.kind === 'PHONES') return { dev, ui: { ...ui, peaks: Array(METER_PORTS).fill(-Infinity) } }
      return { dev, ui }
    }
    if (sc.kind === 'PHONES') return { dev, ui: { ...ui, screen: { kind: 'METER', page: 0 }, meterSel: 0 } }
    if (sc.kind === 'METER') {
      if (sc.page === METER_PAGES.length - 1) return { dev, ui: { ...ui, screen: { kind: 'PHONES' } } }
      return { dev, ui: { ...ui, screen: { kind: 'METER', page: sc.page + 1 }, meterSel: (sc.page + 1) * 8 } }
    }
    return { dev, ui: { ...ui, screen: { kind: 'PHONES' }, editValue: null, ipEdit: null } }
  }
  if (a.type === 'key' && a.key === 'fn') return functionKey({ dev, ui }, !!a.long, now)

  switch (ui.screen.kind) {
    case 'HOME':
      return homeAction({ dev, ui }, a)
    case 'PHONES':
      return phonesAction({ dev, ui }, a, now)
    case 'METER':
      return meterAction({ dev, ui }, a, now)
    case 'EDIT':
      return editAction({ dev, ui }, a, now)
    case 'MENU':
      return menuAction({ dev, ui }, a)
    case 'PAGE':
      return pageAction({ dev, ui }, a, now)
    case 'FLIST':
      return flistAction({ dev, ui }, a)
  }
}

const home = (ui: PanelState): PanelState => ({ ...ui, screen: { kind: 'HOME' }, homeIcon: null, editValue: null, ipEdit: null, license: { on: false, scroll: 0 } })

function homeAction({ dev, ui }: Both, a: Action): Both {
  const icons = statusIcons(dev, ui)
  if (a.type === 'turn') {
    if (!icons.length) return { dev, ui }
    const i = ui.homeIcon === null ? (a.delta > 0 ? 0 : icons.length - 1) : clamp(ui.homeIcon + Math.sign(a.delta), 0, icons.length - 1)
    return { dev, ui: { ...ui, homeIcon: i } }
  }
  if (a.type === 'key' && a.key === 'enc' && !a.long && ui.homeIcon !== null && icons[ui.homeIcon]) {
    return { dev, ui: { ...ui, popup: { kind: 'icon', icon: icons[ui.homeIcon] } } }
  }
  return { dev, ui }
}

function popupAction({ dev, ui }: Both, a: Action, now: number): Both {
  const p = ui.popup!
  if (p.kind === 'msg') {
    // a message closes by itself; any operation closes it sooner
    return { dev, ui: { ...ui, popup: null } }
  }
  if (p.kind === 'icon') {
    if (a.type === 'key' && (a.key === 'enc' || a.key === 'bk')) return { dev, ui: { ...ui, popup: null } }
    return { dev, ui }
  }
  if (p.kind === 'contbright') return { dev, ui }
  // ask
  if (a.type === 'turn') return { dev, ui: { ...ui, popup: { ...p, sel: clamp(p.sel + Math.sign(a.delta), 0, p.buttons.length - 1) } } }
  // the FUNCTION ASSIGN popup cannot be left with [Back] (RM p.18)
  if (a.type === 'key' && a.key === 'bk' && p.then.do !== 'assign' && p.then.do !== 'remove' && p.then.do !== 'rebootAfterInit') {
    return { dev, ui: { ...ui, popup: null } }
  }
  if (!(a.type === 'key' && a.key === 'enc' && !a.long)) return { dev, ui }
  const choice = p.buttons[p.sel]
  const closed = { ...ui, popup: null }
  switch (p.then.do) {
    case 'none':
      return { dev, ui: closed }
    case 'reboot':
      return choice === 'OK' ? reboot({ dev, ui: closed }, now) : { dev, ui: closed }
    case 'rebootAfterInit':
      return reboot({ dev, ui: closed }, now)
    case 'init': {
      if (choice !== 'OK') return { dev, ui: closed }
      const next = initialize(dev, p.then.what)
      return {
        dev: next,
        ui: { ...closed, popup: { kind: 'ask', lines: ['INITIALIZE DONE.', 'REBOOT?'], buttons: ['OK'], sel: 0, then: { do: 'rebootAfterInit' } } },
      }
    }
    case 'assign': {
      if (choice !== 'OK') return { dev, ui: { ...closed, screen: { kind: 'FLIST' } } }
      const functions = dev.functions.includes(p.then.name) ? dev.functions : [...dev.functions, p.then.name]
      return { dev: { ...dev, functions }, ui: { ...closed, screen: { kind: 'FLIST' }, flistSel: functions.indexOf(p.then.name) } }
    }
    case 'remove': {
      if (choice !== 'REMOVE') return { dev, ui: closed }
      const functions = dev.functions.filter((_, i) => i !== (p.then as { index: number }).index)
      return { dev: { ...dev, functions }, ui: { ...closed, flistSel: clamp(ui.flistSel, 0, Math.max(0, functions.length - 1)), fnNext: 0 } }
    }
  }
}

function reboot({ dev }: Both, now: number): Both {
  return { dev, ui: { ...createPanelState(now), bootUntil: now + BOOT_MS, muted: dev.setup.startUp === 0, syncUntil: now + BOOT_MS + SYNC_MS } }
}

/** INITIALIZE (RM p.20, p.30-31). */
export function initialize(dev: Rio3224D3State, what: number): Rio3224D3State {
  if (what === 0) return { ...createRio3224D3State(), power: dev.power, active48v: dev.active48v, phonesLevel: dev.phonesLevel }
  if (what === 1) return { ...dev, ha: dev.ha.map(defaultHa), out: dev.out.map(defaultOut) }
  return { ...dev, dantePort: defaultDantePort(), setup: { ...dev.setup, secPort: 0 } }
}

/** Power switch. Keys held while switching on: [FUNCTION] + [MENU/HOME] + [Back] = forced initialization (RM p.30). */
function power({ dev, ui }: Both, held: Partial<Record<Key, boolean>>, now: number): Both {
  if (dev.power) return { dev: { ...dev, power: false }, ui: { ...createPanelState(now), peaks: ui.peaks.map(() => -Infinity) } }
  const on = { ...dev, power: true }
  const fresh: PanelState = { ...createPanelState(now), bootUntil: now + BOOT_MS }
  if (held.fn && held.mh && held.bk) {
    const f = { ...initialize(on, 0), panelLock: false }
    return {
      dev: f,
      ui: {
        ...fresh,
        muted: true,
        popup: { kind: 'ask', lines: ['FACTORY INITIALIZE', 'ACCEPTED!', 'INITIALIZE DONE.', 'REBOOT?'], buttons: ['OK'], sel: 0, then: { do: 'rebootAfterInit' } },
      },
    }
  }
  // START UP mode: the two REFRESH modes start with initialized HA parameters (RM p.29). TODO(verify): outputs kept.
  const refresh = dev.setup.startUp !== 1
  return { dev: refresh ? { ...on, ha: on.ha.map(defaultHa) } : on, ui: { ...fresh, muted: dev.setup.startUp === 0, syncUntil: now + BOOT_MS + SYNC_MS } }
}

// ---- PHONES (RM p.16, p.27-28) ----

function phonesAction({ dev, ui }: Both, a: Action, now: number): Both {
  const side = ui.phonesSide
  const list = side === 'L' ? PHONES_L : PHONES_R
  const cur = side === 'L' ? dev.phones.l : dev.phones.r
  if (a.type === 'turn') {
    const v = list[clamp(list.indexOf(cur) + a.delta, 0, list.length - 1)]
    const phones = side === 'L' ? { ...dev.phones, l: v } : { ...dev.phones, r: v }
    const port = sourcePort(v)
    return { dev: { ...dev, phones }, ui: port === null ? ui : identify(ui, port, now) }
  }
  if (a.type === 'key' && a.key === 'enc') {
    if (a.long) return { dev, ui: { ...ui, phonesSide: side === 'L' ? 'R' : 'L' } }
    const port = sourcePort(cur)
    // TODO(verify): what the unit does when the selected source has no parameters ("-", MONO, Dante).
    if (port === null) return { dev, ui }
    return { dev, ui: { ...ui, screen: { kind: 'EDIT', port, param: 0, from: 'PHONES', pending: null } } }
  }
  if (a.type === 'key' && a.key === 'bk') return { dev, ui: home(ui) }
  return { dev, ui }
}

// ---- METER (RM p.16-17, p.26-27) ----

function meterAction({ dev, ui }: Both, a: Action, now: number): Both {
  const sc = ui.screen as { kind: 'METER'; page: number }
  if (a.type === 'turn') {
    // turning on past the last channel goes on to the next screen (RM p.16)
    const sel = clamp(ui.meterSel + a.delta, 0, METER_PORTS - 1)
    return { dev, ui: identify({ ...ui, meterSel: sel, screen: { kind: 'METER', page: meterPageOf(sel) } }, sel, now) }
  }
  if (a.type === 'key' && a.key === 'enc' && !a.long) {
    return { dev, ui: { ...ui, screen: { kind: 'EDIT', port: ui.meterSel, param: 0, from: 'METER', pending: null } } }
  }
  if (a.type === 'key' && a.key === 'bk') return { dev, ui: home(ui) }
  void sc
  return { dev, ui }
}

export const paramsOf = (port: number, from: 'METER' | 'PHONES') => (port < OUT_BASE ? (from === 'PHONES' ? PHONES_IN_PARAMS : IN_PARAMS) : OUT_PARAMS)

function editAction({ dev, ui }: Both, a: Action, at: number): Both {
  const sc = ui.screen as Extract<Screen, { kind: 'EDIT' }>
  const params = paramsOf(sc.port, sc.from)
  const name = params[sc.param]
  const isIn = sc.port < OUT_BASE
  const onOff = name === '48V' || name === 'HPF' || name === 'GC' || name === 'PHS' || name === 'DLY'
  if (a.type === 'key' && a.key === 'bk') {
    return { dev, ui: { ...ui, screen: sc.from === 'METER' ? { kind: 'METER', page: meterPageOf(sc.port) } : { kind: 'PHONES' } } }
  }
  if (a.type === 'key' && a.key === 'enc' && !a.long) {
    // PHONES: an ON/OFF change waits for the switch (RM p.28); otherwise the switch moves to the next parameter
    if (sc.pending !== null && !ui.remoteOnly) return { dev: setOnOff(dev, sc.port, name, sc.pending), ui: { ...ui, screen: { ...sc, pending: null } } }
    return { dev, ui: { ...ui, screen: { ...sc, pending: null, param: (sc.param + 1) % params.length } } }
  }
  if (a.type !== 'turn') return { dev, ui }
  if (ui.remoteOnly) return { dev, ui: { ...ui, popup: msg(['REMOTE ONLY'], at) } }
  if (onOff) {
    const want = a.delta > 0
    if (sc.from === 'PHONES') {
      const now = getOnOff(dev, sc.port, name)
      return { dev, ui: { ...ui, screen: { ...sc, pending: want === now ? null : want } } }
    }
    return { dev: setOnOff(dev, sc.port, name, want), ui }
  }
  if (isIn) {
    const ha = dev.ha.slice()
    const h = { ...ha[sc.port] }
    if (name === 'GAIN') h.gain = clamp(h.gain + a.delta, GAIN_MIN, GAIN_MAX)
    else h.hpfFreq = clamp(h.hpfFreq + a.delta, 0, HPF_FREQS.length - 1)
    ha[sc.port] = h
    return { dev: { ...dev, ha }, ui }
  }
  const out = dev.out.slice()
  const o = { ...out[outIndex(sc.port)] }
  if (name === 'GAIN') o.gain = clamp(o.gain + a.delta, OUT_GAIN_MIN, OUT_GAIN_MAX)
  else o.delayMs = clamp(o.delayMs + a.delta, 0, DELAY_MAX)
  out[outIndex(sc.port)] = o
  return { dev: { ...dev, out }, ui }
}

export function getOnOff(dev: Rio3224D3State, port: number, name: string): boolean {
  if (port < OUT_BASE) {
    const h = dev.ha[port]
    return name === '48V' ? h.phantom : name === 'HPF' ? h.hpf : h.gc
  }
  const o = dev.out[outIndex(port)]
  return name === 'PHS' ? o.phase : o.delay
}

function setOnOff(dev: Rio3224D3State, port: number, name: string, on: boolean): Rio3224D3State {
  if (port < OUT_BASE) {
    const ha = dev.ha.slice()
    const h = { ...ha[port] }
    if (name === '48V') h.phantom = on
    else if (name === 'HPF') h.hpf = on
    else if (on !== h.gc) {
      // GC on: the HA gain becomes the compensation gain; GC off: the compensation gain becomes the HA gain (RM p.26)
      if (on) h.gcGain = h.gain
      else h.gain = h.gcGain
      h.gc = on
    }
    ha[port] = h
    return { ...dev, ha }
  }
  const out = dev.out.slice()
  out[outIndex(port)] = name === 'PHS' ? { ...out[outIndex(port)], phase: on } : { ...out[outIndex(port)], delay: on }
  return { ...dev, out }
}

// ---- MENU TOP and menu pages (RM p.19-22) ----

function menuAction({ dev, ui }: Both, a: Action): Both {
  if (a.type === 'turn') return { dev, ui: { ...ui, menuSel: clamp(ui.menuSel + Math.sign(a.delta), 0, MENU_TOP.length - 1) } }
  if (a.type === 'key' && a.key === 'enc' && !a.long) {
    const menu = MENU_TOP[ui.menuSel]
    return { dev, ui: { ...ui, screen: { kind: 'PAGE', menu, page: ui.pages[menu] } } }
  }
  if (a.type === 'key' && a.key === 'bk') return { dev, ui: home(ui) }
  return { dev, ui }
}

/** The values a SETUP page offers and the current one (index). */
export function setupChoices(dev: Rio3224D3State, page: number): { values: readonly string[]; current: number } | null {
  const s = dev.setup
  switch (SETUP_PAGES[page]) {
    case 'UNIT ID':
      return { values: Array.from({ length: 128 }, (_, i) => unitIdText(i)), current: s.unitId }
    case 'START UP':
      return { values: START_UP_MODES, current: s.startUp }
    case 'SEC.PORT':
      return { values: SEC_PORTS, current: s.secPort }
    case 'FAN SPEED':
      return { values: FAN_SPEEDS, current: s.fanSpeed }
    case 'BRIGHTNESS':
      return { values: Array.from({ length: 21 }, (_, i) => String(i)), current: s.brightness }
    case 'CONTRAST':
      return { values: Array.from({ length: 21 }, (_, i) => String(i)), current: s.contrast }
    case 'LED COLOR':
      return { values: LED_COLORS, current: s.ledColor }
    case 'LED ACTION':
      return { values: LED_ACTIONS, current: s.ledAction }
    case 'DIMMER':
      return { values: DIMMERS, current: s.dimmer }
    case 'IMPEDANCE':
      return { values: IMPEDANCES, current: s.impedance }
    case 'INITIALIZE':
      return { values: INITIALIZE, current: 0 }
    default:
      return null
  }
}

const SETUP_KEY: Partial<Record<(typeof SETUP_PAGES)[number], keyof SetupParams>> = {
  'UNIT ID': 'unitId', 'START UP': 'startUp', 'SEC.PORT': 'secPort', 'FAN SPEED': 'fanSpeed', BRIGHTNESS: 'brightness',
  CONTRAST: 'contrast', 'LED COLOR': 'ledColor', 'LED ACTION': 'ledAction', DIMMER: 'dimmer', IMPEDANCE: 'impedance',
}

export const controlPort = (dev: Rio3224D3State, page: number): PortAddress => (page < 4 ? dev.nwPort : dev.dantePort)
const IP_KEYS = ['ip', 'subnet', 'gateway'] as const

function pageAction({ dev, ui }: Both, a: Action, now: number): Both {
  const sc = ui.screen as Extract<Screen, { kind: 'PAGE' }>
  const n = PAGE_COUNT[sc.menu]
  const go = (page: number): PanelState => ({ ...ui, screen: { ...sc, page }, pages: { ...ui.pages, [sc.menu]: page }, editValue: null, ipEdit: null })

  // editing a value: turn changes it, the switch confirms, [Back] leaves it unchanged
  if (ui.ipEdit) {
    const ip = ui.ipEdit
    if (a.type === 'turn') {
      const values = ip.values.slice()
      values[ip.octet] = clamp(values[ip.octet] + a.delta, 0, 255)
      return { dev, ui: { ...ui, ipEdit: { ...ip, values } } }
    }
    if (a.type === 'key' && a.key === 'bk') return { dev, ui: { ...ui, ipEdit: null } }
    if (a.type === 'key' && a.key === 'enc' && !a.long) {
      if (ip.octet < 3) return { dev, ui: { ...ui, ipEdit: { ...ip, octet: ip.octet + 1 } } }
      const key = IP_KEYS[(sc.page % 4) - 1]
      const port = { ...controlPort(dev, sc.page), [key]: ip.values.join('.') }
      const next = sc.page < 4 ? { ...dev, nwPort: port } : { ...dev, dantePort: port }
      return { dev: next, ui: { ...ui, ipEdit: null } }
    }
    return { dev, ui }
  }
  if (ui.editValue !== null) {
    const ch = sc.menu === 'SETUP' ? setupChoices(dev, sc.page) : { values: NETWORK_MODES, current: controlPort(dev, sc.page).mode }
    if (!ch) return { dev, ui }
    if (a.type === 'turn') return { dev, ui: { ...ui, editValue: clamp(ui.editValue + a.delta, 0, ch.values.length - 1) } }
    if (a.type === 'key' && a.key === 'bk') return { dev, ui: { ...ui, editValue: null } }
    if (a.type === 'key' && a.key === 'enc' && !a.long) {
      const v = ui.editValue
      if (sc.menu === 'CONTROL') {
        const port = { ...controlPort(dev, sc.page), mode: v }
        return { dev: sc.page < 4 ? { ...dev, nwPort: port } : { ...dev, dantePort: port }, ui: { ...ui, editValue: null } }
      }
      const name = SETUP_PAGES[sc.page]
      if (name === 'INITIALIZE') {
        return {
          dev,
          ui: { ...ui, editValue: null, popup: { kind: 'ask', lines: [INITIALIZE[v], 'INITIALIZE?'], buttons: ['OK', 'CANCEL'], sel: 1, then: { do: 'init', what: v } } },
        }
      }
      const key = SETUP_KEY[name]!
      return { dev: { ...dev, setup: { ...dev.setup, [key]: v } }, ui: { ...ui, editValue: null } }
    }
    return { dev, ui }
  }

  if (a.type === 'turn') {
    if (ui.license.on) return { dev, ui: { ...ui, license: { on: true, scroll: Math.max(0, ui.license.scroll + a.delta) } } }
    return { dev, ui: go(wrap(sc.page + Math.sign(a.delta), n)) }
  }
  if (a.type === 'key' && a.key === 'bk') {
    if (ui.license.on) return { dev, ui: { ...ui, license: { on: false, scroll: 0 } } }
    return { dev, ui: { ...ui, screen: { kind: 'MENU' } } }
  }
  if (!(a.type === 'key' && a.key === 'enc' && !a.long)) return { dev, ui }
  if (sc.menu === 'SETUP') {
    if (SETUP_PAGES[sc.page] === 'REBOOT') {
      return { dev, ui: { ...ui, popup: { kind: 'ask', lines: ['RESTART', 'THE SYSTEM?'], buttons: ['OK', 'CANCEL'], sel: 1, then: { do: 'reboot' } } } }
    }
    const ch = setupChoices(dev, sc.page)
    return { dev, ui: { ...ui, editValue: ch ? ch.current : null } }
  }
  if (sc.menu === 'CONTROL') {
    const port = controlPort(dev, sc.page)
    const item = sc.page % 4
    if (item === 0) return { dev, ui: { ...ui, editValue: port.mode } }
    // addresses are set only in STATIC IP mode; with DHCP the current value is shown (RM p.21)
    if (port.mode !== 1) return { dev, ui }
    const v = port[IP_KEYS[item - 1]]
    return { dev, ui: { ...ui, ipEdit: { octet: 0, values: (isIpv4(v) ? v : '0.0.0.0').split('.').map(Number) } } }
  }
  if (sc.menu === 'SYSTEM' && SYSTEM_PAGES[sc.page] === 'LICENSE') {
    return { dev, ui: { ...ui, license: { on: !ui.license.on, scroll: 0 } } }
  }
  void now
  return { dev, ui }
}

// ---- FUNCTION LIST (RM p.18) ----

/** The FUNCTION LIST name of the screen shown, or null when it cannot be assigned. */
export function functionName(ui: PanelState, dev: Rio3224D3State): string | null {
  const sc = ui.screen
  switch (sc.kind) {
    case 'PAGE': {
      const tag = { SETUP: 'SETUP', CONTROL: 'CTRL', SYSTEM: 'SYS', DANTE: 'DANTE' }[sc.menu]
      return `${tag}/P${sc.page + 1}`
    }
    case 'PHONES': {
      const src = ui.phonesSide === 'L' ? dev.phones.l : dev.phones.r
      return `PHONE/${src}`
    }
    case 'METER':
      return `METER/${portName(ui.meterSel)}`
    default:
      return null
  }
}

/** Opens a FUNCTION LIST entry. */
function recall(ui: PanelState, dev: Rio3224D3State, name: string): PanelState {
  const [tag, arg] = name.split('/')
  const menus: Record<string, MenuName> = { SETUP: 'SETUP', CTRL: 'CONTROL', SYS: 'SYSTEM', DANTE: 'DANTE' }
  if (menus[tag]) {
    const menu = menus[tag]
    const page = clamp(+arg.slice(1) - 1, 0, PAGE_COUNT[menu] - 1)
    return { ...ui, screen: { kind: 'PAGE', menu, page }, pages: { ...ui.pages, [menu]: page }, editValue: null, ipEdit: null }
  }
  if (tag === 'METER') {
    const p = sourcePort(arg) ?? 0
    return { ...ui, screen: { kind: 'METER', page: meterPageOf(p) }, meterSel: p }
  }
  void dev
  return { ...ui, screen: { kind: 'PHONES' } }
}

/** Text of the FUNCTION ASSIGN popup, e.g. ["MENU", "SETUP", "PAGE:2"]. TODO(verify): other screens' wording. */
export function assignLines(name: string): string[] {
  const [tag, arg] = name.split('/')
  if (tag === 'METER') return ['METER', arg]
  if (tag === 'PHONE') return ['PHONES', arg]
  const menu = { SETUP: 'SETUP', CTRL: 'CONTROL', SYS: 'SYSTEM', DANTE: 'DANTE' }[tag] ?? tag
  return ['MENU', menu, `PAGE:${arg.slice(1)}`]
}

function functionKey({ dev, ui }: Both, long: boolean, now: number): Both {
  if (long) {
    if (ui.screen.kind === 'HOME') return { dev, ui: { ...ui, screen: { kind: 'FLIST' }, flistSel: 0 } }
    const name = functionName(ui, dev)
    if (!name) {
      return { dev, ui: { ...ui, popup: { kind: 'ask', lines: ['CANNOT ADD', 'THIS SCREEN', 'TO LIST!'], buttons: ['OK'], sel: 0, then: { do: 'none' } } } }
    }
    if (dev.functions.length >= FUNCTION_LIST_MAX && !dev.functions.includes(name)) {
      return { dev, ui: { ...ui, popup: { kind: 'ask', lines: ['FUNCTION LIST', 'FULL!', 'PLS REMOVE'], buttons: ['OK'], sel: 0, then: { do: 'none' } } } }
    }
    return { dev, ui: { ...ui, popup: { kind: 'ask', lines: assignLines(name), buttons: ['OK', 'CANCEL'], sel: 0, then: { do: 'assign', name } } } }
  }
  if (!dev.functions.length) return { dev, ui }
  // pressing [FUNCTION] repeatedly recalls the assigned screens in order, starting with number 1
  const i = ui.fnNext % dev.functions.length
  void now
  return { dev, ui: { ...recall(ui, dev, dev.functions[i]), fnNext: i + 1 } }
}

function flistAction({ dev, ui }: Both, a: Action): Both {
  if (a.type === 'turn') return { dev, ui: { ...ui, flistSel: clamp(ui.flistSel + Math.sign(a.delta), 0, Math.max(0, dev.functions.length - 1)) } }
  if (a.type === 'key' && a.key === 'bk') return { dev, ui: home(ui) }
  if (a.type === 'key' && a.key === 'enc' && !a.long && dev.functions[ui.flistSel]) {
    const name = dev.functions[ui.flistSel]
    return { dev, ui: { ...ui, popup: { kind: 'ask', lines: assignLines(name), buttons: ['OK', 'REMOVE'], sel: 1, then: { do: 'remove', index: ui.flistSel } } } }
  }
  return { dev, ui }
}

// ---- meters ----

/** Peak hold: the highest level seen per port, until cleared (PEAK HOLD is always on, RM p.24). */
export function holdPeaks(ui: PanelState, level: (port: number) => number | undefined): PanelState {
  let changed = false
  const peaks = ui.peaks.map((p, i) => {
    const l = level(i)
    if (l !== undefined && l > p) {
      changed = true
      return l
    }
    return p
  })
  return changed ? { ...ui, peaks } : ui
}

/** Meter scale marks, top to bottom (RM p.16). */
export const METER_SCALE = [0, -6, -12, -18, -24, -40]
/** Meter height 0…1 for a level in dBFS: the scale marks are evenly spaced; below –40 dB the last step down to –60. TODO(verify) */
export function meterFill(db: number | undefined): number {
  if (db === undefined || db <= -60) return 0
  if (db >= 0) return 1
  const marks = [...METER_SCALE, -60]
  for (let i = 0; i < marks.length - 1; i++) {
    const hi = marks[i], lo = marks[i + 1]
    if (db >= lo) return (marks.length - 1 - i - 1 + (db - lo) / (hi - lo)) / (marks.length - 1)
  }
  return 0
}
