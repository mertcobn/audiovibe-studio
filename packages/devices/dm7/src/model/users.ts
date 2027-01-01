// USER SETUP (RM p.98-99, 112-115): who is logged in, the user authentication keys and what each user may operate. The rights are
// enforced in one place: `enforce` compares the console before and after an edit of its surface and puts back what the user may not
// touch. Keys belong to the project's console: a settings file (dm7f.ts) never holds them; a .DM7U is one key, saved on purpose.

import { produce, type Draft } from 'immer'
import type { Channel, Dm7State } from './state'

type S = Dm7State | Draft<Dm7State>
type D = Draft<Dm7State>

/** Switches of CREATE USER KEY outside Ch Operation and the racks. The Automixer button is left out: the site has no automixer. */
export const FLAGS = ['inPatch', 'inName', 'outPatch', 'outName', 'bus', 'muteAssign', 'muteControl', 'sceneStore', 'sceneRecall', 'libStore', 'libRecall',
  'osc', 'talkback', 'solo', 'mixer', 'outPort', 'midi', 'dante'] as const
export type LevelFlag = (typeof FLAGS)[number]
/** Strips of Ch Operation: CH 1-120, MIX 1-48, MATRIX 1-12, STEREO A, B, DCA 1-24. */
export const MIX_AT = 120
export const MTX_AT = 168
export const ST_AT = 180
export const DCA_AT = 182
export const LEVEL_STRIPS = 206
export interface UserLevel { strips: number[]; may: Record<LevelFlag, boolean>; premium: boolean[]; fx: boolean[]; eq: boolean[] }
/** A user authentication key in place `slot` (1-10) of the internal storage; 0 the one on a USB drive, here only while it is logged in. */
export interface UserKey { slot: number; name: string; comment: string; pass: string; power: boolean; level: UserLevel }
/** `at`: 'admin', 'guest' or the slot of the key logged in. The Administrator's password is `setup.password`. */
export interface Users { at: string; guest: UserLevel; keys: UserKey[] }

/** The buttons of Ch Operation for a strip (RM p.113) with their bit. */
export function stripBits(i: number): Record<string, number> {
  if (i < MIX_AT) return { HA: 1, Processing: 2, 'Fader/ON': 4 }
  if (i < ST_AT) return { 'With Send': 1, Processing: 2, 'Fader/ON': 4 }
  return i < DCA_AT ? { Processing: 2, 'Fader/ON': 4 } : { 'DCA Main': 1, 'DCA Group Assign': 2 }
}
export const fullBits = (i: number) => Object.values(stripBits(i)).reduce((a, b) => a + b, 0)
const fill = (n: number, v: boolean) => Array<boolean>(n).fill(v)
/** Factory: no restrictions (RM p.114). */
export const createLevel = (): UserLevel => ({
  strips: Array.from({ length: LEVEL_STRIPS }, (_, i) => fullBits(i)), may: Object.fromEntries(FLAGS.map((f) => [f, true])) as Record<LevelFlag, boolean>,
  premium: fill(64, true), fx: fill(16, true), eq: fill(16, true),
})
export const createUsers = (): Users => ({ at: 'admin', guest: createLevel(), keys: [] })
export const newKey = (name = ''): UserKey => ({ slot: 0, name, comment: '', pass: '', power: false, level: createLevel() })
export const KEY_SLOTS = 10
export const NAME_LEN = 16
export const COMMENT_LEN = 32
export const PASS_LEN = 8

/** All On / All Off. */
export function setAll(l: UserLevel, on: boolean): void {
  l.strips.forEach((_, i) => { l.strips[i] = on ? fullBits(i) : 0 })
  for (const f of FLAGS) l.may[f] = on
  for (const r of [l.premium, l.fx, l.eq]) r.fill(on)
}

const keyAt = (s: S): UserKey | undefined => s.users.keys.find((k) => `${k.slot}` === s.users.at)
export const userName = (s: S) => (s.users.at === 'guest' ? 'Guest' : (keyAt(s)?.name ?? 'Administrator'))
/** The password of the user logged in. */
export const passOf = (s: S) => (s.users.at === 'guest' ? '' : (keyAt(s)?.pass ?? s.setup.password))
export function setPass(d: D, text: string): void {
  const k = keyAt(d)
  if (k) k.pass = text
  else if (d.users.at !== 'guest') d.setup.password = text
}
/** The Administrator, or a key with Power User: no restrictions. */
export const powerful = (s: S) => s.users.at !== 'guest' && (keyAt(s)?.power ?? true)
/** What the user may operate, null for everything. */
export const levelOf = (s: S): UserLevel | null => (powerful(s) ? null : s.users.at === 'guest' ? s.users.guest : keyAt(s)!.level)
export const may = (s: S, f: LevelFlag) => levelOf(s)?.may[f] ?? true

