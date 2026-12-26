// SCENE MEMORY (OM p.312-317, PREVIEW p.338). A scene keeps the mix as its differences from the factory mix, so a
// thousand of them fit in a project. Numbers are hundredths: 110 is scene 1.10, a sub scene of 1.00.

import { current, isDraft, produce, type Draft } from 'immer'
import { faderDb, faderY } from '../ui/geo'
import { copyParam, FILTER_PARAMS, FILTER_STRIPS, hasParam, OTHER, otherOn, paramOn, RACK_ALL, RACK_ROWS, rackOn, stripOn } from './filters'
import { askRecorder } from './recorderMenu'
import { keepIo } from './io'
import { gpiOfScene } from './gpo'
import { programFor, sendMidi } from './midiSend'
import { createIo, repairIo } from './ioState'
import { repairRack, type RackState } from './rackState'
import { applyOffsets } from './overlay'
import { createPm7State, newScene, repairPart, SCENES_MAX, sceneSet, type Filters, type Pm7State, type Scene, type SceneSet } from './state'
import { levelOf, setLevel } from './strips'

export const TITLE_MAX = 16
export const COMMENT_MAX = 128

const MIX = ['channels', 'mixes', 'matrices', 'stereos', 'dcas', 'muteGroups', 'muteNames', 'muteDimmer', 'buses', 'patch', 'links', 'rack', 'io'] as const
/** With it the fader bank of each bay (FADER BANK SELECT, OM p.325). */
type Mix = Pick<Pm7State, (typeof MIX)[number]> & { bays: { bank: string; layer: number }[] }
const STRIPS = [['channels', 'ch'], ['mixes', 'mix'], ['matrices', 'mtx'], ['stereos', 'st'], ['dcas', 'dca']] as const

const mixOf = (s: Pm7State): Mix => ({ ...Object.fromEntries(MIX.map((k) => [k, s[k]])), bays: s.ui.bays.map(({ bank, layer }) => ({ bank, layer })) }) as Mix
let factoryMix: Mix | undefined
const factory = () => (factoryMix ??= mixOf(createPm7State()))

/** What differs from `base`, as nested objects by key or index; undefined when nothing does. */
function diff(base: unknown, v: unknown): unknown {
  if (base === v) return undefined
  if (base === null || typeof base !== 'object') return v
  const out: Record<string, unknown> = {}
  for (const k of Object.keys(base)) {
    const x = diff((base as Record<string, unknown>)[k], (v as Record<string, unknown>)[k])
    if (x !== undefined) out[k] = x
  }
  return Object.keys(out).length ? out : undefined
}
function patch<T>(base: T, by: unknown): T {
  if (by === undefined) return structuredClone(base)
  if (base === null || typeof base !== 'object') return by as T
  const d = by as Record<string, unknown>
  if (Array.isArray(base)) return base.map((b, i) => patch(b, d[i])) as T
  return Object.fromEntries(Object.entries(base).map(([k, b]) => [k, patch(b, d[k])])) as T
}

