// The Rio3224-D2 front panel's behaviour: display menus, ◄ (DEC) / ► (INC) buttons, encoder with switch,
// power and +48V MASTER switches. Pure: (device state, panel state, action, time) → new states.
// "OM p." = Rio3224-D2/Rio1608-D2 Owner's Manual page.

import {
  DIMMER_MS, DIMMERS, ERROR_MESSAGES, FAN_SPEEDS, GAIN_MAX, GAIN_MIN, HPF_FREQS, INITIALIZE, INPUTS, NETWORK_MODES, OUTPUTS,
  SECONDARY_PORTS, START_UP_MODES, defaultHa, defaultSetup, type Rio3224D2State,
} from './state'

/** Menu order, as the display cycles through them (OM p.12). */
export const MENUS = ['METER', 'GAIN', '48V', 'HPF_ON', 'HPF_F', 'GC', 'SETUP', 'INFORMATION'] as const
export type Menu = (typeof MENUS)[number]
export const HA_MENUS: Menu[] = ['GAIN', '48V', 'HPF_ON', 'HPF_F', 'GC']

/** METER menu ports: inputs 0…31, then outputs 32…55. HA menus: inputs 0…31, 32 = status. */
export const METER_PORTS = INPUTS + OUTPUTS
export const STATUS = INPUTS

export const SETUP_ITEMS = [
  'UNIT ID', 'START UP MODE', 'SECONDARY PORT', 'FAN SPEED',
  'NETWORK MODE', 'IP ADDRESS', 'SUBNET MASK', 'DEFAULT GW',
  'DIMMER', 'ERROR MESSAGES', 'BRIGHTNESS', 'INITIALIZE',
] as const
export const INFO_ITEMS = ['SYSTEM', 'DANTE', 'LOG', 'REPORT'] as const

/** Things the front panel shows for a while but the unit does not save. */
export interface PanelState {
  menu: Menu
  /** METER: 0…55. HA menus: 0…32. */
  port: number
  setupItem: number
  infoItem: number
  /** A turned but not yet confirmed value: the parameter flashes until the encoder is pressed (OM p.15). */
  pending: { key: string; value: number | boolean } | null
  /** Detail screen opened with the encoder: status details (HA menus) or an INFORMATION item. */
  detail: null | 'STATUS' | (typeof INFO_ITEMS)[number]
  scroll: number
  /** INITIALIZE confirmation: which memory, and the highlighted answer. */
  confirm: null | { what: number; ok: boolean }
  /** INITIALIZE: the memory picked with the encoder (not a saved setting). */
  initPick: number
  /** Last front panel operation (ms): cursor hides after 10 s, display darkens after DIMMER. */
  lastOp: number
  /** The selected port's LEDs light for one second (OM p.13). */
  flash: { port: number; until: number } | null
  /** Held peak per meter port (dBFS), cleared with the encoder (OM p.14). */
  peaks: number[]
  /** Brightness being adjusted with DEC+INC held (OM p.24). */
  brightnessUntil: number
  /** When the unit was turned on, and the events since (INFORMATION → LOG, OM p.21). */
  bootAt: number
  log: { t: number; kind: 'EVT' | 'INF' | 'ERR'; text: string }[]
  /**
   * HA READ ONLY (OM, status bar): set when the unit synchronizes with a supported mixer (CL, QL, DM7…); its HA
   * parameters can then be changed only from the mixer, SETUP stays editable. It stays on until the unit restarts.
   */
  haReadOnly: boolean
  /**
   * Inputs and outputs muted after a REFRESH start-up until a supported mixer sends its HA settings (OM p.18);
   * the status bar shows MUTE (OM p.20).
   */
  muted: boolean
  /** IP ADDRESS / SUBNET MASK / DEFAULT GW being edited with STATIC IP: the number being turned and the four. */
  ipEdit: { octet: number; values: number[] } | null
}

export const createPanelState = (now = 0, muted = false): PanelState => ({
  menu: 'METER', port: 0, setupItem: 0, infoItem: 0, pending: null, detail: null, scroll: 0, confirm: null, initPick: 0,
  lastOp: now, flash: null, peaks: Array(METER_PORTS).fill(-Infinity), brightnessUntil: 0,
  bootAt: now, log: [], haReadOnly: false, muted, ipEdit: null,
})

/** A unit that starts (or a page that opens it) in REFRESH is muted until a mixer syncs (OM p.18). */
export const startsMuted = (dev: Rio3224D2State) => dev.power && dev.setup.startUpMode === 0

