// The racks (OM p.246-297): mounting a plug-in or GEQ on its DSP units, into an INSERT block or between a bus and an input channel;
// its parameters, tempo, links, clipboard. A mounted plug-in is named by the unit it starts at, a GEQ by its half.
//
// Its outputs are input ports of the console: 'PLUG <at + 1> <L|R>' and 'GEQ <half + 1>', patched like any port (patch.inputs).

import { isDraft, type Draft } from 'immer'
import { noteTarget, NOTE_VALUES, syncValue, turnParam as turnSpec, formatParam } from '@audiovibe/cl5/model/effect'
import { formatPremium } from '@audiovibe/cl5/model/premium'
import { effectOf, H3000_PROGRAMS, PLUGINS, plugDefaults, plugParams, plugType, PREMIUM_OF, type ParamSpec, type ParamValue, type PlugParam } from './plugins'
import {
  createAuto, createAutoCh, createGeq, createPeq, createPlug, FLEX_BANDS, geqSize, GEQ_HALVES, GEQ_TYPES, PLUG_UNITS, RACK_COLS, RACK_LETTERS, repairGeq, repairPlug,
  type Automix, type GeqType, type GeqUnit, type PlugUnit, type RackState,
} from './rackState'
import type { Pm7State } from './state'
import { kindOf, numOf } from './strips'

type S = Pm7State | Draft<Pm7State>
type D = Draft<Pm7State>
type R = RackState | Draft<RackState>

export const BLOCKS = 4
export const INSERTS = 2
/** 'a1', 'b7' … 'x16'. */
export const unitName = (at: number) => `${RACK_LETTERS[Math.floor(at / RACK_COLS)]}${(at % RACK_COLS) + 1}`
/** 'GEQ1A'. */
export const geqName = (half: number) => `GEQ${(half >> 1) + 1}${'AB'[half & 1]}`
export const sizeOf = (u: PlugUnit | Draft<PlugUnit>) => plugType(u.type)!.size

// ---- where things are

export const mounted = (r: R): [number, PlugUnit][] => Object.entries(r.units).map(([k, u]): [number, PlugUnit] => [Number(k), u as PlugUnit]).sort((a, b) => a[0] - b[0])
export const geqs = (r: R): [number, GeqUnit][] => Object.entries(r.geq).map(([k, u]): [number, GeqUnit] => [Number(k), u as GeqUnit]).sort((a, b) => a[0] - b[0])
const isInsert = (src: string) => src.startsWith('ins ')
/** Those of the PLUG-IN [INSERT] page, or of [SEND]: with a bus, or not patched yet. */
export const rackList = (r: R, insert: boolean) => mounted(r).filter(([, u]) => u.src.some(isInsert) === insert)
/** The unit a place belongs to. */
export const unitAt = (r: R, at: number) => mounted(r).find(([k, u]) => at >= k && at < k + sizeOf(u))
export const usedUnits = (r: R) => mounted(r).reduce((n, [, u]) => n + sizeOf(u), 0)
/** Whether `size` units from `at` are free, those of `but` counting as free. */
export function fits(r: R, at: number, size: number, but = -1): boolean {
  if (at < 0 || at >= PLUG_UNITS || (at % RACK_COLS) + size > RACK_COLS) return false
  return mounted(r).every(([k, u]) => k === but || k + sizeOf(u) <= at || k >= at + size)
}
/** The next place that fits, going from `from` by `step`; -1 none. */
export function nextPlace(r: R, from: number, size: number, step = 1, but = -1): number {
  for (let at = from; at >= 0 && at < PLUG_UNITS; at += step) if (fits(r, at, size, but)) return at
  return -1
}
/** Max mountable size (OM p.261). */
export const maxSize = (r: R) => { for (let n = RACK_COLS; n > 0; n--) if (nextPlace(r, 0, n) >= 0) return n; return 0 }

const autoHalves = (r: R) => r.auto.size
export const usedGeq = (r: R) => autoHalves(r) / 2 + new Set(geqs(r).map(([k]) => k >> 1)).size
export const geqFits = (r: R, half: number, size: number, but = -1) => half >= autoHalves(r) && half % size === 0 && half + size <= GEQ_HALVES && geqs(r).every(([k, u]) => k === but || k + geqSize(u.type) <= half || k >= half + size)
export function nextGeq(r: R, from: number, size: number, step = 1, but = -1): number {
  for (let k = from; k >= 0 && k < GEQ_HALVES; k += step) if (geqFits(r, k, size, but)) return k
  return -1
}
/** The GEQ a half belongs to; the Automixer is not one. */
export const geqAt = (r: R, half: number) => geqs(r).find(([k, u]) => half >= k && half < k + geqSize(u.type))