const NO_IO = JSON.stringify(createIo())
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)
/** The racks and the ports go in whole: what is mounted or set there has no place in the factory mix. */
const dataOf = ({ rack, io, ...m }: Mix): string => { const { rack: none, io: _io, ...base } = factory(); return JSON.stringify({ ...(diff(base, m) as object | undefined), ...(same(rack, none) ? {} : { rack }), ...(JSON.stringify(io) === NO_IO ? {} : { io }) }) }
/** The mix as scene data; OVERLAY offsets are left out unless `offsets` (OM p.313-314). */
export function packMix(d: Draft<Pm7State>, offsets = false): string {
  const without = d.overlay.on && !offsets
  if (without) applyOffsets(d, -1)
  const out = dataOf(mixOf(plain(d) as Pm7State))
  if (without) applyOffsets(d, 1)
  return out
}
/** The mix in scene data. */
export function unpackMix(data: string): Mix {
  let raw: unknown
  try { raw = JSON.parse(data || '{}') } catch { raw = {} }
  const { rack: _none, io: _io, ...base } = factory()
  const own = raw as { rack?: unknown; io?: unknown } | null
  return { ...repairPart(base, patch(base, raw)), rack: repairRack(own?.rack), io: repairIo(own?.io) }
}
let stored: { data: string; mix: Mix } | undefined
/** Whether the mix differs from the current scene, whose number the menu bar then marks with [E]; the fader layers do not count. */
export function sceneEdited(s: Pm7State): boolean {
  const data = s.scene.cur ? s.scenes.find((x) => x.num === s.scene.cur)?.data : undefined
  if (data === undefined) return false
  if (stored?.data !== data) stored = { data, mix: unpackMix(data) }
  const { bays: _was, rack: _r, io, ...was } = stored.mix
  const { bays: _now, rack: _q, io: nowIo, ...now } = mixOf(s)
  return diff(was, now) !== undefined || !same([io.in, io.out], [nowIo.in, nowIo.out])
}
/** Whether a parameter of a strip comes from the scene. */
type Pass = (id: string, param: string) => boolean
const idOf = (kind: string, i: number) => (kind === 'st' ? `st ${'ab'[i]}` : `${kind} ${i + 1}`)
const OWN = ['recallSafe', 'isolate', 'muteSafe', 'soloSafe'] as const

/**
 * The racks after a recall. With PLUG-IN / GEQ ALLOCATION what is mounted, and what it processes, comes from the scene; without it
 * only the parameters do, where the same type is mounted in the same place (OM p.324). A side that does not pass keeps its own.
 */
function mergeRack(scene: RackState, now: RackState, pass: (i: number) => boolean): RackState {
  const all = pass(RACK_ALL)
  const out = structuredClone(all ? scene : now)
  const other = structuredClone(all ? now : scene)
  // the side of `other` goes over that of `out`: the console's where the scene is kept out, the scene's where it passes
  const takes = (i: number) => pass(i) !== all
  out.safeAlloc = now.safeAlloc
  out.range = now.range
  for (const [at, u] of Object.entries(out.units)) {
    const x = other.units[at]
    const same = x?.type === u.type && x.version === u.version
    u.safe = same ? [...now.units[at].safe] : [false, false]
    if (!same) continue
    u.params.forEach((_, k) => { if (takes(Number(at) * 2 + k)) { u.params[k] = x.params[k]; u.title[k] = x.title[k]; u.bypass[k] = x.bypass[k] } })
    if (takes(Number(at) * 2)) Object.assign(u, { tempo: x.tempo, bpm: x.bpm, key: x.key })
  }
  const geq = (half: number) => RACK_ROWS * 32 + (half >> 1)
  for (const [at, u] of Object.entries(out.geq)) {
    const x = other.geq[at]
    const same = x?.type === u.type
    u.safe = same && now.geq[at].safe
    if (same && takes(geq(Number(at)))) Object.assign(u, { ...x, src: u.src, safe: u.safe })
  }
  const same = out.auto.size === other.auto.size
  out.auto.ch.forEach((c, i) => {
    const x = other.auto.ch[i]
    c.safe = same && now.auto.ch[i].safe
    if (same && takes(geq(i))) Object.assign(c, { ...x, src: c.src, safe: c.safe })
  })
  if (same && out.auto.ch.length > 0 && takes(geq(0))) Object.assign(out.auto, { override: other.auto.override, mute: other.auto.mute })
  return out
}