export type Action =
  | { type: 'dec' } | { type: 'inc' } | { type: 'decLong' } | { type: 'incLong' }
  | { type: 'menuNext' } | { type: 'menuPrev' }
  | { type: 'push' } | { type: 'turn'; delta: number } | { type: 'brightness'; delta: number }
  | { type: 'lock' } | { type: 'power'; held?: { dec: boolean; inc: boolean } } | { type: 'master48v' }
  /** A supported mixer synchronized with the unit (HA READ ONLY on until the next restart). */
  /** A mixer took the unit; `readOnly` false: its REMOTE ONLY is off. */
  | { type: 'synced'; readOnly?: boolean }

export interface Both { dev: Rio3224D2State; ui: PanelState }

const CURSOR_MS = 10_000
export const cursorVisible = (ui: PanelState, now: number) => now - ui.lastOp < CURSOR_MS
export const displayDark = (dev: Rio3224D2State, ui: PanelState, now: number) => !dev.power || now - ui.lastOp >= DIMMER_MS[dev.setup.dimmer]

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v))

/** The value list of each SETUP item (null: not chosen from a list). */
export const SETUP_VALUES: Record<number, readonly string[] | null> = {
  0: null, 1: START_UP_MODES, 2: SECONDARY_PORTS, 3: FAN_SPEEDS, 4: NETWORK_MODES, 5: null, 6: null, 7: null,
  8: DIMMERS, 9: ERROR_MESSAGES, 10: null, 11: INITIALIZE,
}
const SETUP_KEYS = ['unitId', 'startUpMode', 'secondaryPort', 'fanSpeed', 'networkMode', 'ip', 'subnet', 'gateway', 'dimmer', 'errorMessages', 'brightness'] as const

/** What the selected HA menu changes, and whether it waits for the encoder press. */
const HA_PARAM: Partial<Record<Menu, { key: 'gain' | 'phantom' | 'hpf' | 'hpfFreq' | 'gc'; confirm: boolean }>> = {
  GAIN: { key: 'gain', confirm: false }, // OM p.15: turning adjusts the gain
  '48V': { key: 'phantom', confirm: true }, // OM p.15: flashes until pressed
  HPF_ON: { key: 'hpf', confirm: true }, // OM p.16
  HPF_F: { key: 'hpfFreq', confirm: false }, // OM p.16: turning changes the frequency (TODO(verify): no flashing described)
  GC: { key: 'gc', confirm: true }, // OM p.17
}

export function apply(s: Both, a: Action, now: number): Both {
  let { dev, ui } = s
  if (a.type === 'power') return power(s, a.held ?? { dec: false, inc: false }, now)
  if (a.type === 'master48v') return { dev: { ...dev, master48v: !dev.master48v }, ui }
  if (!dev.power) return s
  if (a.type === 'synced') {
    const on = a.readOnly ?? true
    if (ui.haReadOnly === on && !ui.muted) return s
    const next = { ...ui, haReadOnly: on, muted: false }
    return { dev, ui: on ? logEvent(next, now, 'INF', 'HA READ ONLY') : next }
  }
  if (a.type === 'lock') {
    const text = dev.panelLock ? 'FRONT PANEL UNLOCKED' : 'FRONT PANEL LOCKED' // OM p.21 shows "FRONT PANEL LOCKED"
    return { dev: { ...dev, panelLock: !dev.panelLock }, ui: logEvent({ ...ui, lastOp: now }, now, 'EVT', text) }
  }
  // A dark display wakes up with the first operation (TODO(verify): whether that press also acts).
  if (displayDark(dev, ui, now)) return { dev, ui: { ...ui, lastOp: now } }
  if (dev.panelLock) return { dev, ui: { ...ui, lastOp: now } }
  // After 10 s the cursor is hidden; the next DEC/INC press shows it again where it was (OM p.13).
  const hidden = !cursorVisible(ui, now)
  ui = { ...ui, lastOp: now }
  if (hidden && (a.type === 'dec' || a.type === 'inc')) return { dev, ui: flashPort(ui, now) }

  if (a.type === 'menuNext' || a.type === 'menuPrev') {
    const i = MENUS.indexOf(ui.menu)
    const menu = MENUS[(i + (a.type === 'menuNext' ? 1 : MENUS.length - 1)) % MENUS.length]
    let port = ui.port
    if (HA_MENUS.includes(menu) && port > STATUS) port = STATUS
    return { dev, ui: { ...ui, menu, port, pending: null, ipEdit: null, detail: null, confirm: null, scroll: 0 } }
  }
  if (a.type === 'brightness') {
    const b = clamp(dev.setup.brightness + 5 * Math.sign(a.delta), 5, 100)
    return { dev: { ...dev, setup: { ...dev.setup, brightness: b } }, ui: { ...ui, brightnessUntil: now + 2000 } }
  }

  if (ui.menu === 'METER') return meter(dev, ui, a, now)
  if (HA_MENUS.includes(ui.menu)) return haMenu(dev, ui, a, now)
  if (ui.menu === 'SETUP') return setup(dev, ui, a)
  return information(dev, ui, a)
}