// ---- the INSERT blocks

/** What sits in a block: a side of a plug-in, a GEQ, a channel of the Automixer or a side of an OUTBOARD. */
export interface Block { kind: 'plug' | 'geq' | 'auto' | 'board'; at: number; side: number }
const src = (n: number, k: number, strip: string) => `ins ${n} ${k} ${strip}`
function scan(r: R): Map<string, Block> {
  const out = new Map<string, Block>()
  for (const [at, u] of mounted(r)) u.src.forEach((x, side) => { if (x) out.set(x, { kind: 'plug', at, side }) })
  for (const [at, u] of geqs(r)) if (u.src) out.set(u.src, { kind: 'geq', at, side: 0 })
  r.auto.ch.forEach((c, at) => { if (c.src) out.set(c.src, { kind: 'auto', at, side: 0 }) })
  for (const [at, b] of Object.entries(r.boards)) b.src.forEach((x, side) => { if (x) out.set(x, { kind: 'board', at: Number(at), side }) })
  return out
}
const known = new WeakMap<object, { geq: object; auto: object; boards: object; map: Map<string, Block> }>()
/** Every source that is taken, and by what. */
export function sources(r: R): Map<string, Block> {
  if (isDraft(r)) return scan(r)
  const hit = known.get(r.units)
  if (hit?.geq === r.geq && hit.auto === r.auto && hit.boards === r.boards) return hit.map
  const map = scan(r)
  known.set(r.units, { geq: r.geq, auto: r.auto, boards: r.boards, map })
  return map
}
export const blockOf = (r: R, n: number, k: number, strip: string) => sources(r).get(src(n, k, strip))

/** The two sides of what a name stands for, as the inserts and the ports know them: STEREO, MONITOR and CUE have an L and an R, a stereo bus its pair. */
export function sidesOf(s: S, id: string): string[] {
  const kind = kindOf(id)
  if (id.endsWith(' c')) return [id]
  if (/^(st|mon|cue|ph)$/.test(kind)) { const base = id.split(' ').slice(0, 2).join(' '); return [`${base} l`, `${base} r`] }
  if (kind === 'ch') return [id]
  const i = numOf(id)
  const pair = (kind === 'mix' ? i : 60 + i) >> 1
  return s.buses.stereo[pair] ? [`${kind} ${(i & ~1) + 1}`, `${kind} ${(i | 1) + 1}`] : [id]
}
/** The block as the strip's own windows see it: on a stereo strip, of its L side. */
export const stripBlock = (s: S, id: string, n: number, k: number) => blockOf(s.rack, n, k, kindOf(id) === 'mix' || kindOf(id) === 'mtx' || kindOf(id) === 'ch' ? id : sidesOf(s, id)[0])
/** Name on a block: the title of what is in it. */
export function blockTitle(r: R, b: Block | undefined): string {
  if (!b) return 'BLANK'
  if (b.kind === 'plug') { const u = r.units[b.at]; return u.title[Math.min(b.side, u.title.length - 1)] }
  return b.kind === 'geq' ? r.geq[b.at].type : b.kind === 'board' ? 'OUTBOARD' : 'Automixer'
}
export const blockBypassed = (r: R, b: Block) => (b.kind === 'plug' ? r.units[b.at].bypass[Math.min(b.side, r.units[b.at].bypass.length - 1)] : b.kind === 'geq' ? !r.geq[b.at].on : false)
export function toggleBlock(d: D, b: Block): void {
  if (b.kind === 'plug') { const u = d.rack.units[b.at]; const i = Math.min(b.side, u.bypass.length - 1); u.bypass[i] = !u.bypass[i] }
  if (b.kind === 'geq') setGeqOn(d, b.at, !d.rack.geq[b.at].on)
}
/** Frees a source, whoever has it. */
export function freeSource(d: D, x: string): void {
  if (!x) return
  for (const [, u] of mounted(d.rack)) u.src.forEach((v, i) => { if (v === x) u.src[i] = '' })
  for (const [, u] of geqs(d.rack)) if (u.src === x) u.src = ''
  for (const c of d.rack.auto.ch) if (c.src === x) c.src = ''
  for (const b of Object.values(d.rack.boards)) b.src.forEach((v, i) => { if (v === x) b.src[i] = '' })
}