/** Puts on `m` what stays as it is in `now`. */
function keep(m: Mix, now: Mix, pass: Pass, other: (i: number) => boolean, racks: (i: number) => boolean): void {
  for (const [k, kind] of STRIPS) m[k].forEach((x, i) => {
    const id = idOf(kind, i)
    const stay = FILTER_PARAMS.filter((p) => hasParam(id, p) && !pass(id, p))
    if (stay.length) for (const p of stay) copyParam(x as unknown as Record<string, unknown>, now[k][i] as unknown as Record<string, unknown>, p)
  })
  m.channels.forEach((_, i) => { if (!pass(`ch ${i + 1}`, 'patch')) for (const k of ['inputs', 'inputsB', 'useB'] as const) (m.patch[k] as unknown[])[i] = now.patch[k][i] })
  // an output port goes by the bus it plays, before or after
  const held = (src: string) => { const [kind, n] = src.split(' '); return kind === 'dout' ? !pass(`ch ${n}`, 'dout') : /^(mix|mtx|st)$/.test(kind) && !pass(`${kind} ${n}`, 'patch') }
  for (const k of ['outputs', 'dante', 'twin', 'rec'] as const) m.patch[k].forEach((src, i) => { if (held(src) || held(now.patch[k][i])) m.patch[k][i] = now.patch[k][i] })
  for (let i = 0; i < OTHER.surround; i++) if (!other(i)) {
    for (const k of ['stereo', 'fixed', 'panLink', 'minus'] as const) m.buses[k][i] = now.buses[k][i]
    for (const j of [2 * i, 2 * i + 1]) m.buses.owner[j] = now.buses.owner[j]
  }
  if (!other(OTHER.link)) m.links = structuredClone(now.links)
  m.rack = mergeRack(m.rack, now.rack, racks)
  m.bays.forEach((_, i) => { if (!other(OTHER.bay + i)) m.bays[i] = now.bays[i] })
}
const plain = <T,>(v: T): T => (isDraft(v) ? (current(v as Draft<object>) as T) : v)
/** Puts a mix on the console through Focus, Recall Safe and ISOLATE; the safes themselves are not in scenes. `focus` null: none; undefined: nothing stops it. */
function loadMix(d: Draft<Pm7State>, data: string, focus?: Filters | null): void {
  const m = unpackMix(data)
  const s = plain(d) as Pm7State
  if (focus !== undefined) {
    const kept = new Map(STRIPS.flatMap(([k, kind]) => s[k].map((x, i) => [idOf(kind, i), x] as const)))
    keep(m, mixOf(s), (id, p) => {
      const x = kept.get(id)!
      return !x.isolate && !(x.recallSafe && paramOn(s.safe, id, p)) && (!focus || (stripOn(s, 'focus', focus, id) && paramOn(focus, id, p)))
    }, (i) => !otherOn('safe', s.safe, i) && (!focus || otherOn('focus', focus, i)), (i) => !rackOn(s, 'safe', s.safe, i) && (!focus || rackOn(s, 'focus', focus, i)))
    for (const [k] of STRIPS) m[k].forEach((x, i) => {
      const now = s[k][i]
      for (const o of OWN) if (o in now) (x as unknown as Record<string, unknown>)[o] = (now as unknown as Record<string, unknown>)[o]
      if (now.isolate) (m[k] as unknown[])[i] = now
    })
  }
  const { bays, ...mix } = m
  Object.assign(d, mix)
  if (focus !== undefined) keepIo(d, s)
  bays.forEach((b, i) => { Object.assign(d.ui.bays[i], b) })
  d.override = {}
  d.ui.fading.list = []
  if (d.overlay.on) applyOffsets(d, 1)
}

export const sceneNo = (num: number) => (num / 100).toFixed(2)
export const findScene = (s: Pm7State | Draft<Pm7State>, num: number) => s.scenes.find((x) => x.num === num)
export const sceneTitle = (s: Pm7State | Draft<Pm7State>, num: number) => (num === 0 ? 'Initial Data' : findScene(s, num)?.title ?? '')

/** The number [STORE] suggests: the next free integer, or with [SHIFT] a sub scene after the current one (OM p.314). */
export function suggestNumber(s: Pm7State | Draft<Pm7State>, sub: boolean): number {
  const used = new Set(s.scenes.map((x) => x.num))
  const cur = s.scene.cur
  if (!sub) {
    let n = (Math.floor(cur / 100) + 1) * 100
    while (used.has(n)) n += 100
    return n
  }
  const end = (Math.floor(cur / 100) + 1) * 100
  const next = Math.min(end, ...[...used].filter((n) => n > cur))
  // free after it: the next tenth (1.00 → 1.10); else halfway to the next scene (1.00, 1.10 → 1.05)
  const tenth = cur - (cur % 10) + 10
  if (tenth < next) return tenth
  const half = Math.floor((cur + next) / 2)
  return half > cur ? half : cur
}

