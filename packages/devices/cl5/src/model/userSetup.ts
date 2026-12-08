// USER SETUP (RM p189-210): per-user settings of the Administrator and the Guest — PREFERENCE,
// USER DEFINED keys (4 banks of 16) and knobs (4), the assignable encoder, custom fader banks
// and MASTER faders, and the Guest's USER LEVEL. Console memory: not part of a scene.

import { deepCopy } from './clone'
import { DCA_COUNT } from './ids'
import { SAFE_UNITS } from './recallSafe'
import { KEY_FUNCTIONS, KNOB_FUNCTIONS, type FnDef } from './userSetupData'

export interface Assignment {
  fn: string
  p1: string
  p2: string
}

export const NO_ASSIGN: Assignment = { fn: 'NO ASSIGN', p1: '', p2: '' }

/** PREFERENCE page (RM p195-196). */
export interface Preference {
  storeConfirm: boolean
  recallConfirm: boolean
  patchConfirm: boolean
  stealPatchConfirm: boolean
  locale: 'JA' | 'EN' | 'FR' | 'DE' | 'ES'
  digitalIoError: boolean
  midiIoError: boolean
  autoSelect: { input: boolean; output: boolean }
  cueSelLink: boolean
  bankSelLink: { input: boolean; output: boolean; custom: boolean }
  identifyIoPort: boolean
  popupOnKnob: boolean
  gainKnob: 'ANALOG' | 'DIGITAL'
  sceneUpDown: 'SCENE' | 'LIST'
  listOrder: 'NORMAL' | 'REVERSE'
  nameDisplay: 'NAME ONLY' | 'GR METER' | 'ENCODER INFO'
}

/** USER LEVEL ACCESS PERMISSION (RM p193-195): true = permitted. */
export interface UserLevel {
  /** CH OPERATION per channel ([SEL] unit or "DCA3"). */
  ch: Record<string, { ha: boolean; processing: boolean; faderOn: boolean; withSend: boolean; dcaMaster: boolean; dcaAssign: boolean }>
  scene: Record<'INPUT PATCH' | 'INPUT NAME' | 'OUTPUT PATCH' | 'OUTPUT NAME' | 'BUS SETUP' | 'MUTE GROUP ASSIGN' | 'MUTE GROUP MASTER', boolean>
  racks: { geq: boolean[]; effect: boolean[]; premium: boolean[] }
  sceneList: { storeSort: boolean; recall: boolean }
  libraryList: { storeClear: boolean; recall: boolean }
  fileLoad: Record<'USER SETUP' | 'SYSTEM SETUP' | 'CURRENT SCENE' | 'SCENE LIST' | 'LIBRARY LIST', boolean>
  monitor: { oscillator: boolean; talkback: boolean }
  system: Record<'MIXER SETUP' | 'OUTPUT PORT' | 'MIDI/GPI' | 'DANTE', boolean>
}

/** Custom fader banks of the CL5 (RM p209 1): 16 faders in A, 8 in B and C. */
export const CUSTOM_BANKS: { label: string; size: number }[] = [
  { label: 'A1', size: 16 },
  { label: 'A2', size: 16 },
  { label: 'B1', size: 8 },
  ...[1, 2, 3, 4, 5, 6].map((n) => ({ label: `C${n}`, size: 8 })),
]

export interface UserSettings {
  preference: Preference
  keys: Assignment[][]
  keyBank: number
  knobs: Assignment[]
  encoder: string
  /** Custom fader bank contents ("" = empty fader). */
  custom: Record<string, string[]>
  /** MASTER fader section A and B (RM p209 screenshot: ST and MONO). */
  master: [string, string]
  level: UserLevel
}

/** A user authentication key (RM p189-190): name, comment, password, Power User, settings. */
export interface UserKey {
  name: string
  comment: string
  password: string
  power: boolean
  settings: UserSettings
}

/** Ten keys in the console's internal memory (RM p189 NOTE). */
export const INTERNAL_KEY_COUNT = 10
export const PASSWORD_MAX = 8 // RM p189 NOTE
export const USER_NAME_MAX = 8 // RM p190 1
export const USER_COMMENT_MAX = 32 // RM p190 2