// ---- mounting

/**
 * Where a mount goes: 'rack' (a new one of the [SEND] page), 'unit <at>' (in place of the one there), 'ins <n> <k> <strip>' (into a block),
 * 'geq <half>' (GEQ RACK page).
 */
export type Target = string
/** A plug-in on the units from `at`. False when it does not fit. */
export function mountPlug(d: D, at: number, type: string, version: string, to: Target = 'rack'): boolean {
  const t = plugType(type)
  if (!t || t.off) return false
  const old = to.startsWith('unit ') ? Number(to.slice(5)) : -1
  const keep = old >= 0 ? d.rack.units[old] : undefined
  if (!fits(d.rack, at, t.size, old)) return false
  const u = createPlug(type, t.versions ? version || 'STEREO' : '')
  if (keep) { u.src = [...keep.src]; delete d.rack.units[old] }
  d.rack.units[at] = u
  const m = /^ins (\d) (\d) (.+)$/.exec(to)
  if (m) { const x = blockOf(d.rack, Number(m[1]), Number(m[2]), m[3]); clearBlock(d, Number(m[1]), Number(m[2]), m[3]); if (x) dropEmpty(d, x) ; insertUnit(d, at, Number(m[1]), Number(m[2]), m[3]) }
  d.ui.rk.at = at
  d.ui.rk.group = d.ui.rk.side = 0
  return true
}
/** Puts a mounted plug-in into a block: on a stereo strip its two sides, else its L (A). */
export function insertUnit(d: D, at: number, n: number, k: number, strip: string): void {
  const u = d.rack.units[at]
  if (!u) return
  const sides = sidesOf(d, strip)
  sides.forEach((id) => freeSource(d, src(n, k, id)))
  u.src = [src(n, k, sides[0]), sides[1] ? src(n, k, sides[1]) : '']
}
/** What a block held goes when nothing else uses it. */
function dropEmpty(d: D, b: Block): void {
  if (b.kind === 'plug' && d.rack.units[b.at]?.src.every((x) => !x)) delete d.rack.units[b.at]
  if (b.kind === 'geq' && d.rack.geq[b.at]?.src === '') delete d.rack.geq[b.at]
  if (b.kind === 'board' && d.rack.boards[b.at]?.src.every((x) => !x)) delete d.rack.boards[b.at]
}
/** OUTBOARD into a block of an INSERT; it has no DSP and no place in a rack. */
export function mountBoard(d: D, n: number, k: number, strip: string): void {
  clearBlock(d, n, k, strip)
  const sides = sidesOf(d, strip)
  let at = 0
  while (d.rack.boards[at]) at++
  d.rack.boards[at] = { src: [src(n, k, sides[0]), sides[1] ? src(n, k, sides[1]) : ''], in: ['', ''] }
}
export function clearBlock(d: D, n: number, k: number, strip: string): void {
  for (const id of sidesOf(d, strip)) {
    const b = blockOf(d.rack, n, k, id)
    freeSource(d, src(n, k, id))
    if (b) dropEmpty(d, b)
  }
}
export function unmount(d: D, at: number): void {
  delete d.rack.units[at]
  d.ui.rk.cue = d.ui.rk.cue.map((c) => (c.startsWith(`plug ${at} `) ? '' : c))
}
export function mountGeq(d: D, half: number, type: GeqType, to: Target = 'geq'): boolean {
  const old = /^geq \d+$/.test(to) ? Number(to.slice(4)) : -1
  const keep = old >= 0 ? d.rack.geq[old] : undefined
  if (!geqFits(d.rack, half, geqSize(type), old)) return false
  const u = createGeq(type)
  if (keep) { u.src = keep.src; delete d.rack.geq[old] }
  d.rack.geq[half] = u
  const m = /^ins (\d) (\d) (.+)$/.exec(to)
  if (m) {
    const [n, k] = [Number(m[1]), Number(m[2])]
    const sides = sidesOf(d, m[3])
    clearBlock(d, n, k, m[3])
    u.src = src(n, k, sides[0])
    d.rack.geq[half] = u
    // a stereo strip takes a second one beside it, linked
    if (sides[1]) {
      const near = type === '31BandGEQ' ? half + 2 : half ^ 1
      const other = geqFits(d.rack, near, geqSize(type)) ? near : nextGeq(d.rack, 0, geqSize(type))
      if (other >= 0) { d.rack.geq[other] = { ...createGeq(type), src: src(n, k, sides[1]) }; if (geqPair(d.rack, half) === other) d.rack.geq[other].link = d.rack.geq[half].link = true }
    }
  }
  d.ui.rk.gat = half
  return true
}
/** The Automixer goes on GEQ 1 only (OM p.258); it needs its 16 or 32 GEQs free. */
export function mountAuto(d: D, size: Automix['size']): boolean {
  if (geqs(d.rack).some(([k]) => k < size)) return false
  const old = d.rack.auto
  d.rack.auto = { ...createAuto(size), ch: Array.from({ length: size }, (_, i) => old.ch[i] ?? createAutoCh()) }
  return true
}
/** CLEAR UNUSED PATCH/SAFE (OM p.262): channels that play a plug-in that is gone, PARAM SAFE of sides with no patch. */
export function clearUnused(d: D): void {
  for (const list of [d.patch.inputs, d.patch.inputsB]) list.forEach((p, i) => { if (/^(PLUG|GEQ) /.test(p) && !rackPort(d.rack, p)) list[i] = '' })
  for (const [at, u] of mounted(d.rack)) u.src.forEach((x, i) => { if (!x && !outputOf(d, `PLUG ${at + 1} ${'LR'[i]}`)) u.safe[i] = false })
}