const setOf = (x: SceneSet): SceneSet => { const { comment, focusOn, focus, fadeOn, fade, fadeTo, gpiOn, gpi, playOn, song, offset } = plain(x); return { comment, focusOn, focus: { ...focus }, fadeOn, fade, fadeTo, gpiOn, gpi, playOn, song, offset } }
const NO_UNDO = { kind: '', num: 0, cur: 0, title: '', data: '' }
const sort = (d: Draft<Pm7State>) => { d.scenes.sort((a, b) => a.num - b.num) }
/** Whether a scene can be written under a number; 0.00 is the console's own. */
export const canStore = (s: Pm7State | Draft<Pm7State>, num: number) => { const old = findScene(s, num); return num > 0 && !old?.protect && (!!old || s.scenes.length < SCENES_MAX) }

/** Stores the mix with the CURRENT SETTING under a number; false when that scene is protected, the memory is full or the number is 0.00. */
export function storeScene(d: Draft<Pm7State>, num: number, title: string, comment = d.scene.set.comment, offsets = false): boolean {
  if (!canStore(d, num)) return false
  const old = findScene(d, num)
  // a new scene cannot be undone, an overwritten one can (OM p.312)
  d.scene.undo = old ? { kind: 'store', num, cur: d.scene.cur, title: old.title, data: JSON.stringify(old) } : { ...NO_UNDO }
  d.scene.set.comment = comment.slice(0, COMMENT_MAX)
  const next: Scene = { num, title: title.slice(0, TITLE_MAX), protect: false, data: packMix(d, offsets), time: Date.now(), ...setOf(d.scene.set) }
  if (old) Object.assign(old, next)
  else d.scenes.push(next)
  sort(d)
  d.scene.cur = d.scene.sel = num
  d.scene.title = next.title
  return true
}
/** [UPDATE]: the current scene takes the mix. */
export const updateScene = (d: Draft<Pm7State>) => storeScene(d, d.scene.cur, sceneTitle(d, d.scene.cur))