export interface Users {
  current: 'admin' | 'guest' | 'user'
  /** Administrator password; "" = not set (the factory setting, RM p189). */
  adminPassword: string
  /** The logged-in User's key: a working copy, written back with SAVE KEY (RM p193). */
  user: UserKey | null
  /** Internal storage slot the logged-in key came from (or was last saved to). */
  userSlot: number | null
  keys: (UserKey | null)[]
  admin: UserSettings
  guest: UserSettings
}

/** PREFERENCE at the factory: the RM p195 screenshot. TODO(verify): it shows the Guest page */
export function createPreference(): Preference {
  return {
    storeConfirm: true,
    recallConfirm: false,
    patchConfirm: false,
    stealPatchConfirm: true,
    locale: 'EN',
    digitalIoError: true,
    midiIoError: true,
    autoSelect: { input: false, output: false },
    cueSelLink: true,
    bankSelLink: { input: true, output: true, custom: false },
    identifyIoPort: true,
    popupOnKnob: false,
    gainKnob: 'ANALOG',
    sceneUpDown: 'SCENE',
    listOrder: 'NORMAL',
    nameDisplay: 'ENCODER INFO',
  }
}

const a = (fn: string, p1 = '', p2 = ''): Assignment => ({ fn, p1, p2 })

/**
 * USER DEFINED keys at the factory: bank A as on the RM p197 screenshot, banks B-D unassigned.
 * TODO(verify): whether the screenshot shows the factory setting; parameter 2 of TAP TEMPO.
 */
export function createKeys(): Assignment[][] {
  const bankA = [
    a('SENDS ON FADER', 'MIX ON FADER', 'NORMAL'),
    a('SENDS ON FADER', 'MATRIX ON FADER', 'NORMAL'),
    a('ALTERNATE FUNCTION', 'UNLATCH'),
    a('HOME', 'TOGGLE'),
    ...Array.from({ length: 8 }, () => a('PAGE CHANGE', 'BOOKMARK')),
    a('MUTE MASTER', 'MUTE GROUP 1'),
    a('MUTE MASTER', 'MUTE GROUP 2'),
    a('TALKBACK', 'TALKBACK ON', 'UNLATCH'),
    a('TAP TEMPO', 'EFFECT RACK 8', 'WITH POPUP'),
  ]
  return [bankA, ...[1, 2, 3].map(() => Array.from({ length: 16 }, () => ({ ...NO_ASSIGN })))]
}

/** USER DEFINED knobs A-D at the factory: RM p203 screenshot; [4] TOUCH AND TURN (RM p204). TODO(verify) A-C */
export function createKnobs(): Assignment[] {
  return [a('BRIGHTNESS', 'LAMP'), a('BRIGHTNESS', 'PANEL'), a('BRIGHTNESS', 'NAME'), a('TOUCH AND TURN')]
}

/** Every operation permitted ("With the factory settings, this is turned off (no restrictions)", RM p195). */
export function createUserLevel(): UserLevel {
  const ch: UserLevel['ch'] = {}
  for (const u of [...SAFE_UNITS, ...Array.from({ length: DCA_COUNT }, (_, i) => `DCA${i + 1}`)])
    ch[u] = { ha: true, processing: true, faderOn: true, withSend: true, dcaMaster: true, dcaAssign: true }
  return {
    ch,
    scene: { 'INPUT PATCH': true, 'INPUT NAME': true, 'OUTPUT PATCH': true, 'OUTPUT NAME': true, 'BUS SETUP': true, 'MUTE GROUP ASSIGN': true, 'MUTE GROUP MASTER': true },
    racks: { geq: Array(16).fill(true), effect: Array(8).fill(true), premium: Array(8).fill(true) },
    sceneList: { storeSort: true, recall: true },
    libraryList: { storeClear: true, recall: true },
    fileLoad: { 'USER SETUP': true, 'SYSTEM SETUP': true, 'CURRENT SCENE': true, 'SCENE LIST': true, 'LIBRARY LIST': true },
    monitor: { oscillator: true, talkback: true },
    system: { 'MIXER SETUP': true, 'OUTPUT PORT': true, 'MIDI/GPI': true, DANTE: true },
  }
}