// ---- its ports

/** What an input port of the rack is: the unit and its side; null when nothing is there. */
export function rackPort(r: R, port: string): Block | null {
  const p = /^PLUG (\d+) ([LR])$/.exec(port)
  if (p) { const at = Number(p[1]) - 1; return r.units[at] ? { kind: 'plug', at, side: p[2] === 'R' ? 1 : 0 } : null }
  const g = /^GEQ (\d+)$/.exec(port)
  if (!g) return null
  const at = Number(g[1]) - 1
  return at < r.auto.size ? { kind: 'auto', at, side: 0 } : r.geq[at] ? { kind: 'geq', at, side: 0 } : null
}
export const portOf = (b: Block) => (b.kind === 'plug' ? `PLUG ${b.at + 1} ${'LR'[b.side]}` : `GEQ ${b.at + 1}`)
/** The first channel that plays a port: 'CH1A'. */
export function outputOf(s: S, port: string): string {
  const [a, b] = [s.patch.inputs.indexOf(port), s.patch.inputsB.indexOf(port)]
  return a >= 0 ? `CH${a + 1}A` : b >= 0 ? `CH${b + 1}B` : ''
}
const SHORT: Record<string, string> = { ch: 'CH', mix: 'MX ', mtx: 'MT ', st: 'ST ', mon: 'MON ', cue: 'CUE ', ph: 'PH ' }
/** 'MX 1', 'STA L', 'INS1A CH 1': what a side processes, as the rack writes it. */
export function sourceText(x: string): string {
  if (!x) return '----'
  const m = /^i(?:ns|out) (\d) (\d) (.+)$/.exec(x)
  const [kind, a, b = ''] = (m ? m[3] : x).split(' ')
  const name = b ? `${SHORT[kind].trim()}${a.toUpperCase()} ${b.toUpperCase()}` : `${SHORT[kind]}${a}`
  return m ? `${name}\n INS${Number(m[1]) + 1}${'ABCD'[Number(m[2])]}` : name
}
export const sourceOf = (r: R, b: Block): string => (b.kind === 'plug' ? r.units[b.at]?.src[b.side] : b.kind === 'geq' ? r.geq[b.at]?.src : b.kind === 'board' ? r.boards[b.at]?.src[b.side] : r.auto.ch[b.at]?.src) ?? ''
/** The output ports' name for what an OUTBOARD sends. */
export const boardOut = (r: R, b: Block) => sourceOf(r, b).replace(/^ins/, 'iout')
/** Gives a side its input; a source that something else had goes over. An insert is the output, too. */
export function setSource(d: D, b: Block, x: string): void {
  if (isInsert(x)) freeSource(d, x)
  if (b.kind === 'plug') { const u = d.rack.units[b.at]; if (u) u.src[b.side] = x }
  if (b.kind === 'geq' && d.rack.geq[b.at]) d.rack.geq[b.at].src = x
  if (b.kind === 'auto' && d.rack.auto.ch[b.at]) d.rack.auto.ch[b.at].src = x
}
/** A name for `ui.sub` and the cue: 'plug 0 1', 'geq 4 0', 'auto 3 0'. */
export const blockId = (b: Block) => `${b.kind} ${b.at} ${b.side}`
export const blockFrom = (id: string): Block | null => { const m = /^(plug|geq|auto|board) (\d+) ([01])$/.exec(id); return m && { kind: m[1] as Block['kind'], at: Number(m[2]), side: Number(m[3]) } }

