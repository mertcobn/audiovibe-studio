// The grids of the PATCH screen (OM p.156-161): rows and columns of each tab, what a crosspoint does, its two knobs,
// the continuous patch. A PM7 has its OMNI and AES/EBU jacks (CONSOLE, System Setup Guide p.40) and the HY144-D in HY slot 2.

import type { Draft } from 'immer'
import { askPatch, inputUsed, rackGroups } from './ports'
import { LOCAL_OUTS } from './patch'
import { RACK_LETTERS } from './rackState'
import { CHANNELS, MATRICES, MIXES, PATCH_TABS, type Pm7State } from './state'

type S = Pm7State | Draft<Pm7State>
type D = Draft<Pm7State>
export type PatchTab = (typeof PATCH_TABS)[number]
export const GRID_ROWS = 12
export const GRID_COLS = 18
export const PORT_MODES = ['HY1', 'HY2', 'HY3', 'LOCAL', 'SLOT BRIDGE'] as const

export interface GridRow { id: string; group: string }
/** `id`: input port, 'OUT n', a bridge channel or 'REC n'. */
export interface GridCol { id: string; comp: string; slot: string; no: number }

const run = (n: number) => Array.from({ length: n }, (_, i) => i + 1)
const cols = (comp: string, slot: string, count: number, id: (n: number) => string): GridCol[] => run(count).map((no) => ({ id: id(no), comp, slot, no }))
const INS = {
  OMNI: cols('CONSOLE', 'OMNI IN', 8, (n) => `OMNI ${n}`), AES: cols('CONSOLE', 'AES/EBU', 8, (n) => `AES ${n}`),
  DANTE: cols('DSP', 'HY SLOT2', 144, (n) => `DANTE ${n}`),
}
// an AES/EBU OUT jack carries two channels as one signal on the site: 1/2 … 7/8
const OUTS = {
  OMNI: cols('CONSOLE', 'OMNI OUT', 8, (n) => `OUT ${n - 1}`), AES: cols('CONSOLE', 'AES/EBU', 4, (n) => `OUT ${n + 7}`),
  DANTE: cols('DSP', 'HY SLOT2', 144, (n) => `OUT ${n + LOCAL_OUTS - 1}`),
}
const SLOTS = ['HY1', 'HY2', 'HY3', 'LOCAL']
const bridge = (io: 'BI' | 'BO', slot: string) => cols(io === 'BI' ? 'BRIDGE IN' : 'BRIDGE OUT', slot, 36, (n) => `${io} ${slot} ${n}`)
const JACKS = [...INS.OMNI, ...INS.AES, ...INS.DANTE]
/** The input ports: the jacks, then what is mounted in the racks and the recorder. Kept for as long as the rack stands. */
const kept = new WeakMap<object, [object, object, GridCol[]]>()
function inCols(s: S): GridCol[] {
  const { units, geq, auto } = s.rack
  const old = kept.get(units)
  if (old && old[0] === geq && old[1] === auto) return old[2]
  const list = [...JACKS, ...rackGroups(s).flatMap((g) => g.ports.map((id): GridCol => {
    const n = Number(id.split(' ')[1]) - 1
    const [comp, slot] = id.startsWith('PLUG') ? ['PLUG-IN', `RACK ${RACK_LETTERS[n >> 4]}`] : id.startsWith('GEQ') ? ['RACK', n < auto.size ? 'AUTOMIXER' : 'GEQ'] : ['USB', 'RECORDER']
    return { id, comp, slot, no: id.startsWith('PLUG') ? (n % 16) + 1 : n + 1 }
  }))]
  kept.set(units, [geq, auto, list])
  return list
}
const OUT_COLS = [...OUTS.OMNI, ...OUTS.AES, ...OUTS.DANTE]
const PORT_COLS: Record<string, GridCol[]> = {
  HY1: bridge('BI', 'HY1'), HY2: [...OUTS.DANTE, ...bridge('BI', 'HY2')], HY3: bridge('BI', 'HY3'), LOCAL: [...OUTS.OMNI, ...OUTS.AES, ...bridge('BI', 'LOCAL')],
  'SLOT BRIDGE': SLOTS.flatMap((k) => bridge('BO', k)),
}
const portRow = (c: GridCol): GridRow => ({ id: c.id, group: `${c.comp}|${c.slot}` })
const PORT_ROWS: Record<string, GridRow[]> = Object.fromEntries(Object.entries({
  HY1: bridge('BO', 'HY1'), HY2: [...INS.DANTE, ...bridge('BO', 'HY2')], HY3: bridge('BO', 'HY3'), LOCAL: [...INS.OMNI, ...INS.AES, ...bridge('BO', 'LOCAL')],
  'SLOT BRIDGE': SLOTS.flatMap((k) => bridge('BI', k)),
}).map(([k, v]) => [k, v.map(portRow)]))
const REC_COLS = cols('USB', 'RECORDER', 2, (n) => `REC ${n - 1}`)

