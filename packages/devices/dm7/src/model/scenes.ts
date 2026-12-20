// Scene memory (RM p.73-90): store, update, recall (with FOCUS and Recall Safe), duplicate, delete,
// Clear Mix Data, Recall Undo and Global Paste. Pure functions on an immer draft of the state.

import type { Draft } from 'immer'
import { createDm7State, sceneData, type Channel, type Dm7State, type SceneData, type SceneEntry } from './state'

export const SCENE_MAX = 500

/** FOCUS / Global Paste categories of a channel (RM p.77, 88). */
export const FOCUS_CATS = ['HA', 'EQ', 'Dynamics', 'Fader/ON', 'Send', 'Name', 'DCA/Mute', 'Output'] as const
type Cat = (typeof FOCUS_CATS)[number]

const CH_KEYS: Record<Exclude<Cat, 'Output'>, (keyof Channel)[]> = {
  HA: ['gain', 'dgain', 'phantom', 'invert'],
  EQ: ['hpf', 'eq'],
  Dynamics: ['dyn1', 'dyn2'],
  'Fader/ON': ['fader', 'mute', 'pan', 'toStereo', 'toStereoB'],
  Send: ['sends'],
  Name: ['name'],
  'DCA/Mute': ['dca', 'muteGroups'],
}

const copy = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T

export function sceneAt(s: Dm7State, no: number): SceneEntry | undefined {
  return s.scenes.find((x) => x.no === no)
}

function stamp(): string {
  const d = new Date()
  const p = (n: number) => String(n).padStart(2, '0')
  // as on RM p.73: 08/10/2023 21:10:51
  return `${p(d.getMonth() + 1)}/${p(d.getDate())}/${d.getFullYear()} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`
}

function put(d: Draft<Dm7State>, e: SceneEntry): void {
  const i = d.scenes.findIndex((x) => x.no === e.no)
  if (i >= 0) d.scenes[i] = e
  else {
    d.scenes.push(e)
    d.scenes.sort((a, b) => a.no - b.no)
  }
}

/** Stores the current mix as scene `no` (overwrites it). */
export function storeScene(d: Draft<Dm7State>, no: number, title: string): void {
  if (no < 1 || no > SCENE_MAX) return
  const old = d.scenes.find((x) => x.no === no)
  put(d, {
    no, title, comment: old?.comment ?? '', focus: old?.focus ?? false, focusCats: old ? [...old.focusCats] : FOCUS_CATS.map(() => true),
    fade: old?.fade ?? 0, fadeOn: old?.fadeOn ?? false, stamp: stamp(), data: sceneData(d as Dm7State),
  })
  d.ui.sceneCur = no
  d.ui.scene = no
}

/** What the last Update overwrote and the last Delete removed (Undo Update / Undo Delete, RM SCENE LIST screen;
 * this session only, not saved). */
let undoUpd: { no: number; data: SceneData; stamp: string } | null = null
let undoDel: SceneEntry | null = null

/** Update: overwrites the scene recalled or stored last with the current mix. */
export function updateScene(d: Draft<Dm7State>): void {
  const e = d.scenes.find((x) => x.no === d.ui.sceneCur)
  if (!e) return
  undoUpd = { no: e.no, data: copy(e.data) as SceneData, stamp: e.stamp }
  e.data = sceneData(d as Dm7State)
  e.stamp = stamp()
}

/** The mix before the last recall (Recall Undo; this session only, not saved). */
let undo: SceneData | null = null

function apply(d: Draft<Dm7State>, data: SceneData, cats: readonly boolean[]): void {
  const on = (c: Cat) => cats[FOCUS_CATS.indexOf(c)]
  data.channels.forEach((src, i) => {
    if (d.safe.ch[i]) return
    const dst = d.channels[i] as Channel
    for (const [cat, keys] of Object.entries(CH_KEYS)) {
      if (!on(cat as Cat)) continue
      for (const k of keys) (dst as unknown as Record<string, unknown>)[k] = copy(src[k])
    }
  })
  if (on('DCA/Mute')) {
    d.dcas = copy(data.dcas)
    d.muteGroups = copy(data.muteGroups)
  }
  if (on('Output')) {
    data.mixes.forEach((m, i) => { if (!d.safe.mix[i]) d.mixes[i] = copy(m) })
    d.matrices = copy(data.matrices)
    d.stereo = copy(data.stereo)
    d.mono = copy(data.mono)
  }
}