/** The password `at` asks for, '' none. */
export const askedPass = (s: S, at: string) => (at === 'guest' ? '' : at === 'admin' ? s.setup.password : (s.users.keys.find((k) => `${k.slot}` === at)?.pass ?? ''))
export function login(d: D, at: string, pass: string): boolean {
  if (at !== 'guest' && at !== 'admin' && !d.users.keys.some((k) => `${k.slot}` === at)) return false
  if (askedPass(d, at) !== pass) return false
  d.users.at = at
  if (at !== '0') d.users.keys = d.users.keys.filter((k) => k.slot)
  return true
}
/** Logs in with a .DM7U file; it takes no place in the internal storage. */
export function loginUsb(d: D, key: UserKey, pass: string): boolean {
  if (key.pass !== pass) return false
  d.users.keys = [{ ...key, slot: 0 }, ...d.users.keys.filter((k) => k.slot)]
  d.users.at = '0'
  return true
}
/** Saves a key in place `slot`, over the one there. */
export function saveKey(d: D, slot: number, key: UserKey): void {
  if (slot < 1 || slot > KEY_SLOTS) return
  d.users.keys = [...d.users.keys.filter((k) => k.slot !== slot), { ...key, slot }].sort((a, b) => a.slot - b.slot)
}
/** Clear: the key goes; the one logged in stays. */
export function clearKey(d: D, slot: number): void {
  if (`${slot}` !== d.users.at) d.users.keys = d.users.keys.filter((k) => k.slot !== slot)
}

// ---- saved
type Raw = Record<string, unknown>
const obj = (v: unknown): Raw => (v !== null && typeof v === 'object' && !Array.isArray(v) ? (v as Raw) : {})
const flags = (raw: unknown, n: number) => { const l = Array.isArray(raw) ? raw : []; return Array.from({ length: n }, (_, i) => l[i] !== false) }
const text = (v: unknown, n: number) => (typeof v === 'string' ? v.slice(0, n) : '')
function repairLevel(raw: unknown): UserLevel {
  const r = obj(raw)
  const l = createLevel()
  const strips = Array.isArray(r.strips) ? r.strips : []
  const m = obj(r.may)
  return { strips: l.strips.map((full, i) => (Number.isInteger(strips[i]) ? (strips[i] as number) & full : full)), may: Object.fromEntries(FLAGS.map((f) => [f, m[f] !== false])) as UserLevel['may'], premium: flags(r.premium, 64), fx: flags(r.fx, 16), eq: flags(r.eq, 16) }
}
const repairKey = (raw: unknown): UserKey => { const k = obj(raw); return { slot: Number.isInteger(k.slot) ? (k.slot as number) : 0, name: text(k.name, NAME_LEN), comment: text(k.comment, COMMENT_LEN), pass: text(k.pass, PASS_LEN), power: k.power === true, level: repairLevel(k.level) } }
export function repairUsers(raw: unknown): Users {
  const r = obj(raw)
  const seen = new Set<number>()
  const keys = (Array.isArray(r.keys) ? r.keys : []).map(repairKey).filter((k) => (k.slot >= 1 || (k.slot === 0 && r.at === '0')) && k.slot <= KEY_SLOTS && !seen.has(k.slot) && seen.add(k.slot))
  const at = r.at === 'guest' || keys.some((k) => `${k.slot}` === r.at) ? (r.at as string) : 'admin'
  return { at, guest: repairLevel(r.guest), keys }
}

/** A .DM7U file (RM p.98-99 "Load .DM7U File"): Yamaha does not publish its layout, so this is the site's own and the real DM7 does not open it. */
const DM7U = 'audiovibe-dm7u'
export const encodeKey = (k: UserKey) => JSON.stringify({ format: DM7U, version: 1, key: { ...k, slot: 0 } })
export function decodeKey(file: string): UserKey | null {
  try {
    const f = obj(JSON.parse(file))
    return f.format === DM7U && f.key ? repairKey(f.key) : null
  } catch {
    return null
  }
}

// ---- the rights
const HA = new Set<string>(['gain', 'phantom', 'gc', 'gcRef'])
const LEVELS = new Set<string>(['fader', 'mute', 'over', 'pan', 'toStereo', 'toStereoB', 'lcr', 'csr'])
const MIXER = ['clock', 'unitMode', 'splitA', 'comp', 'active48', 'delayScale', 'dhcp', 'ip'] as const
const MIDI = ['midiCh', 'midiPc', 'midiCc'] as const
const BUS = ['fixed', 'pair', 'panLink'] as const