// ---- parameters

const own: Record<string, Record<string, string>> = {
  'Analog Delay': { NOTE: 'DELAY' }, Max100: { NOTE: 'SPEED' }, 'Vintage Phaser': { NOTE: 'SPEED' }, 'Dual Phaser': { 'NOTE 1': 'LFO1 RATE', 'NOTE 2': 'LFO2 RATE' },
}
const syncOf = (note: string) => (/^NOTE \d$/.test(note) ? `SYNC ${note.at(-1)}` : 'SYNC')
/** The parameter a NOTE sets. */
export const noteFor = (type: string, version: string, note: string): string | null => own[type]?.[note] ?? (plugType(type)?.dsp === 'fx' ? noteTarget(effectOf(plugType(type)!, plugDefaults(plugType(type)!, version), version), note) : null)
export const hasTempo = (u: PlugUnit | Draft<PlugUnit>) => plugType(u.type)!.tempo || 'SYNC' in u.params[0]
const RANGE_MS: Record<string, [number, number]> = { '1-200': [1, 200], '201-600': [201, 600], '601-1000': [601, 1000] }

/** DELAY = NOTE × 4 × 60 / TEMPO, FREQ = TEMPO / 60 / (NOTE × 4), while SYNC is on. */
export function applyTempo(u: PlugUnit | Draft<PlugUnit>): void {
  const t = plugType(u.type)!
  const specs = new Map(plugParams(t, u.version).map((p) => [p.name, p.spec]))
  for (const p of u.params) for (const note of Object.keys(p)) {
    if (!note.includes('NOTE') || (p[u.type === 'Dual Phaser' ? syncOf(note) : 'SYNC'] ?? 'OFF') !== 'ON') continue
    const target = noteFor(u.type, u.version, note)
    const frac = NOTE_VALUES.find(([n]) => n === p[note])?.[1]
    const spec = target ? specs.get(target) : undefined
    if (!target || frac === undefined || spec?.kind !== 'num') continue
    const v = syncValue(/RATE|SPEED/.test(target) ? 'FREQ' : target, frac, u.bpm)
    p[target] = Math.max(Math.min(spec.from, spec.to), Math.min(Math.max(spec.from, spec.to), v))
    if (u.type === 'Analog Delay') p.RANGE = Number(p.DELAY) <= 200 ? '1-200' : Number(p.DELAY) <= 600 ? '201-600' : '601-1000'
  }
}
/** BPM, or the TEMPO it follows (OM p.297). */
export function setTempo(d: D, tempo: number, bpm: number): void {
  const v = Math.round(Math.min(300, Math.max(20, bpm)))
  d.rack.tempo[tempo] = v
  for (const [, u] of mounted(d.rack)) if (u.tempo === `TEMPO ${tempo + 1}`) { u.bpm = v; applyTempo(u) }
}
export function followTempo(d: D, at: number, tempo: string): void {
  const u = d.rack.units[at]
  if (!u) return
  u.tempo = tempo
  const m = /^TEMPO (\d)$/.exec(tempo)
  if (m) { u.bpm = d.rack.tempo[Number(m[1]) - 1]; applyTempo(u) }
}
/** TAP TEMPO: the mean interval of the last taps; outside 20-300 BPM they count for nothing (OM p.297). */
export function tapTempo(d: D, tempo: number, now = Date.now()): void {
  const last = d.ui.rk.taps.at(-1) ?? 0
  const gap = now - last
  d.ui.rk.taps = gap > 3000 ? [now] : [...d.ui.rk.taps, now].slice(-5)
  const t = d.ui.rk.taps
  const bpm = 60000 / ((t.at(-1)! - t[0]) / (t.length - 1))
  if (bpm >= 20 && bpm <= 300) setTempo(d, tempo, bpm)
}