function flashPort(ui: PanelState, now: number): PanelState {
  return { ...ui, flash: { port: ui.port, until: now + 1000 } }
}

/** Long press: to the first port of the next / previous group of eight (OM p.13). */
function jump(port: number, dir: 1 | -1, last: number): number {
  if (dir > 0) return Math.min(last, Math.floor(port / 8) * 8 + 8)
  return port % 8 ? Math.floor(port / 8) * 8 : Math.max(0, port - 8)
}

function meter(dev: Rio3224D2State, ui: PanelState, a: Action, now: number): Both {
  const last = METER_PORTS - 1
  switch (a.type) {
    case 'dec': return { dev, ui: flashPort({ ...ui, port: clamp(ui.port - 1, 0, last) }, now) }
    case 'inc': return { dev, ui: flashPort({ ...ui, port: clamp(ui.port + 1, 0, last) }, now) }
    case 'decLong': return { dev, ui: flashPort({ ...ui, port: jump(ui.port, -1, last) }, now) }
    case 'incLong': return { dev, ui: flashPort({ ...ui, port: jump(ui.port, 1, last) }, now) }
    case 'turn':
      // OM p.14: the encoder sets the selected port's HA gain (inputs only).
      if (ui.haReadOnly) return { dev, ui }
      return ui.port < INPUTS ? { dev: setHa(dev, ui.port, 'gain', clamp(dev.ha[ui.port].gain + a.delta, GAIN_MIN, GAIN_MAX)), ui } : { dev, ui }
    case 'push': {
      const peaks = ui.peaks.slice()
      peaks[ui.port] = -Infinity
      return { dev, ui: { ...ui, peaks } }
    }
  }
  return { dev, ui }
}

function haMenu(dev: Rio3224D2State, ui: PanelState, a: Action, now: number): Both {
  const p = HA_PARAM[ui.menu]!
  if (ui.detail === 'STATUS') {
    // OM p.17: press the encoder once again to return to the menu screen.
    return a.type === 'push' ? { dev, ui: { ...ui, detail: null } } : { dev, ui }
  }
  const move = (port: number) => ({ dev, ui: flashPort({ ...ui, port, pending: null }, now) })
  switch (a.type) {
    case 'dec': return move(clamp(ui.port - 1, 0, STATUS))
    case 'inc': return move(clamp(ui.port + 1, 0, STATUS))
    case 'decLong': return move(jump(ui.port, -1, STATUS))
    case 'incLong': return move(jump(ui.port, 1, STATUS))
    case 'turn': {
      if (ui.port === STATUS || ui.haReadOnly) return { dev, ui }
      const h = dev.ha[ui.port]
      if (p.key === 'gain') return { dev: setHa(dev, ui.port, 'gain', clamp(h.gain + a.delta, GAIN_MIN, GAIN_MAX)), ui }
      if (p.key === 'hpfFreq') return { dev: setHa(dev, ui.port, 'hpfFreq', clamp(h.hpfFreq + a.delta, 0, HPF_FREQS.length - 1)), ui }
      // on/off: turning right sets ON, left sets OFF (TODO(verify) direction)
      const v = a.delta > 0
      return { dev, ui: { ...ui, pending: v === h[p.key] ? null : { key: p.key, value: v } } }
    }
    case 'push': {
      if (ui.port === STATUS) return { dev, ui: { ...ui, detail: 'STATUS' } }
      if (!ui.pending) return { dev, ui }
      const key = ui.pending.key as 'phantom' | 'hpf' | 'gc'
      let d = setHa(dev, ui.port, key, ui.pending.value as boolean)
      // GC on: the output stays at the gain set just before (OM p.7).
      if (key === 'gc' && ui.pending.value) d = setHa(d, ui.port, 'gcGain', dev.ha[ui.port].gain)
      return { dev: d, ui: { ...ui, pending: null } }
    }
  }
  return { dev, ui }
}

