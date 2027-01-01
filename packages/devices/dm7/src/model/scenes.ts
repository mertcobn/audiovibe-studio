// Scene memory (RM p.73-90): store, update, recall (with FOCUS and Recall Safe), duplicate, delete,
// Clear Mix Data, Recall Undo and Global Paste. Pure functions on an immer draft of the state.

import type { Draft } from 'immer'
import { allFocus, createDm7State, FOCUS_PARAMS, MATRICES, MIXES, noSafe, OUT_ROWS, sceneData, sceneEntry, type Channel, type Dm7State, type SceneData, type SceneEntry, type SceneFocus } from './state'
import { heldByRecall, putHeld } from './danteNet'
import { syncRacks } from './rack'

export { FOCUS_PARAMS }

export const SCENE_MAX = 500

/** What each FOCUS column of a channel holds ('Patch' and the sends are handled apart). */
const CH_KEYS: Record<string, (keyof Channel)[]> = {
  Name: ['name'], HA: ['gain', 'phantom', 'invert'], 'D.Gain': ['dgain'], EQ: ['hpf', 'lpf', 'eq'], DYN1: ['dyn1'], DYN2: ['dyn2'], Delay: ['delay'], 'D.Out': ['direct'],
  Insert: ['insOn', 'insPt'], 'DCA Assign': ['dca'], 'Mute Assign': ['muteGroups'], 'To MT1-12': ['mtx'], 'CH ON': ['mute'], Fader: ['fader'], 'Pan/To ST': ['pan', 'toStereo', 'toStereoB'],
}
const SENDS: Record<string, number> = { 'To MX1-12': 0, 'To MX13-24': 12, 'To MX25-36': 24, 'To MX37-48': 36 }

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
  if (old?.protect) return
  put(d, {
    ...sceneEntry(no, title), ...(old && copy({ ...(old as SceneEntry), data: null })), title, stamp: stamp(), data: sceneData(d as Dm7State),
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
  if (!e || e.protect) return
  undoUpd = { no: e.no, data: copy(e.data) as SceneData, stamp: e.stamp }
  e.data = sceneData(d as Dm7State)
  e.stamp = stamp()
}

/** The mix before the last recall (Recall Undo; this session only, not saved). */
let undo: SceneData | null = null

/** Another console comes on screen: these are of the one before, maybe of another project. */
export function forgetUndo(): void {
  undoUpd = undoDel = undo = job = null
}

const bit = (bits: number, k: number) => (bits & (1 << k)) !== 0

/** A channel's FOCUS column `param` from `src` into `dst`. */
function pasteParam(dst: Channel, src: Channel, param: string): void {
  const from = SENDS[param]
  if (from !== undefined) for (let m = from; m < from + 12; m++) dst.sends[m] = copy(src.sends[m])
  const routes = from ?? (param === 'To MT1-12' ? MIXES : undefined)
  if (routes !== undefined) for (let m = routes; m < routes + 12; m++) dst.route[m] = src.route[m]
  for (const k of CH_KEYS[param] ?? []) (dst as unknown as Record<string, unknown>)[k] = copy(src[k])
}

const OUT_ID = (row: number) => (row < MIXES ? `mix${row + 1}` : row < MIXES + MATRICES ? `mtx${row - MIXES + 1}` : row === MIXES + MATRICES ? 'st' : 'stb')
/** The FOCUS output row an output port's source belongs to, -1 none (CUE, MONITOR, a Direct Out …). */
const outRowOf = (src: string) => Array.from({ length: OUT_ROWS }, (_, r) => r).find((r) => (r < MIXES + MATRICES ? src === OUT_ID(r) : src === `${OUT_ID(r)}L` || src === `${OUT_ID(r)}R`)) ?? -1

/** Brings the scene's data back: `want` limits it (FOCUS), `safe` keeps its rows' parameters (Recall Safe). */
function apply(d: Draft<Dm7State>, data: SceneData, want: SceneFocus, safe: SceneFocus | null): void {
  const kept = safe ?? NOTHING
  const row = (kind: 'ch' | 'out' | 'dca', i: number) => {
    const w = want[`${kind}On`][i] ? want[kind][i] : 0
    return w & ~(kept[`${kind}On`][i] ? kept[kind][i] : 0)
  }
  data.channels.forEach((src, i) => {
    const bits = row('ch', i)
    const dst = d.channels[i] as Channel
    FOCUS_PARAMS.forEach((p, k) => { if (bit(bits, k)) pasteParam(dst, src, p) })
    if (bit(bits, 0) && data.patch) for (const k of ['inputs', 'inputsB', 'useB'] as const) (d.patch[k] as unknown[])[i] = data.patch[k][i]
    if (want.link && !kept.link) dst.link = src.link
  })
  const outBus = (r: number, dst: Record<string, unknown>, src: Record<string, unknown>) => {
    const keys = [[], ['name'], ['mute', 'monoSum'], ['fader'], ['pan', 'toStereo', 'toStereoB', 'stPoint'], ['matrix', 'route']]
    keys.forEach((l, k) => { if (bit(row('out', r), k)) for (const key of l) if (key in src) dst[key] = copy(src[key]) })
  }
  const any = (v: unknown) => v as Record<string, unknown>
  data.mixes.forEach((m, i) => outBus(i, any(d.mixes[i]), any(m)))
  data.matrices.forEach((m, i) => outBus(MIXES + i, any(d.matrices[i]), any(m)))
  outBus(MIXES + MATRICES, any(d.stereo), any(data.stereo))
  outBus(MIXES + MATRICES + 1, any(d.mono), any(data.mono))
  data.patch?.outputs.forEach((src, p) => {
    const r = outRowOf(src)
    if (r < 0 || bit(row('out', r), 0)) d.patch.outputs[p] = src
  })
  data.dcas.forEach((x, i) => {
    const bits = row('dca', i)
    if (bit(bits, 0)) d.dcas[i].name = x.name
    if (bit(bits, 1)) d.dcas[i].mute = x.mute
    if (bit(bits, 2)) d.dcas[i].fader = x.fader
  })
  if (want === ALL || want.ch.some((b) => bit(b, FOCUS_PARAMS.indexOf('Mute Assign')))) d.muteGroups = copy(data.muteGroups)
  const { rack, bus, layer } = data
  if (rack) for (const k of ['fx', 'premium', 'geq'] as const) rack[k].forEach((x, i) => { if (want[k][i] && !kept[k][i]) (d.rack[k] as unknown[])[i] = copy(x) })
  if (rack) syncRacks(d)
  if (bus && want.busType && !kept.busType) Object.assign(d.setup, copy(bus))
  if (layer && want.layer && !kept.layer) Object.assign(d.ui, layer)
}
const ALL = allFocus(true)
const NOTHING = noSafe()

/** What a recall starts besides the new values (ui/recall.ts runs it): faders and pans on their way, and the PLAYBACK LINK song. */
export interface FadeItem { kind: 'fader' | 'pan' | 'dca'; i: number; from: number; to: number; at: number; secs: number }
export interface RecallJob { fade: FadeItem[]; song: { file: string; offset: number } | null }
let job: RecallJob | null = null
export function takeRecallJob(): RecallJob | null {
  const j = job
  job = null
  return j
}

/** FADE TIME (RM p.79-81): what moves slowly; the values go back to where they were and the job carries them over. */
function startFade(d: Draft<Dm7State>, e: SceneEntry, was: SceneData): FadeItem[] {
  if (!e.fadeOn) return []
  const f = e.fader
  const out: FadeItem[] = []
  const add = (kind: FadeItem['kind'], i: number, from: number, to: number, at: number, secs: number) => { if (from !== to && (secs > 0 || at > 0)) out.push({ kind, i, from, to, at, secs }) }
  d.channels.forEach((c, i) => {
    if (!f.ch[i]) return
    const [at, secs] = f.ind ? [f.chOffset[i], f.chTime[i]] : [0, e.fade]
    if (!f.ind || f.fader[i]) add('fader', i, was.channels[i].fader, c.fader, at, secs)
    if (f.ind && f.pan[i]) add('pan', i, was.channels[i].pan, c.pan, at, secs)
  })
  d.dcas.forEach((c, i) => { if (f.dca[i]) add('dca', i, was.dcas[i].fader, c.fader, f.ind ? f.dcaOffset[i] : 0, f.ind ? f.dcaTime[i] : e.fade) })
  fadeStep(d, out, 0)
  return out
}

/** Puts the fading values where they are `t` seconds after the recall; true when all have arrived (−∞ is −60 on the way). */
export function fadeStep(d: Draft<Dm7State>, items: readonly FadeItem[], t: number): boolean {
  let done = true
  for (const x of items) {
    const p = t < x.at ? 0 : x.secs <= 0 ? 1 : Math.min(1, (t - x.at) / x.secs)
    if (p < 1) done = false
    const [a, b] = x.kind === 'pan' ? [x.from, x.to] : [Math.max(-60, x.from), Math.max(-60, x.to)]
    const v = p >= 1 ? x.to : p <= 0 ? x.from : x.kind === 'pan' ? Math.round(a + (b - a) * p) : Math.round((a + (b - a) * p) * 10) / 10
    if (x.kind === 'pan') d.channels[x.i].pan = v
    else if (x.kind === 'dca') d.dcas[x.i].fader = v
    else d.channels[x.i].fader = v
  }
  return done
}

let applied = false
/** Whether the edit just made recalled a scene or undid a recall (model/users.ts `enforce`); asked once. */
export function takeApplied(): boolean {
  const was = applied
  applied = false
  return was
}

/** Recalls scene `no`: FOCUS limits what comes back, Recall Safe keeps its rows. */
export function recallScene(d: Draft<Dm7State>, no: number): void {
  const e = d.scenes.find((x) => x.no === no) as SceneEntry | undefined
  if (!e) return
  endPreview(d)
  undo = sceneData(d as Dm7State)
  const kept = heldByRecall(d)
  apply(d, copy(e.data) as SceneData, e.focus ? e.sel : ALL, d.safe as SceneFocus)
  putHeld(d, kept)
  applied = true
  d.ui.sceneCur = no
  d.ui.scene = no
  job = { fade: startFade(d, e, undo), song: e.play && e.song ? { file: e.song, offset: e.offset } : null }
}

/** PREVIEW: what the panel held before (this session only). TODO(verify) the DM7's manuals name the key but do not describe it; taken
 * from the RIVAGE PM's Preview mode: the scene is shown and can be edited on the panel, what is heard does not change. */
let real: SceneData | null = null
export function previewScene(d: Draft<Dm7State>, no: number): void {
  const e = d.scenes.find((x) => x.no === no)
  if (!e) return
  if (!d.ui.preview) real = sceneData(d as Dm7State)
  apply(d, copy(e.data) as SceneData, ALL, null)
  applied = true
  d.ui.preview = true
}
export function endPreview(d: Draft<Dm7State>): void {
  if (!d.ui.preview) return
  if (real) { apply(d, real, ALL, null); applied = true }
  real = null
  d.ui.preview = false
}

export function undoRecall(d: Draft<Dm7State>): void {
  if (!undo) return
  apply(d, undo, ALL, null)
  applied = true
  undo = null
}

export function deleteScene(d: Draft<Dm7State>, no: number): void {
  const e = d.scenes.find((x) => x.no === no)
  if (e?.protect) return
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
  const { patch: _patch, rack: _rack, bus: _bus, layer: _layer, ...mix } = sceneData(f)
  apply(d, mix, ALL, d.safe as SceneFocus)
  names.forEach((n, i) => { d.channels[i].name = n })
}

/** Global Paste (RM p.88-89): the current channel `ch`'s parameters (FOCUS columns) into the stored scenes `nos`. */
export function globalPaste(d: Draft<Dm7State>, ch: number, params: readonly number[], nos: readonly number[]): void {
  for (const no of nos) {
    const e = d.scenes.find((x) => x.no === no)
    if (!e) continue
    for (const p of params) {
      pasteParam(e.data.channels[ch] as Channel, d.channels[ch] as Channel, FOCUS_PARAMS[p])
      if (p === 0 && e.data.patch) for (const k of ['inputs', 'inputsB', 'useB'] as const) (e.data.patch[k] as unknown[])[ch] = d.patch[k][ch]
    }
  }
}

/** Protect (lock) symbol pressed: the scene's write protection on or off. */
export function toggleProtect(d: Draft<Dm7State>, no: number): void {
  const e = d.scenes.find((x) => x.no === no)
  if (e) e.protect = !e.protect
}

/** Current scene select button (RM p.73, p.289): the scene recalled or stored most recently is selected. */
export function selectCurrent(d: Draft<Dm7State>): void {
  if (d.ui.sceneCur > 0) d.ui.scene = d.ui.sceneCur
}

export type SortKey = 'no' | 'title' | 'comment' | 'stamp'

/** The scene numbers in list order (Sort buttons, RM p.73): by No. every number; by Title, Comment or Time Stamp the stored
 * scenes; pressed again, the other way round. */
export function sceneOrder(s: Dm7State, by: SortKey, up: boolean): number[] {
  if (by === 'no') {
    const all = Array.from({ length: SCENE_MAX }, (_, i) => i + 1)
    return up ? all : all.reverse()
  }
  // a time stamp reads MM/DD/YYYY hh:mm:ss: compared as YYYY MM DD hh:mm:ss
  const key = (e: SceneEntry) => (by === 'stamp' ? e.stamp.replace(/^(\d+)\/(\d+)\/(\d+)/, '$3/$1/$2') : e[by])
  const list = [...s.scenes].sort((a, b) => key(a).localeCompare(key(b), undefined, { numeric: true }) || a.no - b.no).map((e) => e.no)
  return up ? list : list.reverse()
}
