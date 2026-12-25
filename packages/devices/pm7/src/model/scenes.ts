// SCENE MEMORY (OM p.312-317, PREVIEW p.338). A scene keeps the mix as its differences from the factory mix, so a
// thousand of them fit in a project. Numbers are hundredths: 110 is scene 1.10, a sub scene of 1.00.

import { current, isDraft, produce, type Draft } from 'immer'
import { applyOffsets } from './overlay'
import { createPm7State, repairPart, SCENES_MAX, type Pm7State, type Scene } from './state'

const MIX = ['channels', 'mixes', 'matrices', 'stereos', 'dcas', 'muteGroups', 'muteNames', 'muteDimmer', 'buses', 'patch'] as const
type Mix = Pick<Pm7State, (typeof MIX)[number]>
const STRIPS = ['channels', 'mixes', 'matrices', 'stereos', 'dcas'] as const

const mixOf = (s: Pm7State): Mix => Object.fromEntries(MIX.map((k) => [k, s[k]])) as Mix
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

/** The mix as scene data; OVERLAY offsets are left out (OM p.314). */
export function packMix(d: Draft<Pm7State>): string {
  if (d.overlay.on) applyOffsets(d, -1)
  const out = JSON.stringify(diff(factory(), mixOf(isDraft(d) ? current(d) as Pm7State : (d as Pm7State))) ?? {})
  if (d.overlay.on) applyOffsets(d, 1)
  return out
}
/** The mix in scene data. */
export function unpackMix(data: string): Mix {
  let raw: unknown
  try { raw = JSON.parse(data || '{}') } catch { raw = {} }
  return repairPart(factory(), patch(factory(), raw))
}
/** Puts a mix on the console. `safe`: channels on RCL SAFE or ISOLATE keep theirs; the safes themselves are not in scenes. */
function loadMix(d: Draft<Pm7State>, data: string, safe: boolean): void {
  const m = unpackMix(data)
  for (const k of STRIPS) {
    m[k].forEach((x, i) => {
      const now = d[k][i]
      if (safe && (now.recallSafe || now.isolate)) (m[k] as unknown[])[i] = isDraft(now) ? current(now) : now
      else if (safe) Object.assign(x, { recallSafe: now.recallSafe, isolate: now.isolate }, 'muteSafe' in now ? { muteSafe: now.muteSafe } : {})
    })
  }
  Object.assign(d, m)
  d.override = {}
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

/** Stores the mix under a number; false when that scene is protected, the memory is full or the number is 0.00. */
export function storeScene(d: Draft<Pm7State>, num: number, title: string): boolean {
  const old = findScene(d, num)
  if (num <= 0 || old?.protect || (!old && d.scenes.length >= SCENES_MAX)) return false
  // a new scene cannot be undone, an overwritten one can (OM p.312)
  d.scene.undo = old ? { kind: 'store', num, cur: d.scene.cur, title: old.title, data: old.data } : { kind: '', num: 0, cur: 0, title: '', data: '' }
  const next: Scene = { num, title: title.slice(0, 16), comment: old?.comment ?? '', protect: false, data: packMix(d) }
  if (old) Object.assign(old, next)
  else {
    d.scenes.push(next)
    d.scenes.sort((a, b) => a.num - b.num)
  }
  d.scene.cur = d.scene.sel = num
  d.scene.title = next.title
  return true
}
/** [UPDATE]: the current scene takes the mix. */
export const updateScene = (d: Draft<Pm7State>) => storeScene(d, d.scene.cur, sceneTitle(d, d.scene.cur))

export function recallScene(d: Draft<Pm7State>, num: number): boolean {
  const x = findScene(d, num)
  if (!x && num !== 0) return false
  d.scene.undo = { kind: 'recall', num, cur: d.scene.cur, title: d.scene.title, data: packMix(d) }
  loadMix(d, x?.data ?? '', true)
  d.scene.cur = d.scene.sel = num
  d.scene.title = sceneTitle(d, num)
  return true
}
/** [UNDO], and again to redo (OM p.312). */
export function undoScene(d: Draft<Pm7State>): void {
  const u = { ...d.scene.undo }
  if (u.kind === 'recall') {
    d.scene.undo = { ...u, cur: d.scene.cur, title: d.scene.title, data: packMix(d) }
    loadMix(d, u.data, true)
    d.scene.cur = d.scene.sel = u.cur
    d.scene.title = u.title
  } else if (u.kind === 'store') {
    const x = findScene(d, u.num)
    if (!x) return
    d.scene.undo = { ...u, cur: d.scene.cur, title: x.title, data: x.data }
    Object.assign(x, { title: u.title, data: u.data })
    d.scene.cur = d.scene.sel = u.cur
    d.scene.title = sceneTitle(d, u.cur)
  }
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
    loadMix(d, d.scene.live, false)
    d.scene.live = ''
  } else d.scene.live = packMix(d)
}

let heard: { data: string; overlay: Pm7State['overlay']; mix: Partial<Pm7State> } | undefined
/** The console as it sounds: in PREVIEW the mix kept in `live` (with the OVERLAY), else the panel's. */
export function sounding(s: Pm7State): Pm7State {
  if (!s.scene.live) return s
  if (heard?.data !== s.scene.live || heard.overlay !== s.overlay) {
    const mix = produce({ ...s, ...unpackMix(s.scene.live) }, (d) => { if (d.overlay.on) applyOffsets(d, 1) })
    heard = { data: s.scene.live, overlay: s.overlay, mix: { ...Object.fromEntries(MIX.map((k) => [k, mix[k]])), override: {} } }
  }
  return { ...s, ...heard.mix }
}
