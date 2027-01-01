// What a scene recall touches: Focus of a scene (OM p.324), Recall Safe (p.333) and the choice of Global Paste (p.330), which share
// one grid of strips and parameters. A filter is four rows of switches as text, so that a scene stays small: '' = as it starts.

import type { Draft } from 'immer'
import { DCAS, MATRICES, MIXES, type Channel, type Filters, type Pm7State, type Strip } from './state'
import { isChannel, kindOf, numOf, SELECTABLE } from './strips'

type S = Pm7State | Draft<Pm7State>
export type FilterKind = 'focus' | 'safe' | 'paste'

const range = (n: number) => Array.from({ length: n }, (_, i) => i)
/** Rows of the grid by category. */
export const FILTER_ROWS: [string, string, string[]][] = [
  ['ch', 'INPUT CHANNEL', SELECTABLE.filter((id) => kindOf(id) === 'ch')], ['mix', 'MIX', SELECTABLE.filter((id) => kindOf(id) === 'mix')], ['mtx', 'MATRIX', SELECTABLE.filter((id) => kindOf(id) === 'mtx')],
  ['st', 'STEREO', ['st a', 'st b']], ['dca', 'DCA', range(DCAS).map((i) => `dca ${i + 1}`)],
]
export const FILTER_STRIPS = FILTER_ROWS.flatMap(([, , ids]) => ids)
const place = new Map(FILTER_STRIPS.map((id, i) => [id, i]))

const sendsTo = (kind: string, label: string, n: number): [string, string[], string[]][] => range(n / 12).map((g) => {
  const list = range(12).map((i) => g * 12 + i + 1)
  return [`${kind}${g}`, [`TO ${label}`, `${list[0]}-${list[11]}`], list.map((i) => `${kind} ${i}`)]
})
/** Columns: key, name, and the parameters behind it; more than one open with [+]. TODO(verify) those after TO MATRIX: under OTHER in the picture. */
export const FILTER_COLUMNS: [string, string[], string[]][] = [
  ['patch', ['PATCH'], ['patch']], ['name', ['NAME'], ['name']], ['ha', ['HA/SILK'], ['ha', 'silk']], ['dg', ['D.GAIN', 'PHASE'], ['dgain', 'phase']], ['filter', ['HPF/LPF'], ['filter']], ['eq', ['EQ'], ['eq']],
  ['dyn1', ['DYN 1'], ['dyn1']], ['dyn2', ['DYN 2'], ['dyn2']], ['delay', ['DELAY'], ['delay']], ['dout', ['D.OUT'], ['dout']], ['ins1', ['INS 1'], ['ins1']], ['ins2', ['INS 2'], ['ins2']], ['dca', ['DCA', 'ASSIGN'], ['dca']], ['mute', ['MUTE', 'ASSIGN'], ['mute']],
  ...sendsTo('mix', 'MIX', MIXES), ...sendsTo('mtx', 'MTRX', MATRICES), ['st', ['TO', 'STEREO'], ['st']], ['fader', ['FADER'], ['fader']], ['on', ['CH ON'], ['on']],
]
export const FILTER_PARAMS = FILTER_COLUMNS.flatMap(([, , list]) => list)
const column = new Map(FILTER_PARAMS.map((p, i) => [p, i]))
/** What the label of a single one says. */
export const paramLabel = (p: string): string[] => ({ ha: ['HA'], silk: ['SILK'], dgain: ['D.GAIN'], phase: ['PHASE'] })[p] ?? (/^m(ix|tx) /.test(p) ? ['TO', p.replace('mix', 'MIX').replace('mtx', 'MTRX')] : [p])

const INPUT_ONLY = new Set(['ha', 'silk', 'dgain', 'phase', 'dyn2', 'dout'])
export function hasParam(id: string, p: string): boolean {
  const kind = kindOf(id)
  if (kind === 'dca') return p === 'name' || p === 'fader' || p === 'on'
  if (kind === 'ch') return true
  if (INPUT_ONLY.has(p) || p.startsWith('mix ')) return false
  if (p.startsWith('mtx ')) return kind !== 'mtx'
  return p !== 'st' || kind === 'mix'
}

// ---- the switches