const dozens = (tag: string, kind: string, count: number): GridRow[] => run(count).map((n) => { const a = n - ((n - 1) % 12); return { id: `${kind} ${n}`, group: `${tag} ${a}-${a + 11}` } })
const CH_ROWS = dozens('CH', 'ch', CHANNELS)
const CH_BOTH = CH_ROWS.flatMap((r) => [r, { ...r, id: `${r.id} B` }])
const OUT_ROWS: GridRow[] = [
  ...dozens('MIX', 'mix', MIXES), ...dozens('MTRX', 'mtx', MATRICES),
  ...['st a l', 'st a r', 'st b l', 'st b r'].map((id) => ({ id, group: 'STEREO' })),
  ...['mon a l', 'mon a r', 'mon a c', 'mon b l', 'mon b r', 'mon b c', 'cue a l', 'cue a r', 'cue b l', 'cue b r', 'tb'].map((id) => ({ id, group: 'MON/CUE/TB' })),
]
export const gridRows = (s: S, tab: PatchTab): GridRow[] => (tab === 'in' ? (s.ui.patch.show === 'A+B' ? CH_BOTH : CH_ROWS) : tab === 'direct' ? CH_ROWS : tab === 'port' ? PORT_ROWS[s.ui.patch.mode] : OUT_ROWS)
export const gridCols = (s: S, tab: PatchTab): GridCol[] => (tab === 'in' ? inCols(s) : tab === 'port' ? PORT_COLS[s.ui.patch.mode] : tab === 'rec' ? REC_COLS : OUT_COLS)
/** 'A' or 'B' of an INPUT row. */
export const rowSide = (s: S, id: string) => (id.endsWith(' B') || s.ui.patch.show === 'B' ? 'B' : 'A')

/** Reads and writes what a row plays into a column. */
function access(s: S, tab: PatchTab, row: number, col: number): { get: () => string; set: (v: string) => void; value: string } | null {
  const r = gridRows(s, tab)[row]
  const c = gridCols(s, tab)[col]
  if (!r || !c) return null
  const cell = <T extends object>(list: T, k: keyof T, value: string) => ({ get: () => (list[k] as string) ?? '', set: (v: string) => { list[k] = v as T[keyof T] }, value })
  if (tab === 'in') return cell(rowSide(s, r.id) === 'B' ? s.patch.inputsB : s.patch.inputs, Number(r.id.split(' ')[1]) - 1, c.id)
  if (tab === 'port') return cell(s.portToPort, c.id, r.id)
  if (tab === 'rec') return cell(s.patch.rec, col, r.id)
  const at = Number(c.id.slice(4))
  const value = tab === 'direct' ? `dout ${r.id.slice(3)}` : r.id
  return at < LOCAL_OUTS ? cell(s.patch.outputs, at, value) : cell(s.patch.dante, at - LOCAL_OUTS, value)
}
export const isPatched = (s: S, tab: PatchTab, row: number, col: number) => { const a = access(s, tab, row, col); return !!a && a.get() === a.value }

/** Patches of a row (a channel) or a column (a port). */
export function patchCount(s: S, tab: PatchTab, axis: 'row' | 'col', i: number): number {
  if (axis === 'row') { const n = gridCols(s, tab).length; let k = 0; for (let c = 0; c < n; c++) if (isPatched(s, tab, i, c)) k++; return k }
  if (tab !== 'in') { const c = gridCols(s, tab)[i]; const a = access(s, tab, 0, i); return c && a?.get() ? 1 : 0 }
  const port = inCols(s)[i]?.id
  return s.patch.inputs.filter((p) => p === port).length + s.patch.inputsB.filter((p) => p === port).length
}
/** The port plays a PORT-PORT patch instead of its OUTPUT or DIRECT OUT one: its count is red (OM p.161 NOTE). */
export const portTaken = (s: S, tab: PatchTab, col: number) => (tab === 'out' || tab === 'direct') && !!s.portToPort[OUT_COLS[col]?.id]