export const paramOf = (u: PlugUnit | Draft<PlugUnit>, name: string): PlugParam | undefined => plugParams(plugType(u.type)!, u.version).find((p) => p.name === name)
/** Sets a parameter and what goes with it. */
export function setPlug(d: D, at: number, side: number, name: string, v: ParamValue): void {
  const u = d.rack.units[at]
  const p = u?.params[side]
  if (!p) return
  if (name === 'BPM') {
    u.bpm = Math.round(Math.min(300, Math.max(20, Number(v))))
    const m = /^TEMPO (\d)$/.exec(u.tempo)
    if (m) setTempo(d, Number(m[1]) - 1, u.bpm)
    else applyTempo(u)
    return
  }
  if (!paramOf(u, name)) return
  p[name] = v
  if (/NOTE|SYNC/.test(name)) applyTempo(u)
  if (u.type === 'Analog Delay' && (name === 'RANGE' || name === 'DELAY')) { const [lo, hi] = RANGE_MS[String(p.RANGE)]; p.DELAY = Math.min(hi, Math.max(lo, Number(p.DELAY))) }
  if (u.type === 'H3000 Live' && name === 'PROGRAM') ['L SHIFT', 'R SHIFT', 'L DELAY', 'R DELAY', 'L FEEDBACK', 'R FEEDBACK'].forEach((k, i) => { p[k] = H3000_PROGRAMS[String(v)][i] })
  if (u.type === 'Vintage Phaser' && name === 'MODE') p.STAGE = v === '1' ? '10' : '8'
  if (u.type === 'MBC4' && name.startsWith('XOVER')) {
    // the crossovers keep their order
    const [a, b, c] = ['XOVER LOW', 'XOVER MID', 'XOVER HIGH'].map((k) => Number(p[k]))
    if (name === 'XOVER LOW') p[name] = Math.min(a, b)
    if (name === 'XOVER MID') p[name] = Math.min(c, Math.max(a, b))
    if (name === 'XOVER HIGH') p[name] = Math.max(b, c)
  }
}
const BPM: ParamSpec = { kind: 'num', from: 20, to: 300, decimals: 0, unit: '', log: false, pre: [], post: [] }
export const specOf = (u: PlugUnit | Draft<PlugUnit>, name: string): ParamSpec | undefined => (name === 'BPM' ? BPM : paramOf(u, name.replace(/^LINK (?!$)/, 'LOW '))?.spec)
export const plugValue = (u: PlugUnit | Draft<PlugUnit>, side: number, name: string): ParamValue => (name === 'BPM' ? u.bpm : u.params[Math.min(side, u.params.length - 1)][name.replace(/^LINK (?!$)/, 'LOW ')])
/** Stages of the VINTAGE PHASER that its MODE offers. */
const VINTAGE = ['6', '8', '12', '16']
export function turnPlug(d: D, at: number, side: number, name: string, n: number, fine: boolean): void {
  const u = d.rack.units[at]
  const spec = u && specOf(u, name)
  if (!spec || !u.params[side]) return
  if (u.type === 'Vintage Phaser' && name === 'STAGE') { if (u.params[side].MODE === '2') setPlug(d, at, side, name, VINTAGE[Math.min(3, Math.max(0, VINTAGE.indexOf(String(u.params[side].STAGE)) + n))]); return }
  if (/^LINK ./.test(name)) {
    // a LINK dial of the MBC4 takes the four bands along, until one of them is at its end (OM p.294)
    const next = ['LOW', 'LOW MID', 'HIGH MID', 'HIGH'].map((b) => { const k = name.replace('LINK', b); const v = plugValue(u, side, k); return [k, v, turnSpec(specOf(u, k)!, v, n, fine)] as const })
    if (next.every(([, v, to]) => v !== to)) for (const [k, , to] of next) setPlug(d, at, side, k, to)
    return
  }
  setPlug(d, at, side, name, turnSpec(spec, plugValue(u, side, name), n, fine))
}
/** A button: the next value of a list, or `to`. */
export function pressPlug(d: D, at: number, side: number, name: string, to = ''): void {
  const u = d.rack.units[at]
  const spec = u && specOf(u, name)
  if (spec?.kind !== 'list' || !u.params[side]) return
  if (u.type === 'Vintage Phaser' && name === 'STAGE' && u.params[side].MODE === '1' && to !== '10') return
  setPlug(d, at, side, name, spec.values.includes(to) ? to : spec.values[(spec.values.indexOf(String(u.params[side][name])) + 1) % spec.values.length])
}
/** The value as its window writes it. */
export function plugText(u: PlugUnit | Draft<PlugUnit>, side: number, name: string): string {
  const v = plugValue(u, side, name)
  const spec = specOf(u, name)
  if (v === undefined || !spec) return ''
  const premium = PREMIUM_OF[u.type]
  if (premium) return formatPremium(premium as 'U76', u.params[Math.min(side, u.params.length - 1)] as Record<string, ParamValue>, name)
  if (typeof v === 'string') return v === 'THRU' ? 'Thru' : v
  if (spec.kind === 'num' && spec.unit === ':1') return `${v.toFixed(1)}:1`
  if (spec.kind === 'num' && spec.unit === 'c') return `${v > 0 ? '+' : ''}${v}c`
  return formatParam(spec, v)
}
/** Where the value stands, 0…1. */
export function plugPos(u: PlugUnit | Draft<PlugUnit>, side: number, name: string): number {
  const spec = specOf(u, name)
  const v = plugValue(u, side, name)
  if (!spec) return 0
  if (spec.kind === 'list') return spec.values.length < 2 ? 0 : spec.values.indexOf(String(v)) / (spec.values.length - 1)
  if (typeof v === 'string') return spec.pre.includes(v) ? 0 : 1
  return spec.log ? Math.log(v / spec.from) / Math.log(spec.to / spec.from) : (v - spec.from) / (spec.to - spec.from)
}