function setHa<K extends keyof Rio3224D2State['ha'][number]>(dev: Rio3224D2State, i: number, k: K, v: Rio3224D2State['ha'][number][K]): Rio3224D2State {
  if (dev.ha[i][k] === v) return dev
  const ha = dev.ha.slice()
  ha[i] = { ...ha[i], [k]: v }
  return { ...dev, ha }
}

/** The value a SETUP item shows (pending value if one is flashing). */
export function setupValue(dev: Rio3224D2State, ui: PanelState, item: number): string {
  const pend = ui.pending && ui.pending.key === `setup${item}` ? (ui.pending.value as number) : null
  if (ui.ipEdit && ui.setupItem === item) return ui.ipEdit.values.join('.')
  const s = dev.setup
  if (item === 11) return INITIALIZE[pend ?? ui.initPick]
  if (item === 0) return `Y${(pend ?? s.unitId).toString(16).toUpperCase().padStart(3, '0')}`
  if (item === 10) return `${pend ?? s.brightness}%`
  const list = SETUP_VALUES[item]
  const key = SETUP_KEYS[item]
  if (list) return list[pend ?? (s[key] as number)]
  return String(s[key])
}

function setup(dev: Rio3224D2State, ui: PanelState, a: Action): Both {
  if (ui.confirm) {
    const c = ui.confirm
    if (a.type === 'dec' || a.type === 'inc' || a.type === 'turn') return { dev, ui: { ...ui, confirm: { ...c, ok: !c.ok } } }
    if (a.type === 'push') {
      if (!c.ok) return { dev, ui: { ...ui, confirm: null } }
      return { dev: initialize(dev, c.what), ui: logEvent({ ...ui, confirm: null }, ui.lastOp, 'EVT', `${INITIALIZE[c.what]} INITIALIZE COMPLETED`.replace('FACTORY PRESET', 'FACTORY')) }
    }
    return { dev, ui }
  }
  const last = SETUP_ITEMS.length - 1
  // IP ADDRESS, SUBNET MASK, DEFAULT GW: editable only with STATIC IP; with AUTO they are only shown (OM p.19).
  // TODO(verify): the manual does not show how the address is entered; here as on the Rio3224-D3 (RM p.21):
  // turning changes one of the four numbers, the switch goes to the next, the fourth press sets the address.
  if (ui.ipEdit && (a.type === 'turn' || a.type === 'push')) {
    const ip = ui.ipEdit
    if (a.type === 'turn') {
      const values = ip.values.slice()
      values[ip.octet] = clamp(values[ip.octet] + a.delta, 0, 255)
      return { dev, ui: { ...ui, ipEdit: { ...ip, values } } }
    }
    if (ip.octet < 3) return { dev, ui: { ...ui, ipEdit: { ...ip, octet: ip.octet + 1 } } }
    const key = SETUP_KEYS[ui.setupItem]
    return { dev: { ...dev, setup: { ...dev.setup, [key]: ip.values.join('.') } }, ui: { ...ui, ipEdit: null } }
  }
  switch (a.type) {
    case 'dec': return { dev, ui: { ...ui, setupItem: clamp(ui.setupItem - 1, 0, last), pending: null, ipEdit: null } }
    case 'inc': return { dev, ui: { ...ui, setupItem: clamp(ui.setupItem + 1, 0, last), pending: null, ipEdit: null } }
    // OM p.18: long press switches screens (four items per screen).
    case 'decLong': return { dev, ui: { ...ui, setupItem: Math.max(0, Math.floor(ui.setupItem / 4) * 4 - 4), pending: null, ipEdit: null } }
    case 'incLong': return { dev, ui: { ...ui, setupItem: Math.min(8, Math.floor(ui.setupItem / 4) * 4 + 4), pending: null, ipEdit: null } }
    case 'turn': {
      const it = ui.setupItem
      if (it === 11) return { dev, ui: { ...ui, initPick: clamp(ui.initPick + Math.sign(a.delta), 0, INITIALIZE.length - 1) } }
      if (it >= 5 && it <= 7) {
        if (dev.setup.networkMode !== 1) return { dev, ui }
        const values = String(dev.setup[SETUP_KEYS[it]]).split('.').map(Number)
        values[0] = clamp(values[0] + a.delta, 0, 255)
        return { dev, ui: { ...ui, ipEdit: { octet: 0, values } } }
      }
      const cur = ui.pending?.key === `setup${it}` ? (ui.pending.value as number) : (dev.setup[SETUP_KEYS[it]] as number)
      let v: number
      if (it === 0) v = clamp(cur + a.delta, 0, 127)
      else if (it === 10) v = clamp(cur + 5 * Math.sign(a.delta), 5, 100)
      else v = clamp(cur + Math.sign(a.delta), 0, SETUP_VALUES[it]!.length - 1)
      return { dev, ui: { ...ui, pending: v === dev.setup[SETUP_KEYS[it]] ? null : { key: `setup${it}`, value: v } } }
    }
    case 'push': {
      if (ui.setupItem === 11) return { dev, ui: { ...ui, confirm: { what: ui.initPick, ok: false } } }
      if (!ui.pending) return { dev, ui }
      const key = SETUP_KEYS[ui.setupItem]
      return { dev: { ...dev, setup: { ...dev.setup, [key]: ui.pending.value } }, ui: { ...ui, pending: null } }
    }
  }
  return { dev, ui }
}