/** Recalls scene `no`: FOCUS limits the categories, Recall Safe channels and mixes stay. */
export function recallScene(d: Draft<Dm7State>, no: number): void {
  const e = d.scenes.find((x) => x.no === no)
  if (!e) return
  undo = sceneData(d as Dm7State)
  apply(d, copy(e.data) as SceneData, e.focus ? e.focusCats : FOCUS_CATS.map(() => true))
  d.ui.sceneCur = no
  d.ui.scene = no
}

export function undoRecall(d: Draft<Dm7State>): void {
  if (!undo) return
  apply(d, undo, FOCUS_CATS.map(() => true))
  undo = null
}

export function deleteScene(d: Draft<Dm7State>, no: number): void {
  const e = d.scenes.find((x) => x.no === no)
  if (e) undoDel = copy(e as SceneEntry)
  d.scenes = d.scenes.filter((x) => x.no !== no)
}

/** Undo Update: the updated scene gets back what it held before. */
export function undoUpdate(d: Draft<Dm7State>): void {
  const e = undoUpd && d.scenes.find((x) => x.no === undoUpd!.no)
  if (!e || !undoUpd) return
  e.data = undoUpd.data
  e.stamp = undoUpd.stamp
  undoUpd = null
}

/** Undo Delete: the deleted scene comes back (unless its number was stored again since). */
export function undoDelete(d: Draft<Dm7State>): void {
  if (!undoDel || d.scenes.some((x) => x.no === undoDel!.no)) return
  put(d, undoDel)
  undoDel = null
}

/** Duplicate: a copy into the first free number after it. */
export function duplicateScene(d: Draft<Dm7State>, no: number): void {
  const e = d.scenes.find((x) => x.no === no)
  if (!e) return
  let n = no + 1
  while (n <= SCENE_MAX && d.scenes.some((x) => x.no === n)) n++
  if (n > SCENE_MAX) return
  put(d, { ...copy(e as SceneEntry), no: n, stamp: stamp() })
}

/** Clear Mix Data: the current mix back to the factory one (names and patch kept, RM p.74). */
export function clearMix(d: Draft<Dm7State>): void {
  const f = createDm7State()
  const names = d.channels.map((c) => c.name)
  apply(d, sceneData(f), FOCUS_CATS.map(() => true))
  names.forEach((n, i) => { d.channels[i].name = n })
}

export function setFocusCat(d: Draft<Dm7State>, no: number, k: number, on: boolean): void {
  const e = d.scenes.find((x) => x.no === no)
  if (e && k >= 0 && k < FOCUS_CATS.length) e.focusCats[k] = on
}

/** Global Paste: the current channel `ch`'s category `k` into the stored scenes `nos`. */
export function globalPaste(d: Draft<Dm7State>, ch: number, k: number, nos: number[]): void {
  const cat = FOCUS_CATS[k]
  for (const no of nos) {
    const e = d.scenes.find((x) => x.no === no)
    if (!e) continue
    if (cat === 'Output') {
      e.data.mixes = copy(d.mixes as Dm7State['mixes'])
      continue
    }
    for (const key of CH_KEYS[cat]) (e.data.channels[ch] as unknown as Record<string, unknown>)[key] = copy(d.channels[ch][key])
  }
}

/** FADE TIME (RM p.80): channel faders at fraction t (0…1) of the way from `from` to `to` (−∞ starts at −60). */
export function fadeFaders(d: Draft<Dm7State>, from: number[], to: number[], t: number): void {
  const OFF = -138
  from.forEach((a, i) => {
    const b = to[i]
    if (a === b || !d.channels[i]) return
    if (t >= 1) { d.channels[i].fader = b; return }
    const a1 = a <= OFF ? -60 : a
    const b1 = b <= OFF ? -60 : b
    const v = a1 + (b1 - a1) * t
    d.channels[i].fader = (b <= OFF && t > 0.95) ? OFF : Math.round(v * 10) / 10
  })
}