export function recallScene(d: Draft<Pm7State>, num: number, now = Date.now()): boolean {
  const x = findScene(d, num)
  if (!x && num !== 0) return false
  // the same scene again while its faders move: they jump there (OM p.327)
  const again = d.ui.fading.list.length > 0 && d.scene.cur === num
  const before = FILTER_STRIPS.map((id) => levelOf(d, id).fader)
  d.scene.undo = { kind: 'recall', num, cur: d.scene.cur, title: d.scene.title, data: packMix(d) }
  loadMix(d, x?.data ?? '', x?.focusOn ? plain(x.focus) : null)
  if (x) d.scene.set = setOf(x)
  if (x?.fadeOn && x.fade > 0 && !again && !d.scene.live) {
    const list = FILTER_STRIPS.flatMap((id, i): [string, number, number][] => { const to = levelOf(d, id).fader; return x.fadeTo[i] === '1' && to !== before[i] ? [[id, before[i], to]] : [] })
    for (const [id, from] of list) setLevel(d, id, from)
    d.ui.fading = { list, at: now, ms: x.fade * 1000 }
  }
  // PLAYBACK LINK: once, whatever the PLAY MODE (OM p.328)
  if (x?.playOn && x.song && !d.scene.live) askRecorder(d, `link ${x.offset} ${x.song}`)
  d.scene.cur = d.scene.sel = num
  d.scene.title = sceneTitle(d, num)
  if (x?.gpiOn) gpiOfScene(d, x.gpi, now)
  if (d.setup.midi.pcTx && num) sendMidi(programFor(d, num))
  return true
}
/** Fade (OM p.326): each fader where it is by now, along its travel. */
export function stepFades(d: Draft<Pm7State>, now: number): void {
  const { list, at, ms } = d.ui.fading
  const k = Math.min(1, Math.max(0, (now - at) / (ms || 1)))
  for (const [id, from, to] of list) setLevel(d, id, k === 1 ? to : faderDb(faderY(from) + (faderY(to) - faderY(from)) * k))
  if (k === 1) d.ui.fading.list = []
}
/** A moving fader that is touched stops there (OM p.327). */
export function stopFade(d: Draft<Pm7State>, id: string): void {
  if (d.ui.fading.list.some((x) => x[0] === id)) d.ui.fading.list = d.ui.fading.list.filter((x) => x[0] !== id)
}
/** [UNDO], and again to redo (OM p.312). */
export function undoScene(d: Draft<Pm7State>): void {
  const u = { ...d.scene.undo }
  if (u.kind === 'recall') {
    d.scene.undo = { ...u, cur: d.scene.cur, title: d.scene.title, data: packMix(d) }
    loadMix(d, u.data, null)
    d.scene.cur = d.scene.sel = u.cur
    d.scene.title = u.title
  } else if (u.kind === 'store') {
    const x = findScene(d, u.num)
    if (!x) return
    d.scene.undo = { ...u, cur: d.scene.cur, title: x.title, data: JSON.stringify(x) }
    Object.assign(x, repairPart(newScene(0, ''), JSON.parse(u.data)))
    d.scene.cur = d.scene.sel = u.cur
    d.scene.title = sceneTitle(d, u.cur)
  }
}
/** CLEAR MIX DATA (OM p.321): the mix as from the factory. */
export function clearMix(d: Draft<Pm7State>): void {
  loadMix(d, '')
  d.scene.set = sceneSet()
}
/** [DEC] / [INC]: the scene before or after among those stored and 0.00. */
export function selectScene(d: Draft<Pm7State>, n: number): void {
  const all = [0, ...d.scenes.map((x) => x.num)]
  const at = n > 0 ? all.find((x) => x > d.scene.sel) : [...all].reverse().find((x) => x < d.scene.sel)
  if (at !== undefined) d.scene.sel = at
}
/** [PREVIEW]: the panel can recall and edit while the mix kept in `live` goes on sounding (OM p.338). */
export function togglePreview(d: Draft<Pm7State>): void {
  if (d.scene.live) {
    loadMix(d, d.scene.live)
    d.scene.live = ''
  } else d.scene.live = packMix(d)
}

const liveMix = (s: Pm7State) => { const { bays: _bays, ...mix } = unpackMix(s.scene.live); return mix }
let heard: { data: string; overlay: Pm7State['overlay']; mix: Partial<Pm7State> } | undefined
/** The console as it sounds: in PREVIEW the mix kept in `live` (with the OVERLAY), else the panel's. */
export function sounding(s: Pm7State): Pm7State {
  if (!s.scene.live) return s
  if (heard?.data !== s.scene.live || heard.overlay !== s.overlay) {
    const mix = produce({ ...s, ...liveMix(s) }, (d) => { if (d.overlay.on) applyOffsets(d, 1) })
    heard = { data: s.scene.live, overlay: s.overlay, mix: { ...Object.fromEntries(MIX.map((k) => [k, mix[k]])), override: {} } }
  }
  return { ...s, ...heard.mix }
}

// ---- the SCENE LIST (OM p.316-323, p.330-332)

export const SORTS: Record<string, (x: Scene) => string | number> = { no: (x: Scene) => x.num, title: (x: Scene) => x.title, comment: (x: Scene) => x.comment, time: (x: Scene) => x.time }
/** The scenes in the order of the list. */
export function scenesShown(s: Pm7State | Draft<Pm7State>): Scene[] {
  const { sort: by, down } = s.ui.sc
  const key = SORTS[by] ?? SORTS.no
  const list = [...s.scenes].sort((a, b) => { const [x, y] = [key(a), key(b)]; return typeof x === 'string' ? x.localeCompare(String(y), 'en', { numeric: true }) : x - Number(y) })
  return down ? list.reverse() : list
}
/** The scenes MULTI SELECT holds: from the one it began at to the one on the knob. */
export function chosenScenes(s: Pm7State | Draft<Pm7State>): number[] {
  const list = scenesShown(s).map((x) => x.num)
  const [a, b] = [list.indexOf(s.ui.sc.from), list.indexOf(s.scene.sel)]
  if (!s.ui.sc.multi || a < 0 || b < 0) return b < 0 ? [] : [s.scene.sel]
  return list.slice(Math.min(a, b), Math.max(a, b) + 1)
}
const remember = (d: Draft<Pm7State>, num: number) => { const x = findScene(d, num); d.scene.back = `${num}|${x ? JSON.stringify(x) : ''}` }