/** `next` with everything `prev`'s user may not change put back; `ui.denied` counts up when something was. `recalled`: the edit recalled a scene. */
export function enforce(prev: Dm7State, next: Dm7State, recalled = false): Dm7State {
  const lv = levelOf(prev)
  if (!lv || prev === next) return next
  if (recalled) return lv.may.sceneRecall ? { ...next, users: prev.users } : { ...prev, ui: { ...prev.ui, denied: prev.ui.denied + 1 } }
  const bit = (i: number, b: number) => (lv.strips[i] & b) !== 0
  return produce(next, (d) => {
    let denied = false
    /** Keeps the old value of `k` unless `ok`. */
    const hold = <T extends object>(to: T, n: T, p: T, k: keyof T, ok: boolean) => { if (n[k] !== p[k] && !ok) { to[k] = p[k]; denied = true } }
    /** The same, entry by entry. */
    const each = <T,>(to: T[], n: readonly T[], p: readonly T[], ok: (i: number) => boolean) => { if (n !== p) n.forEach((v, i) => { if (v !== p[i] && !ok(i)) { to[i] = p[i]; denied = true } }) }
    const m = lv.may
    next.channels.forEach((n, i) => {
      const p = prev.channels[i]
      if (n === p) return
      const to = d.channels[i] as Channel
      for (const k of Object.keys(n) as (keyof Channel)[]) {
        if (k === 'sends') each(to.sends, n.sends, p.sends, (b) => bit(i, 4) && bit(MIX_AT + b, 1))
        else if (k === 'mtx') each(to.mtx, n.mtx, p.mtx, (b) => bit(i, 4) && bit(MTX_AT + b, 1))
        else if (k === 'dca') each(to.dca, n.dca, p.dca, (g) => bit(DCA_AT + g, 2))
        else hold(to, n, p, k, HA.has(k) ? bit(i, 1) : LEVELS.has(k) ? bit(i, 4) : k === 'name' ? m.inName : k === 'muteGroups' ? m.muteAssign : k === 'route' ? m.bus : bit(i, 2))
      }
    })
    const bus = (list: 'mixes' | 'matrices', at: number) => next[list].forEach((n, i) => {
      const p = prev[list][i]
      if (n === p) return
      for (const k of Object.keys(n) as (keyof typeof n)[]) {
        if ((k as string) === 'matrix') { const [a, b] = [n, p] as unknown as Dm7State['mixes']; each(d.mixes[i].matrix, a.matrix, b.matrix, (x) => bit(at + i, 4) && bit(MTX_AT + x, 1)) }
        else hold(d[list][i] as typeof n, n, p, k, k === 'name' ? m.outName : (k as string) === 'route' || (k as string) === 'stPoint' ? m.bus : LEVELS.has(k) ? bit(at + i, 4) : bit(at + i, 2))
      }
    })
    bus('mixes', MIX_AT)
    bus('matrices', MTX_AT)
    for (const k of ['fader', 'mute'] as const) { hold(d.stereo, next.stereo, prev.stereo, k, bit(ST_AT, 4)); hold(d.mono, next.mono, prev.mono, k, bit(ST_AT + 1, 4)) }
    each(d.stereo.matrix, next.stereo.matrix, prev.stereo.matrix, (x) => bit(ST_AT, 4) && bit(MTX_AT + x, 1))
    hold(d.mono, next.mono, prev.mono, 'monoSum', m.bus)
    each(d.dcas, next.dcas, prev.dcas, (g) => bit(DCA_AT + g, 1))
    hold(d, next, prev, 'muteGroups', m.muteControl)
    for (const k of Object.keys(next.patch) as (keyof Dm7State['patch'])[]) hold(d.patch as Dm7State['patch'], next.patch, prev.patch, k, k === 'outputs' ? m.outPatch : m.inPatch)
    each(d.rack.premium, next.rack.premium, prev.rack.premium, (i) => lv.premium[i])
    each(d.rack.fx, next.rack.fx, prev.rack.fx, (i) => lv.fx[i])
    each(d.rack.geq, next.rack.geq, prev.rack.geq, (i) => lv.eq[i])
    const su = d.setup as Dm7State['setup']
    for (const k of BUS) hold(su, next.setup, prev.setup, k, m.bus)
    for (const k of MIXER) hold(su, next.setup, prev.setup, k, m.mixer)
    for (const k of MIDI) hold(su, next.setup, prev.setup, k, m.midi)
    const to = d as Dm7State
    hold(to, next, prev, 'scenes', m.sceneStore)
    hold(to, next, prev, 'chLib', m.libStore)
    hold(to, next, prev, 'io', m.outPort)
    hold(to, next, prev, 'dante', m.dante)
    const mon = d.monitor as Dm7State['monitor']
    hold(mon, next.monitor, prev.monitor, 'osc', m.osc)
    hold(mon, next.monitor, prev.monitor, 'spk', m.outPatch)
    hold(mon, next.monitor, prev.monitor, 'talkback', m.talkback)
    for (const k of ['solo', 'soloSafe'] as const) hold(mon, next.monitor, prev.monitor, k, m.solo)
    hold(d.ui, next.ui as typeof d.ui, prev.ui as typeof d.ui, 'talkback', m.talkback)
    // of the keys, only the log-in and the user's own password
    hold(to.users, next.users, prev.users, 'guest', false)
    hold(su, next.setup, prev.setup, 'password', false)
    if (next.users.keys !== prev.users.keys) {
      const own = next.users.keys.find((k) => `${k.slot}` === prev.users.at)
      const keys = prev.users.keys.filter((k) => k.slot || next.users.at === '0').map((k) => (own && k.slot === own.slot ? { ...k, pass: own.pass } : k))
      const usb = next.users.keys.find((k) => !k.slot)
      if (usb && prev.users.at !== '0') keys.unshift(usb)
      if (JSON.stringify(keys) !== JSON.stringify(next.users.keys)) denied = true
      to.users.keys = keys
    }
    if (denied) d.ui.denied = prev.ui.denied + 1
  })
}
