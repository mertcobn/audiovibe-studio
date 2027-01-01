// The keyboard window and the NAME window (OM p.90, p.158-160). What is typed goes straight into the name or title it is open for.

import { okSelect } from './dante'
import { fileText, NAMING, pressFile } from './files'
import type { Draft } from 'immer'
import { COLOR_NAMES, DCAS, MATRICES, MIXES, MUTE_GROUPS, CHANNELS, type Pm7State } from './state'
import { askRecorder } from './recorderMenu'
import { storeText } from './sceneMenu'
import { libTitle } from './library'
import { kindOf, numOf, stripOf } from './strips'

type S = Pm7State | Draft<Pm7State>
type D = Draft<Pm7State>
/** What a Dante device label cannot hold: only letters, digits and '-' (the dimmed keys, online manual p.315). */
const LABEL_OUT = /[^A-Za-z0-9-]/g
interface Text { get: () => string; set: (v: string) => void; max: number; /** ENTER, where nothing is written before it. */ done?: () => void }

/** Name, colour and icon of anything the NAME window edits ('ch 1', 'dca 4', 'mute 2'). */
export const named = (s: S, id: string) => (kindOf(id) === 'dca' ? s.dcas[numOf(id)] : stripOf(s, id))
export const nameText = (s: S, id: string) => (kindOf(id) === 'mute' ? s.muteNames[numOf(id)] : named(s, id)?.name) ?? ''
/** The five columns of the NAME tab. */
const list = (kind: string, n: number) => Array.from({ length: n }, (_, i) => `${kind} ${i + 1}`)
export const NAME_COLUMNS: [string, string[]][] = [
  ['INPUT NAME', list('ch', CHANNELS)], ['MIX / ST NAME', [...list('mix', MIXES), 'st a', 'st b']], ['MATRIX NAME', list('mtx', MATRICES)], ['DCA NAME', list('dca', DCAS)], ['MUTE NAME', list('mute', MUTE_GROUPS)],
]
const NAME_MAX = 8

/** The texts the keyboard window edits on its own (`ui.edit`: 'verb|…'). */
const EDITS: Record<string, (s: S, ...a: string[]) => Text | null> = {
  lib: (s, no) => { const x = libTitle(s, no); return x ? { get: () => x.title, set: (v) => { x.title = v }, max: 16 } : null },
  scset: (s) => ({ get: () => s.scene.set.comment, set: (v) => { s.scene.set.comment = v }, max: 128 }),
  rec: (s, what) => ({ get: () => s.ui.rk.typed, set: (v) => { s.ui.rk.typed = v }, max: what === 'artist' || what === 'title' ? 128 : 64, done: () => askRecorder(s as D, `${what} ${s.ui.rk.typed}`) }),
  bank: (s, n) => ({ get: () => s.customNames[Number(n)] ?? '', set: (v) => { if (Number(n) in s.customNames) s.customNames[Number(n)] = v }, max: 8 }),
}

/** What the open keyboard writes into. */
export function textOf(s: S): Text | null {
  if (s.ui.edit) return EDITS[s.ui.edit.split('|')[0]]?.(s, ...s.ui.edit.split('|').slice(1)) ?? null
  if (s.ui.popup === 'store') return storeText(s)
  const [verb, a, b] = s.ui.sub.split('|')
  if (verb === 'sl-name' || NAMING[verb]) return fileText(s)
  if (verb === 'dt-sel' && (s.ui.dt.tab === 'DVS' || s.ui.dt.tab === 'MANUAL')) return { get: () => s.ui.dt.label, max: 31, set: (v) => { s.ui.dt.label = v.replace(LABEL_OUT, '') }, done: () => okSelect(s as D, Number(a)) }
  if (verb === 'name' && b === 'kbd') return { get: () => nameText(s, a), max: NAME_MAX, set: (v) => { if (kindOf(a) === 'mute') s.muteNames[numOf(a)] = v; else { const x = named(s, a); if (x) x.name = v } } }
  return null
}
const nextText = (d: D): void => {
  if (d.ui.popup === 'store') { d.ui.sc.field = d.ui.sc.field === 'title' ? 'comment' : 'title'; d.ui.kbd.caret = storeText(d).get().length; return }
  const [verb, id] = d.ui.sub.split('|')
  if (verb === 'sl-name') { pressFile(d, 'sl-field', d.ui.fs.field === 'name' ? 'comment' : 'name'); return }
  if (verb !== 'name') return
  const column = NAME_COLUMNS.find(([, ids]) => ids.includes(id))?.[1] ?? []
  openKeyboard(d, `name|${column[(column.indexOf(id) + 1) % column.length]}|kbd`)
}
export function openKeyboard(d: D, sub = d.ui.sub): void {
  d.ui.sub = sub
  d.ui.kbd.caret = textOf(d)?.get().length ?? 0
}

/** Opens the keyboard window for one of EDITS. */
export function editText(d: D, what: string): void {
  d.ui.edit = what
  const t = textOf(d)
  if (t) d.ui.kbd.caret = t.get().length
  else d.ui.edit = ''
}

export function typeKey(d: D, key: string): void {
  const t = textOf(d)
  if (!t) return
  const k = d.ui.kbd
  const now = t.get()
  const at = Math.min(now.length, k.caret)
  const put = (v: string) => {
    const add = v.slice(0, t.max - now.length)
    t.set(now.slice(0, at) + add + now.slice(at))
    k.caret = at + add.length
  }
  switch (key) {
    case 'COPY': k.clip = now; if (!now) k.clip = ''; return
    case 'CUT': k.clip = now; t.set(''); k.caret = 0; return
    case 'PASTE': return put(k.clip)
    case 'CLEAR': t.set(''); k.caret = 0; return
    case 'DEL': t.set(now.slice(0, at) + now.slice(at + 1)); return
    case 'BS': if (at) { t.set(now.slice(0, at - 1) + now.slice(at)); k.caret = at - 1 } return
    case 'LEFT': k.caret = Math.max(0, at - 1); return
    case 'RIGHT': k.caret = Math.min(now.length, at + 1); return
    case 'SHIFT': k.shift = !k.shift; return
    case 'SPACE': return put(' ')
    case 'TAB': return nextText(d)
    case 'ENTER': t.done?.(); if (d.ui.edit) d.ui.edit = ''; else if (d.ui.sub.startsWith('name|')) d.ui.sub = ''; return
    default: if (key.length === 1) put(key)
  }
}

/** Templates of an icon (OM p.159: ten; the picture shows KICK's, the others start with their own name). */
const FACTORY: Record<string, string[]> = { Kick: ['Kick', 'BassDrum', 'B.Dr', 'SubKick', 'Foot', 'Kick18"', 'Kick22"', 'Kick24"'] }
export const template = (s: S, icon: string, i: number) => s.ui.templates[`${icon}|${i}`] ?? (FACTORY[icon] ?? (icon === 'Blank' ? [] : [icon.slice(0, NAME_MAX)]))[i] ?? ''

export function pressName(d: D, verb: string, a: string): void {
  const [, id] = d.ui.sub.split('|')
  const x = named(d, id)
  switch (verb) {
    case 'color': if (x && (COLOR_NAMES as readonly string[]).includes(a)) x.color = a; return
    case 'icon': if (x) x.icon = a; return
    case 'template': {
      if (!x) return
      if (d.ui.entry === 'save') { d.ui.templates[`${x.icon}|${a}`] = x.name; d.ui.entry = ''; return }
      const name = template(d, x.icon, Number(a))
      if (name) x.name = name
      return
    }
    case 'save-template': d.ui.entry = d.ui.entry === 'save' ? '' : 'save'
  }
}