// ---- DEFAULT, COPY, PASTE, COMPARE

const parse = (t: string): unknown => { try { return JSON.parse(t) } catch { return null } }
const plain = <T,>(v: T): T => JSON.parse(JSON.stringify(v)) as T
export function defaultPlug(d: D, at: number, side: number): void { const u = d.rack.units[at]; if (u) { u.params[side] = plugDefaults(plugType(u.type)!, u.version); applyTempo(u) } }
export function copyPlug(d: D, at: number, side: number): void { const u = d.rack.units[at]; if (u) d.ui.rk.clip = JSON.stringify({ type: u.type, version: u.version, params: u.params[side], title: u.title[side], unit: u }) }
export const plugClip = (s: S) => parse(s.ui.rk.clip) as { type: string; version: string; params: Record<string, ParamValue>; title: string; unit: PlugUnit } | null
/** Settings go to a plug-in of the same type only. `swap`: COMPARE. */
export function pastePlug(d: D, at: number, side: number, swap = false): boolean {
  const c = plugClip(d)
  const u = d.rack.units[at]
  if (!c || !u || c.type !== u.type) return false
  const fixed = repairPlug({ ...plain(u), params: u.params.map((p, i) => (i === side ? { ...plain(p), ...c.params } : p)) })!
  if (swap) copyPlug(d, at, side)
  u.params = fixed.params
  return true
}
/** The PLUG-IN ALLOCATION page's PASTE: the copied unit mounted at the chosen place, unpatched. */
export function pasteUnit(d: D, at: number): boolean {
  const u = repairPlug(plugClip(d)?.unit)
  if (!u || !fits(d.rack, at, sizeOf(u))) return false
  d.rack.units[at] = { ...u, src: ['', ''], safe: [false, false] }
  return true
}

// ---- GEQ and PEQ