export function deleteScenes(d: Draft<Pm7State>, nums: number[]): void {
  const gone = nums.filter((n) => findScene(d, n)?.protect === false)
  if (!gone.length) return
  // several at once cannot be undone (OM p.322)
  if (nums.length === 1) remember(d, gone[0])
  else d.scene.back = ''
  d.scenes = d.scenes.filter((x) => !gone.includes(x.num))
}
export function duplicateScene(d: Draft<Pm7State>, num: number, to: number, title: string, comment: string): boolean {
  const x = findScene(d, num)
  if (!x || !canStore(d, to)) return false
  remember(d, to)
  const copy: Scene = { ...structuredClone(plain(x)), num: to, title: title.slice(0, TITLE_MAX), comment: comment.slice(0, COMMENT_MAX), protect: false, time: Date.now() }
  d.scenes = [...d.scenes.filter((o) => o.num !== to), copy]
  sort(d)
  return true
}
/** The title button of a scene: its number, title and comment (OM p.323). */
export function renameScene(d: Draft<Pm7State>, num: number, to: number, title: string, comment: string): boolean {
  const x = findScene(d, num)
  if (!x || x.protect || (to !== num && !canStore(d, to))) return false
  if (to !== num) d.scenes = d.scenes.filter((o) => o.num !== to)
  Object.assign(findScene(d, num)!, { num: to, title: title.slice(0, TITLE_MAX), comment: comment.slice(0, COMMENT_MAX) })
  sort(d)
  if (d.scene.cur === num) { d.scene.cur = to; d.scene.title = title; d.scene.set.comment = comment }
  if (d.scene.sel === num) d.scene.sel = to
  return true
}
/** UNDO of a delete or a duplicate over another scene. */
export function listUndo(d: Draft<Pm7State>): void {
  const at = d.scene.back.indexOf('|')
  if (at < 0) return
  const [num, was] = [Number(d.scene.back.slice(0, at)), d.scene.back.slice(at + 1)]
  d.scenes = d.scenes.filter((x) => x.num !== num)
  if (was) d.scenes.push(repairPart(newScene(num, ''), JSON.parse(was)))
  sort(d)
  d.scene.back = ''
}
/** GLOBAL PASTE: the chosen parameters of the mix into stored scenes; gives back those it could not write. */
export function globalPaste(d: Draft<Pm7State>, nums: number[], offsets = false): number[] {
  const mix = unpackMix(packMix(d, offsets))
  const s = plain(d) as Pm7State
  const f = s.ui.sc.paste
  return nums.filter((num) => {
    const x = findScene(d, num)
    if (!x || x.protect) return true
    // the scene stays as it is but for what is chosen
    const m = structuredClone(mix)
    const was = unpackMix(x.data)
    keep(m, was, (id, p) => stripOn(s, 'paste', f, id) && paramOn(f, id, p), (i) => otherOn('paste', f, i), (i) => rackOn(s, 'paste', f, i))
    for (const [k] of STRIPS) m[k].forEach((y, i) => { for (const o of OWN) if (o in y) (y as unknown as Record<string, unknown>)[o] = (was[k][i] as unknown as Record<string, unknown>)[o] })
    for (const k of ['muteGroups', 'muteNames', 'muteDimmer'] as const) (m[k] as unknown[]) = was[k]
    x.data = dataOf(m)
    return false
  })
}