/** Rows of BUS / OTHERS: MIX pairs, SURROUND SETUP, CH LINK, the bays of CS1 and CS2. */
export const OTHER_COUNT = MIXES / 2 + 8
export const OTHER = { surround: MIXES / 2, link: MIXES / 2 + 1, bay: MIXES / 2 + 2 }
/** Racks a-x with 16 half spaces of A and B, 48 GEQs, then PLUG-IN / GEQ ALLOCATION. */
export const RACK_ROWS = 24
export const GEQ_COUNT = 48
export const RACK_COUNT = RACK_ROWS * 32 + GEQ_COUNT + 1
export const emptyFilter = (): Filters => ({ on: '', rows: '', bus: '', racks: '' })
const bit = (row: string, i: number, start: boolean) => (row === '' ? start : row[i] === '1')
function setBits(row: string, n: number, start: boolean, at: number[], v: boolean): string {
  const list = range(n).map((i) => bit(row, i, start))
  for (const i of at) list[i] = v
  return list.every((x) => x === start) ? '' : list.map((x) => (x ? '1' : '0')).join('')
}
/** Whether what is not named is chosen: all for Focus, nothing for the others. */
const starts = (kind: FilterKind) => kind === 'focus'

export function filterOf(s: S, kind: FilterKind): Filters {
  return kind === 'safe' ? s.safe : kind === 'paste' ? s.ui.sc.paste : s.ui.sc.at < 0 ? s.scene.set.focus : s.scenes.find((x) => x.num === s.ui.sc.at)?.focus ?? s.scene.set.focus
}
/** The switch of a strip. For Recall Safe it is the strip's own RCL SAFE. */
export function stripOn(s: S, kind: FilterKind, f: Filters, id: string): boolean {
  return kind === 'safe' ? safeStrip(s, id)?.recallSafe === true : bit(f.on, place.get(id)!, starts(kind))
}
const safeStrip = (s: S, id: string) => (kindOf(id) === 'dca' ? s.dcas[numOf(id)] : kindOf(id) === 'st' ? s.stereos[id === 'st b' ? 1 : 0] : { ch: s.channels, mix: s.mixes, mtx: s.matrices }[kindOf(id) as 'ch']?.[numOf(id)])
export function setStrips(d: Draft<Pm7State>, kind: FilterKind, ids: string[], v: boolean): void {
  if (kind === 'safe') { for (const id of ids) { const x = safeStrip(d, id); if (x) x.recallSafe = v } return }
  const f = filterOf(d, kind)
  f.on = setBits(f.on, FILTER_STRIPS.length, starts(kind), ids.map((id) => place.get(id)!), v)
}

// parameters: per strip the ones that are off, four to a digit, strips parted by commas; '' all on
const DIGITS = Math.ceil(FILTER_PARAMS.length / 4)
let last = { rows: '', list: [] as string[] }
const rowOf = (f: Filters, i: number) => { if (f.rows !== last.rows) last = { rows: f.rows, list: f.rows.split(',') }; return f.rows ? last.list[i] ?? '' : '' }
const offIn = (row: string, c: number) => row !== '' && (parseInt(row[c >> 2], 16) & (1 << (c & 3))) !== 0
export const paramOn = (f: Filters, id: string, p: string) => !offIn(rowOf(f, place.get(id)!), column.get(p)!)
/** How much of a strip RECALL SAFE keeps (OM p.99). */
export function recallText(s: S, id: string): 'ALL' | 'PARTIAL' | 'OFF' {
  const list = FILTER_PARAMS.filter((p) => hasParam(id, p))
  const on = list.filter((p) => paramOn(s.safe, id, p)).length
  return on === list.length ? 'ALL' : on ? 'PARTIAL' : 'OFF'
}
export function setParams(f: Draft<Filters>, ids: string[], params: string[], v: boolean): void {
  const rows = range(FILTER_STRIPS.length).map((i) => rowOf(f, i))
  for (const id of ids) {
    const i = place.get(id)!
    const digits = [...(rows[i] || '0'.repeat(DIGITS))].map((c) => parseInt(c, 16) || 0)
    for (const p of params) if (hasParam(id, p)) { const c = column.get(p)!; if (v) digits[c >> 2] &= ~(1 << (c & 3)); else digits[c >> 2] |= 1 << (c & 3) }
    rows[i] = digits.some(Boolean) ? digits.map((n) => n.toString(16)).join('') : ''
  }
  f.rows = rows.some(Boolean) ? rows.join(',') : ''
}
export const otherOn = (kind: FilterKind, f: Filters, i: number) => bit(f.bus, i, starts(kind))
export const setOther = (kind: FilterKind, f: Draft<Filters>, i: number, v: boolean) => { f.bus = setBits(f.bus, OTHER_COUNT, starts(kind), [i], v) }
/** The switch of PLUG-IN / GEQ ALLOCATION; before it the sides of the plug-ins, then the GEQs. */
export const RACK_ALL = RACK_COUNT - 1
/** What stands behind a switch on the racks: the PARAM SAFE of a side of a plug-in, of the halves of a GEQ or of channels of the Automixer. */
function safesAt(s: S, i: number): { get: boolean; set: (v: boolean) => void }[] {
  const g = i - RACK_ROWS * 32
  if (g < 0) { const u = s.rack.units[i >> 1]; return u ? [{ get: u.safe[i & 1], set: (v) => { u.safe[i & 1] = v; if (u.params.length === 1) u.safe[1 - (i & 1)] = v } }] : [] }
  return [2 * g, 2 * g + 1].flatMap((h) => { const u = s.rack.geq[h] ?? s.rack.auto.ch[h]; return u ? [{ get: u.safe, set: (v: boolean) => { u.safe = v } }] : [] })
}
/** For Recall Safe the switches are those of the racks: PARAM SAFE and SAFE PLUG-IN/GEQ ALLOCATION. */
export function rackOn(s: S, kind: FilterKind, f: Filters, i: number): boolean {
  if (kind !== 'safe') return bit(f.racks, i, starts(kind))
  return i === RACK_ALL ? s.rack.safeAlloc : safesAt(s, i).some((x) => x.get)
}
export function setRack(d: Draft<Pm7State>, kind: FilterKind, i: number, v: boolean): void {
  if (kind !== 'safe') { const f = filterOf(d, kind); f.racks = setBits(f.racks, RACK_COUNT, starts(kind), [i], v); return }
  if (i === RACK_ALL) d.rack.safeAlloc = v
  else for (const x of safesAt(d, i)) x.set(v)
}