/** SET ALL / CLEAR ALL of the USER LEVEL page (RM p195 8). */
export function setAllLevel(l: UserLevel, on: boolean): void {
  for (const c of Object.values(l.ch)) for (const k of Object.keys(c) as (keyof typeof c)[]) c[k] = on
  for (const group of [l.scene, l.sceneList, l.libraryList, l.fileLoad, l.monitor, l.system] as Record<string, boolean>[]) for (const k of Object.keys(group)) group[k] = on
  for (const list of [l.racks.geq, l.racks.effect, l.racks.premium]) list.fill(on)
}

export function createUserSettings(): UserSettings {
  return {
    preference: createPreference(),
    keys: createKeys(),
    keyBank: 0,
    knobs: createKnobs(),
    encoder: 'SELECTED SEND', // RM p206 NOTE: the default
    custom: Object.fromEntries(CUSTOM_BANKS.map((b) => [b.label, Array(b.size).fill('')])),
    master: ['ST', 'MONO'],
    level: createUserLevel(),
  }
}

/** The console starts logged in as the Administrator with no password (RM p189). */
export function createUsers(): Users {
  return {
    current: 'admin',
    adminPassword: '',
    user: null,
    userSlot: null,
    keys: Array(INTERNAL_KEY_COUNT).fill(null),
    admin: createUserSettings(),
    guest: createUserSettings(),
  }
}

export type UserWho = 'admin' | 'guest' | 'user'

export function settingsOf(u: Users, who: UserWho): UserSettings {
  return who === 'user' ? (u.user?.settings ?? u.admin) : u[who]
}

export function activeUser(u: Users): UserSettings {
  return settingsOf(u, u.current)
}

/** Name shown on the SETUP screen and in the function access area. */
export function currentUserName(u: Users): string {
  return u.current === 'admin' ? 'Administrator' : u.current === 'guest' ? 'Guest' : (u.user?.name ?? '')
}

/** The user level that restricts the logged-in user; null for the Administrator (RM p189). */
export function currentLevel(u: Users): UserLevel | null {
  return u.current === 'admin' ? null : activeUser(u).level
}

/**
 * Who may change a user level (RM p193): the Administrator changes the Guest's, a Power User
 * their own; the Guest and a normal user only view theirs.
 */
export function levelEditable(u: Users, who: UserWho): boolean {
  if (who === 'guest') return u.current === 'admin'
  if (who === 'user') return !!u.user?.power
  return false
}

// ---------------------------------------------------------------------------
// Logging in, passwords and user authentication keys (RM p189-193)
// ---------------------------------------------------------------------------

export type LoginTarget = 'admin' | 'guest' | number

/** Password asked for at LOGIN: none for the Guest or when no password is set (RM p191 NOTE). */
export function loginPassword(u: Users, t: LoginTarget): string {
  if (t === 'guest') return ''
  if (t === 'admin') return u.adminPassword
  return u.keys[t]?.password ?? ''
}

/** Log in; false = "WRONG PASSWORD" (RM p191 NOTE) or an empty key slot. */
export function login(u: Users, t: LoginTarget, password = ''): boolean {
  if (typeof t === 'number' && !u.keys[t]) return false
  if (password !== loginPassword(u, t)) return false
  if (typeof t === 'number') {
    u.current = 'user'
    u.user = deepCopy(u.keys[t]!)
    u.userSlot = t
  } else {
    u.current = t
    u.user = null
    u.userSlot = null
  }
  return true
}

/** Password of the logged-in user ("" = none). The Guest has no password (RM p192). */
export function currentPassword(u: Users): string {
  return u.current === 'admin' ? u.adminPassword : u.current === 'user' ? (u.user?.password ?? '') : ''
}

/**
 * PASSWORD CHANGE (RM p189, p192): NEW and RE-ENTER must match. A User's new password lives in
 * the working copy and is lost unless the key is saved (RM p192 NOTE).
 */