/** The other of a pair: A and B of a GEQ, or of 31BandGEQs the odd and the even one. −1 when it is of another type. */
export function geqPair(r: R, half: number): number {
  const u = r.geq[half]
  if (!u) return -1
  const other = u.type === '31BandGEQ' ? half ^ 2 : half ^ 1
  return r.geq[other]?.type === u.type ? other : -1
}
/** The GEQ and, while linked, the other of its pair. */
const linked = (d: D, half: number) => { const u = d.rack.geq[half]; const o = geqPair(d.rack, half); return u ? [u, ...(u.link && o >= 0 ? [d.rack.geq[o]] : [])] : [] }
export function setGeqOn(d: D, half: number, on: boolean): void { for (const u of linked(d, half)) u.on = on }
export const usedBands = (u: GeqUnit | Draft<GeqUnit>) => u.gain.filter((g) => g !== 0).length
export function setBand(d: D, half: number, band: number, db: number): void {
  for (const u of linked(d, half)) {
    if (!(band in u.gain) || (u.type === 'Flex15GEQ' && u.gain[band] === 0 && usedBands(u) >= FLEX_BANDS)) continue
    const v = Math.min(u.limit < 0 ? 0 : u.limit, Math.max(u.limit < 0 ? u.limit : -u.limit, Math.round(db * 2) / 2))
    u.gain[band] = v === 0 ? 0 : v
  }
}
export function setLimit(d: D, half: number, limit: number): void {
  for (const u of linked(d, half)) { u.limit = limit; u.gain = u.gain.map((g) => Math.min(limit < 0 ? 0 : limit, Math.max(limit < 0 ? limit : -limit, g))) }
}
export function flatGeq(d: D, half: number): void {
  for (const u of linked(d, half)) { u.gain.fill(0); u.peq?.bands.forEach((b) => { b.gain = 0 }); u.peq?.notch.forEach((n) => { n.on = false }) }
}
/** Changes the PEQ, and the other of its pair while they are linked. */
export function editPeq(d: D, half: number, fn: (p: NonNullable<GeqUnit['peq']>) => void): void { for (const u of linked(d, half)) if (u.peq) fn(u.peq) }
const shape = (u: GeqUnit | Draft<GeqUnit>) => ({ gain: [...u.gain], limit: u.limit, on: u.on, peq: u.peq && plain(u.peq) })
/** GEQ LINK: the settings of one side go to the other, and they stay together. '' takes the link off. */
export function linkGeq(d: D, half: number, from: 'A' | 'B' | ''): void {
  const o = geqPair(d.rack, half)
  if (o < 0) return
  const [a, b] = [d.rack.geq[Math.min(half, o)], d.rack.geq[Math.max(half, o)]]
  if (from) Object.assign(from === 'A' ? b : a, shape(from === 'A' ? a : b))
  a.link = b.link = from !== ''
}
export function defaultGeq(d: D, half: number): void { for (const u of linked(d, half)) Object.assign(u, shape(createGeq(u.type))) }
export const copyGeq = (d: D, half: number) => { const u = d.rack.geq[half]; if (u) d.ui.rk.geqClip = JSON.stringify({ ...plain(u) }) }
/** A GEQ's settings go to a GEQ, a PEQ's to a PEQ. */
export function pasteGeq(d: D, half: number, swap = false, raw = d.ui.rk.geqClip): boolean {
  const from = repairGeq(parse(raw))
  const u = d.rack.geq[half]
  if (!from || !u || !!from.peq !== !!u.peq) return false
  const now = JSON.stringify(plain(u))
  for (const x of linked(d, half)) {
    Object.assign(x, shape(from))
    if (x.type === 'Flex15GEQ') { let n = 0; x.gain = x.gain.map((g) => (g !== 0 && ++n > FLEX_BANDS ? 0 : g)) }
  }
  if (swap) d.ui.rk.geqClip = now
  return true
}
export { createPeq, GEQ_TYPES }
/** Every type that can be mounted, by its versions. */
export const pluginNames = (): [string, string][] => PLUGINS.filter((p) => !p.off).flatMap((p): [string, string][] => (p.versions ? [[p.name, 'STEREO'], [p.name, 'DUAL']] : [[p.name, '']]))
/** The strip a source belongs to: 'ins 0 2 st a l' → 'st a l'. */
export const stripOfSource = (x: string) => x.replace(/^ins \d \d /, '')
/** Whether a key or a band of a plug-in is on CUE (SIDECHAIN CUE, KEY IN CUE, CUE of the MBC4): it takes CUE A. */
export const rackKeyCue = (r: RackState) => Object.values(r.units).some((u) => u.src.some(Boolean) && u.params.some((p) => CUES_OF.some((k) => p[k] === 'ON')))
const CUES_OF = ['LOW', 'LOW MID', 'HIGH MID', 'HIGH'].map((b) => `${b} CUE`).concat([...'ABCD'].map((b) => `${b} KEY IN CUE`), ['1 SC CUE', '2 SC CUE'])