/** The boxes of the FOCUS tab: 2 everything, 1 some, 0 nothing. */
export function focusMarks(f: Filters): [string, number][] {
  const count = (ids: string[], params: string[]) => {
    if (f.on === '' && f.rows === '') return 2
    let [some, all] = [false, true]
    for (const id of ids) for (const p of params) if (hasParam(id, p)) { if (bit(f.on, place.get(id)!, true) && paramOn(f, id, p)) some = true; else all = false }
    return all ? 2 : some ? 1 : 0
  }
  const row = (v: string) => (v === '' ? 2 : v.includes('1') ? 1 : 0)
  const [ins, mix, mtx, st, dca] = FILTER_ROWS.map(([, , ids]) => ids)
  const outs = [...mix, ...mtx, ...st]
  return [['RACK', row(f.racks)], ['HA', count(ins, ['ha', 'silk'])], ['IN PATCH', count(ins, ['patch'])], ['OUT PATCH', count(outs, ['patch'])],
    ['IN', count(ins, FILTER_PARAMS.filter((p) => !['ha', 'silk', 'patch'].includes(p)))], ['OUT', count(outs, FILTER_PARAMS.filter((p) => p !== 'patch'))], ['DCA', count(dca, ['name', 'fader', 'on'])], ['OTHERS', row(f.bus)]]
}

// ---- carrying it out

type Any = Record<string, unknown>
const FIELDS: Record<string, string[]> = {
  name: ['name', 'color', 'icon'], ha: ['gain', 'phantom', 'gc', 'gcGain'], silk: ['silk'], dgain: ['dgain'], phase: ['invert'], filter: ['hpf', 'lpf'], eq: ['eq'], delay: ['delay'], dout: ['direct'],
  dca: ['dca'], mute: ['muteGroups'], st: ['toStereo', 'lcr', 'stPoint', 'pan'], fader: ['fader'], on: ['on'],
}
/** Copies one parameter of a strip (or DCA) onto another of its kind. */
export function copyParam(to: Any, from: Any, p: string): void {
  if (FIELDS[p]) { for (const k of FIELDS[p]) if (k in from) to[k] = structuredClone(from[k]); return }
  const [a, b] = [to as unknown as Strip, from as unknown as Strip]
  const n = Number(p.at(-1)) - 1
  if (p.startsWith('dyn')) { if (b.dyn[n]) a.dyn[n] = structuredClone(b.dyn[n]); return }
  if (p.startsWith('ins')) { a.insert[n] = b.insert[n]; a.insertPoint[n] = b.insertPoint[n]; return }
  const m = /^m(ix|tx) (\d+)$/.exec(p)
  const [x, y] = [(to as Partial<Channel>).sends, (from as Partial<Channel>).sends]
  if (!m || !x || !y) return
  const i = Number(m[2]) - 1 + (m[1] === 'tx' && isChannel(from) ? MIXES : 0)
  for (const k of ['level', 'on', 'pre', 'follow', 'prePoint', 'postPoint'] as const) (x[k] as unknown[])[i] = y[k][i]
  x.pan[i >> 1] = y.pan[i >> 1]
}