export function changePassword(u: Users, next: string, reenter: string): boolean {
  if (u.current === 'guest' || next !== reenter || next.length > PASSWORD_MAX) return false
  if (u.current === 'admin') u.adminPassword = next
  else if (u.user) u.user.password = next
  return true
}

/** CREATE USER KEY: only the Administrator or a Power User (RM p189). */
export function canCreateKey(u: Users): boolean {
  return u.current === 'admin' || !!u.user?.power
}

export interface KeyDraft {
  name: string
  comment: string
  password: string
  power: boolean
  level: UserLevel
}

export function createKeyDraft(): KeyDraft {
  return { name: '', comment: '', password: '', power: false, level: createUserLevel() }
}

/**
 * Create a key in internal storage. The USER DEFINED keys and preferences come from the
 * logged-in user, the user level from the window (RM p189).
 */
export function createKey(u: Users, slot: number, d: KeyDraft): boolean {
  if (!canCreateKey(u) || slot < 0 || slot >= INTERNAL_KEY_COUNT) return false
  const settings = deepCopy(activeUser(u))
  settings.level = deepCopy(d.level)
  u.keys[slot] = { name: d.name, comment: d.comment, password: d.password, power: d.power, settings }
  return true
}

/** SAVE KEY: overwrite-save the logged-in User's key (RM p193); the Administrator has no key. */
export function saveKey(u: Users, slot: number): boolean {
  if (u.current !== 'user' || !u.user || slot < 0 || slot >= INTERNAL_KEY_COUNT) return false
  u.keys[slot] = deepCopy(u.user)
  u.userSlot = slot
  return true
}

// ---------------------------------------------------------------------------
// Assignment windows (RM p197, p203: FUNCTION, PARAMETER 1, PARAMETER 2)
// ---------------------------------------------------------------------------

export function fnDef(list: FnDef[], fn: string): FnDef | undefined {
  return list.find((f) => f.name === fn)
}

/** Choices of each column for an assignment in progress. */
export function columns(list: FnDef[], x: Assignment): [string[], string[], string[]] {
  const f = fnDef(list, x.fn)
  const p1 = f && !(f.p1.length === 1 && f.p1[0].name === '-') ? f.p1.map((p) => p.name) : []
  const p2 = f?.p1.find((p) => p.name === x.p1)?.p2 ?? []
  return [list.map((f) => f.name), p1, p2]
}

/**
 * Pick a value in a column. Picking a function selects its first parameters; picking parameter 1
 * selects the first parameter 2. TODO(verify): which parameters a new function starts with
 */
export function pick(list: FnDef[], x: Assignment, col: 0 | 1 | 2, value: string): Assignment {
  if (col === 0) {
    const [, p1] = columns(list, { fn: value, p1: '', p2: '' })
    const first = p1[0] ?? ''
    const [, , p2] = columns(list, { fn: value, p1: first, p2: '' })
    return { fn: value, p1: first, p2: p2[0] ?? '' }
  }
  if (col === 1) {
    const [, , p2] = columns(list, { ...x, p1: value })
    return { ...x, p1: value, p2: p2[0] ?? '' }
  }
  return { ...x, p2: value }
}

/** Text of an assignment on the USER DEFINED KEYS / KNOBS pages ("---" when unassigned, RM p197 NOTE). */
export function assignmentLines(x: Assignment): string[] {
  if (x.fn === 'NO ASSIGN') return ['---']
  return [x.fn, x.p1, x.p2].filter(Boolean)
}

export { KEY_FUNCTIONS, KNOB_FUNCTIONS }

/** Move the selection of a column by detents (multifunction knobs / ▲▼ in the assignment windows). */
export function stepAssign(list: FnDef[] | null, encoders: string[], x: Assignment, col: 0 | 1 | 2, d: number): Assignment {
  const opts = list ? columns(list, x)[col] : col === 0 ? encoders : []
  if (!opts.length) return x
  const cur = [x.fn, x.p1, x.p2][col]
  const v = opts[Math.max(0, Math.min(opts.length - 1, Math.max(0, opts.indexOf(cur)) + d))]
  return list ? pick(list, x, col, v) : { fn: v, p1: '', p2: '' }
}