export function logEvent(ui: PanelState, now: number, kind: 'EVT' | 'INF' | 'ERR', text: string): PanelState {
  return { ...ui, log: [...ui.log, { t: now - ui.bootAt, kind, text }].slice(-200) }
}

/** SETUP → INITIALIZE (OM p.19, p.24). */
export function initialize(dev: Rio3224D2State, what: number): Rio3224D2State {
  const f = defaultSetup()
  if (what === 0) return { ...dev, ha: dev.ha.map(defaultHa), setup: f, panelLock: false }
  if (what === 1) return { ...dev, ha: dev.ha.map(defaultHa) }
  // DANTE SETTINGS: the Dante-related items of the unit (UNIT ID, SECONDARY PORT; OM p.19).
  return { ...dev, setup: { ...dev.setup, unitId: f.unitId, secondaryPort: f.secondaryPort } }
}

function information(dev: Rio3224D2State, ui: PanelState, a: Action): Both {
  if (ui.detail) {
    if (a.type === 'turn') return { dev, ui: { ...ui, scroll: Math.max(0, ui.scroll + a.delta) } }
    if (a.type === 'push') return { dev, ui: { ...ui, detail: null, scroll: 0 } }
    return { dev, ui }
  }
  switch (a.type) {
    case 'dec': return { dev, ui: { ...ui, infoItem: clamp(ui.infoItem - 1, 0, 3) } }
    case 'inc': return { dev, ui: { ...ui, infoItem: clamp(ui.infoItem + 1, 0, 3) } }
    case 'push': return { dev, ui: { ...ui, detail: INFO_ITEMS[ui.infoItem], scroll: 0 } }
  }
  return { dev, ui }
}

/**
 * Power switch. Turning on applies START UP MODE (OM p.18): REFRESH and REFRESH w/o MUTE start with
 * factory HA parameters, RESUME keeps them. Buttons held while turning on (OM p.24): both → FACTORY
 * PRESET, DEC → HA PARAMETERS, INC → DANTE SETTINGS.
 */
function power(s: Both, held: { dec: boolean; inc: boolean }, now: number): Both {
  if (s.dev.power) return { dev: { ...s.dev, power: false }, ui: s.ui }
  let dev: Rio3224D2State = { ...s.dev, power: true }
  if (held.dec && held.inc) dev = initialize(dev, 0)
  else if (held.dec) dev = initialize(dev, 1)
  else if (held.inc) dev = initialize(dev, 2)
  if (dev.setup.startUpMode !== 1) dev = { ...dev, ha: dev.ha.map(defaultHa) }
  return { dev, ui: { ...createPanelState(now, startsMuted(dev)), peaks: s.ui.peaks.map(() => -Infinity) } }
}

/** Keeps the held peak of every meter port (PEAK HOLD is always on, OM p.14). */
export function holdPeaks(ui: PanelState, levels: (port: number) => number | undefined): PanelState {
  let changed = false
  const peaks = ui.peaks.map((p, i) => {
    const l = levels(i)
    if (l !== undefined && l > p) {
      changed = true
      return l
    }
    return p
  })
  return changed ? { ...ui, peaks } : ui
}

/** Meter: which of the three pieces of a port's meter are lit (OM p.14). */
export function meterPieces(db: number | undefined): [boolean, boolean, boolean] {
  if (db === undefined) return [false, false, false]
  return [db > -60, db > -18, db >= -3]
}