const setPort = (d: D, tab: PatchTab, a: NonNullable<ReturnType<typeof access>>, v: string, col: number) => {
  a.set(v)
  if (tab === 'port' && !v) delete d.portToPort[gridCols(d, tab)[col].id]
}
/** A touch on a crosspoint sets or clears it; it becomes the one of the knobs. */
export function pressCell(d: D, tab: PatchTab, row: number, col: number, sure = false): void {
  const a = access(d, tab, row, col)
  if (!a) return
  const now = a.get()
  if (!sure && askPatch(d, now !== a.value && (!!now || (tab === 'in' && inputUsed(d, a.value))), `cell-ok|${tab}|${row}|${col}`)) return
  setPort(d, tab, a, a.get() === a.value ? '' : a.value, col)
  moveTo(d, tab, row, col)
}
function moveTo(d: D, tab: PatchTab, row: number, col: number): void {
  const g = d.ui.patch
  const t = PATCH_TABS.indexOf(tab)
  const put = (at: 'row' | 'col', from: 'top' | 'left', v: number, count: number, shown: number) => {
    g[at][t] = Math.min(count - 1, Math.max(0, v))
    g[from][t] = Math.max(0, Math.min(count - shown, Math.min(g[at][t], Math.max(g[from][t], g[at][t] - shown + 1))))
  }
  put('row', 'top', row, gridRows(d, tab).length, GRID_ROWS)
  put('col', 'left', col, gridCols(d, tab).length, GRID_COLS)
}
/** The knob of the rows or of the columns. During a continuous patch the one of the ports patches as it goes. */
export function turnGrid(d: D, tab: PatchTab, axis: 'row' | 'col', n: number): void {
  const g = d.ui.patch
  const t = PATCH_TABS.indexOf(tab)
  if (axis === 'row') return moveTo(d, tab, g.row[t] + n, g.col[t])
  if (!g.cont) return moveTo(d, tab, g.row[t], g.col[t] + n)
  for (let k = 0; k < Math.abs(n); k++) {
    const [r, c] = [g.row[t] + 1, g.col[t] + Math.sign(n)]
    const a = access(d, tab, r, c)
    if (!a) return
    a.set(a.value)
    moveTo(d, tab, r, c)
  }
}
/** A touch on the list of rows or on the bar of ports: `i` becomes the first one shown. */
export function jumpGrid(d: D, tab: PatchTab, axis: 'row' | 'col', i: number): void {
  const g = d.ui.patch
  const t = PATCH_TABS.indexOf(tab)
  const [count, shown] = axis === 'row' ? [gridRows(d, tab).length, GRID_ROWS] : [gridCols(d, tab).length, GRID_COLS]
  g[axis][t] = Math.min(count - 1, Math.max(0, i))
  g[axis === 'row' ? 'top' : 'left'][t] = Math.max(0, Math.min(count - shown, i))
}
const whole = (s: S) => JSON.stringify({ patch: s.patch, portToPort: s.portToPort })
export function continuous(d: D, tab: PatchTab, what: string): void {
  const g = d.ui.patch
  const t = PATCH_TABS.indexOf(tab)
  if (what === 'start') {
    const a = access(d, tab, g.row[t], g.col[t])
    g.cont = whole(d)
    if (a) a.set(a.value)
    return
  }
  if (what === 'undo' && g.cont) Object.assign(d, JSON.parse(g.cont))
  g.cont = ''
}
export function clearPatch(d: D, tab: PatchTab): void {
  const p = d.patch
  const keep = (v: string) => (tab === 'direct' ? !v.startsWith('dout') : v.startsWith('dout')) ? v : ''
  if (tab === 'in') { if (d.ui.patch.show !== 'B') p.inputs.fill(''); if (d.ui.patch.show !== 'A') p.inputsB.fill('') }
  else if (tab === 'port') d.portToPort = {}
  else if (tab === 'rec') p.rec.fill('')
  else { p.outputs = p.outputs.map(keep); p.dante = p.dante.map(keep) }
}
