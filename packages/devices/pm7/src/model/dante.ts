// HY SLOT2 of SYSTEM CONFIG: the HY144-D (Dante) and the I/O racks on its network (OM p.130-140). Up to 24 I/O racks are
// mounted in the DEVICE RACK; the DANTE PATCH puts their inputs on the card's 144 inputs (what the PATCH screen calls DSP:HY2-n,
// 'DANTE n') and the card's 144 outputs on their output jacks. A rack is heard only while it is mounted and on the network.
// On the site the network is the project's switched-on Rios: one that joins is mounted in the first free place, as the user would
// do it from DEVICE LIST, and patched in its UNIT ID's block (UNIT ID u: inputs on DANTE (u-1)*32+1…, outputs from (u-1)*16+1…),
// which is how the console has always routed them.

import type { Draft } from 'immer'
import { activeInputs } from './patch'
import type { Pm7State } from './state'

type S = Pm7State | Draft<Pm7State>
type D = Draft<Pm7State>

export const DEVICE_SLOTS = 24
export const HY_INS = 144
export const HY_OUTS = 144
/** Inputs and outputs of the Dante patch per I/O rack: no supported rack has more. */
export const DEV_PORTS = 64

/**
 * The SUPPORTED DEVICE list: the first nine in the order of the picture (online manual p.313); the I/O racks after them are on its p.300
 * and p.321, TODO(verify) their order. Its amplifiers and wireless receivers came with later firmware. `ha`: with the REMOTE icon.
 */
export const SUPPORTED: { model: string; ins: number; outs: number; ha: boolean }[] = [
  { model: 'RED NET 4', ins: 8, outs: 0, ha: true },
  { model: 'RED NET MP8R', ins: 16, outs: 0, ha: true },
  { model: 'Ri8-D', ins: 8, outs: 0, ha: true },
  { model: 'Rio1608-D', ins: 16, outs: 8, ha: true },
  { model: 'Rio3224-D', ins: 32, outs: 24, ha: true },
  { model: 'Rio1608-D2', ins: 16, outs: 8, ha: true },
  { model: 'Rio3224-D2', ins: 32, outs: 24, ha: true },
  { model: 'RMio64-D', ins: 64, outs: 64, ha: false },
  { model: 'Ro8-D', ins: 0, outs: 8, ha: false },
  { model: 'RSio64-D', ins: 64, outs: 64, ha: false },
  { model: 'Tio1608-D', ins: 16, outs: 8, ha: true },
  { model: 'Rio1608-D3', ins: 16, outs: 8, ha: true },
  { model: 'Rio3224-D3', ins: 32, outs: 24, ha: true },
]
export const modelOf = (name: string) => SUPPORTED.find((m) => m.model === name)

/** A place of the DEVICE RACK. `unit` 0 for a DVS or MANUAL rack (a label, no UNIT ID); `model` '' empty, 'DVS', 'MANUAL'. */
export interface DanteDevice { model: string; unit: number; label: string; ins: number; outs: number; recall: boolean; remote: boolean; /** REMOTE ONLY: no head amp is turned at the rack itself. */ only: boolean }
export interface DanteSetup {
  /** DANTE CONTROLLER ID for SLOT 2: 0 = OFF, 1-4. */
  id: number
  secondary: string
  bit: number
  latency: number
  patchBy: string
  master: boolean
}
export interface DanteState {
  rack: DanteDevice[]
  /** What each of the card's inputs takes: 'Y1.5' (input 5 of UNIT ID 1), 'S3.2' (input 2 of the rack in place 3, DVS or MANUAL), '' nothing. */
  ins: string[]
  /** Per place of the rack, what each of its outputs plays: an output of the card 1-144, 0 nothing. */
  outs: number[][]
  setup: DanteSetup
  /** UNIT IDs unmounted on purpose (NO ASSIGN, CLEAR ALL): not mounted again when they are online, till REFRESH. */
  off: number[]
}
export const SECONDARY = ['DAISY CHAIN', 'REDUNDANT']
export const BITS = [24, 32]
export const LATENCIES = [0.25, 0.5, 1, 2, 5]
export const PATCH_BY = ['THIS CONSOLE', 'DANTE CONTROLLER']

const empty = (): DanteDevice => ({ model: '', unit: 0, label: '', ins: 0, outs: 0, recall: true, remote: true, only: false })
/** Factory: nothing mounted, ID #1, DAISY CHAIN, 24 bit, 1.0 ms, THIS CONSOLE (the CL's factory screen, CL RM p.226). TODO(verify) the PM7's. */
export function createDante(): DanteState {
  return {
    rack: Array.from({ length: DEVICE_SLOTS }, empty),
    ins: Array(HY_INS).fill(''),
    outs: Array.from({ length: DEVICE_SLOTS }, () => Array(DEV_PORTS).fill(0)),
    setup: { id: 1, secondary: 'DAISY CHAIN', bit: 24, latency: 1, patchBy: 'THIS CONSOLE', master: false },
    off: [],
  }
}

/** A saved Dante part made sound: a slot out of shape or a patch to a port that is not there goes. */
export function repairDante(d: DanteState): DanteState {
  d.rack = d.rack.map((x) => (x.model && (x.unit > 0 || x.model === 'DVS' || x.model === 'MANUAL') ? { ...x, ins: Math.max(0, Math.min(DEV_PORTS, x.ins)), outs: Math.max(0, Math.min(DEV_PORTS, x.outs)) } : empty()))
  d.ins = d.ins.map((p) => (sourceOf(d, p) ? p : ''))
  d.outs = d.outs.map((row, k) => row.map((v, j) => (j < d.rack[k].outs && Number.isInteger(v) && v >= 1 && v <= HY_OUTS ? v : 0)))
  if (![0, 1, 2, 3, 4].includes(d.setup.id)) d.setup.id = 1
  if (!SECONDARY.includes(d.setup.secondary)) d.setup.secondary = 'DAISY CHAIN'
  if (!BITS.includes(d.setup.bit)) d.setup.bit = 24
  if (!LATENCIES.includes(d.setup.latency)) d.setup.latency = 1
  if (!PATCH_BY.includes(d.setup.patchBy)) d.setup.patchBy = 'THIS CONSOLE'
  d.off = (Array.isArray(d.off) ? d.off : []).filter((u) => Number.isInteger(u) && u > 0)
  return d
}

/** "Y001": the UNIT ID in hexadecimal (CL RM p.233 NOTE). */
export const unitText = (unit: number) => `Y${unit.toString(16).toUpperCase().padStart(3, '0')}`
/** The device label of a rack on the network: "Y001-Yamaha-Rio3224-D3-0606f0" (the end its MAC address, made up). */
export function onlineLabel(unit: number, model: string): string {
  const sum = [...model].reduce((a, c) => a + c.charCodeAt(0), 0)
  return `${unitText(unit)}-Yamaha-${model}-${((0x0606f0 + (unit - 1) * 0x1011 + sum) & 0xffffff).toString(16).padStart(6, '0')}`
}
/** Name of a place's rack on the screens: 'Y001 Rio3224-D3', a DVS or MANUAL rack its label. */
export const deviceName = (x: DanteDevice) => (x.unit ? `${unitText(x.unit)} ${x.model}` : x.label)
/** Key of a rack's inputs in `ins`: 'Y1', or 'S3' for a rack without UNIT ID. */
const keyOf = (x: DanteDevice, slot: number) => (x.unit ? `Y${x.unit}` : `S${slot + 1}`)
export const slotOf = (s: S, unit: number) => s.dante.rack.findIndex((x) => x.model && x.unit === unit)
/** The rack and its input a card input takes, or null. */
export function sourceOf(d: { rack: DanteDevice[] }, p: string): { slot: number; ch: number } | null {
  const m = /^([YS])(\d+)\.(\d+)$/.exec(p)
  if (!m) return null
  const n = Number(m[2])
  const slot = m[1] === 'Y' ? d.rack.findIndex((x) => x.model && x.unit === n) : n - 1
  const ch = Number(m[3])
  return slot >= 0 && d.rack[slot]?.model && ch >= 1 && ch <= d.rack[slot].ins ? { slot, ch } : null
}
/** Text of a card input's source: "Y001-005" (CL RM p.155). */
export function sourceText(s: S, p: string): string {
  const src = sourceOf(s.dante, p)
  if (!src) return '----'
  const x = s.dante.rack[src.slot]
  return `${x.unit ? unitText(x.unit) : x.label.slice(0, 8)}-${String(src.ch).padStart(3, '0')}`
}
export const usedSlots = (s: S) => s.dante.rack.filter((x) => x.model).length

/** The racks with REMOTE ONLY: a D2 (OM p.140) and a D3 (its RM p.34). */
export const hasOnly = (model: string) => /-D[23]$/.test(model)
/** A D2 is HA READ ONLY from the moment a console finds it (its OM); a D3 starts with it off. */
export const onlyAtSync = (model: string) => /-D2$/.test(model)
/** REMOTE ONLY can be touched: a rack under control, with WITH RECALL on (OM p.140). */
export const onlyEditable = (s: S, x: DanteDevice) => hasOnly(x.model) && x.recall && controllable(s, x)
/** The racks that joined or left the network start over with REMOTE ONLY. */
export function syncOnly(d: D, before: readonly { unit: number }[], now: readonly { unit: number }[]): void {
  for (const x of d.dante.rack) {
    if (!x.unit || !hasOnly(x.model)) continue
    const [was, is] = [before, now].map((l) => l.some((o) => o.unit === x.unit))
    if (is && !was && onlyAtSync(x.model)) x.only = true
    if (was && !is) x.only = onlyAtSync(x.model)
  }
}
/** Mounts a rack in a place and patches it in its block where those ports are free. */
export function mountDevice(d: D, slot: number, x: Omit<DanteDevice, 'recall' | 'remote' | 'only'>): void {
  if (slot < 0 || slot >= DEVICE_SLOTS) return
  if (d.dante.rack[slot].model) unmountDevice(d, slot)
  if (x.unit && slotOf(d, x.unit) >= 0) return
  d.dante.rack[slot] = { ...x, ins: Math.min(DEV_PORTS, x.ins), outs: Math.min(DEV_PORTS, x.outs), recall: true, remote: modelOf(x.model)?.ha ?? false, only: onlyAtSync(x.model) }
  const key = keyOf(d.dante.rack[slot], slot)
  const base = x.unit ? (x.unit - 1) * 32 : -1
  for (let ch = 1; ch <= Math.min(32, x.ins); ch++) {
    const at = base + ch - 1
    if (base >= 0 && at < HY_INS && !d.dante.ins[at]) d.dante.ins[at] = `${key}.${ch}`
  }
  const outBase = x.unit ? (x.unit - 1) * 16 : -1
  d.dante.outs[slot] = Array.from({ length: DEV_PORTS }, (_, j) => (outBase >= 0 && j < Math.min(16, x.outs) && outBase + j < HY_OUTS ? outBase + j + 1 : 0))
}
export function unmountDevice(d: D, slot: number): void {
  const x = d.dante.rack[slot]
  if (!x?.model) return
  const key = keyOf(x, slot)
  d.dante.ins = d.dante.ins.map((p) => (p.startsWith(`${key}.`) ? '' : p))
  d.dante.rack[slot] = empty()
  d.dante.outs[slot] = Array(DEV_PORTS).fill(0)
}
/** A rack of the network as DEVICE LIST mounts it. */
export const onlineDevice = (o: { unit: number; model: string }) => ({ model: o.model, unit: o.unit, label: onlineLabel(o.unit, o.model), ins: modelOf(o.model)?.ins ?? 32, outs: modelOf(o.model)?.outs ?? 24 })
/**
 * The racks of the network that are not mounted yet, each in the first free place (a mounted rack of another model under the same
 * UNIT ID takes the online one's model and keeps its patch); not the ones unmounted on purpose (`off`). True if any changed.
 */
export function mountOnline(d: D, online: readonly { unit: number; model: string }[]): boolean {
  const skip = new Set(d.dante.off)
  let changed = false
  for (const o of online) {
    const at = slotOf(d, o.unit)
    if (at >= 0) {
      const x = d.dante.rack[at]
      if (x.model !== o.model) { Object.assign(x, { ...onlineDevice(o), ins: x.ins, outs: x.outs }); changed = true }
      continue
    }
    if (skip.has(o.unit)) continue
    const free = d.dante.rack.findIndex((x) => !x.model)
    if (free < 0) break
    mountDevice(d, free, onlineDevice(o))
    changed = true
  }
  return changed
}

/** What the card's inputs play: the engine's port ('Y1.5') of each, '' none. Only a rack with a UNIT ID sends sound. */
export function danteInputs(s: S): string[] {
  return s.dante.ins.map((p) => { const src = sourceOf(s.dante, p); const x = src && s.dante.rack[src.slot]; return x && x.unit ? `Y${x.unit}.${src.ch}` : '' })
}
/** The Rio output jacks the card drives: jack and output of the card (1-144). */
export function danteOutputs(s: S): { unit: number; jack: number; out: number }[] {
  return s.dante.rack.flatMap((x, k) => (x.unit ? s.dante.outs[k].slice(0, x.outs).flatMap((out, j) => (out ? [{ unit: x.unit, jack: j + 1, out }] : [])) : []))
}

/**
 * The control status icon of a rack in the DEVICE RACK (online manual p.321), '' where nothing is wrong: VIRTUAL not on the network, CONFLICT another
 * model under its UNIT ID, NOT CTRL while the DANTE CONTROLLER ID is OFF. The site's network knows no doubled ID, AES67, lock or old version.
 */
export function deviceStatus(s: S, x: DanteDevice): '' | 'VIRTUAL' | 'CONFLICT' | 'NOT CTRL' {
  const o = x.unit ? s.online.find((y) => y.unit === x.unit) : undefined
  return !o ? 'VIRTUAL' : o.model !== x.model ? 'CONFLICT' : s.dante.setup.id ? '' : 'NOT CTRL'
}
/** Whether the console can turn the head amps of a rack now. */
export const controllable = (s: S, x: DanteDevice) => /^(CONFLICT)?$/.test(deviceStatus(s, x)) && s.dante.setup.id > 0
/** DEVICE LIST as sorted: by ID, or by the name after it. */
export const deviceList = (s: S) => (s.ui.dt.sort === 'name' ? [...s.online].sort((a, b) => (a.model < b.model ? -1 : a.model > b.model ? 1 : a.unit - b.unit)) : s.online)
/** The channel (from 0) that plays input `no` of a mounted rack, and the card input it comes by; null where none does. */
export function channelAt(s: S, slot: number, no: number): { ch: number; port: string } | null {
  const key = `${keyOf(s.dante.rack[slot], slot)}.${no}`
  const now = activeInputs(s.patch as Pm7State['patch'])
  for (let i = 0; i < HY_INS; i++) {
    if (s.dante.ins[i] !== key) continue
    const ch = now.indexOf(`DANTE ${i + 1}`)
    if (ch >= 0) return { ch, port: `DANTE ${i + 1}` }
  }
  return null
}

// ---- the windows of HY SLOT2: `ui.sub` 'dt-sel|<place>' DEVICE SELECT, 'dt-io|<place>' DANTE I/O DEVICE, 'dt-ha|<place>|<tab>' the head
// amps behind it, 'dt-setup' DANTE SETUP, 'dt-patch|in' / 'dt-patch|out' DANTE PATCH. Questions go through `ui.over` and come back with '|ok'.

export const SELECT_TABS = ['NO ASSIGN', 'DEVICE LIST', 'SUPPORTED DEVICE', 'DVS', 'MANUAL']
/** Rows and columns of the DANTE PATCH grid on the screen (online manual p.317). */
export const PATCH_ROWS = 11
export const PATCH_COLS = 18
export const patchEditable = (s: S) => s.dante.setup.id > 0 && s.dante.setup.patchBy === 'THIS CONSOLE'

/** The DANTE PATCH grid has the card's 144 inputs or outputs down and those of the racks across, on both tabs. */
export const patchRows = (s: S, side: 'in' | 'out'): number[] => Array.from({ length: side === 'in' ? s.dante.ins.length : HY_OUTS }, (_, i) => i + 1)
export interface PatchCol { slot: number; no: number }
export const patchCols = (s: S, side: 'in' | 'out'): PatchCol[] => s.dante.rack.flatMap((x, slot) => (x.model ? Array.from({ length: side === 'in' ? x.ins : x.outs }, (_, j) => ({ slot, no: j + 1 })) : []))
const inKey = (s: S, c: PatchCol) => `${keyOf(s.dante.rack[c.slot], c.slot)}.${c.no}`
/** `row`: input or output of the card, 1-144. */
export const patched = (s: S, side: 'in' | 'out', row: number, c: PatchCol): boolean => (side === 'in' ? s.dante.ins[row - 1] === inKey(s, c) : s.dante.outs[c.slot][c.no - 1] === row)
function setCell(d: D, side: 'in' | 'out', row: number, c: PatchCol, on: boolean): void {
  if (side === 'in') d.dante.ins[row - 1] = on ? inKey(d, c) : ''
  else d.dante.outs[c.slot][c.no - 1] = on ? row : 0
}
export const patchSide = (s: S) => (s.ui.sub.endsWith('out') ? 'out' : 'in')
/** The selected crosspoint, kept on the screen. */
function selectCell(d: D, row: number, col: number): void {
  const u = d.ui.dt
  u.row = Math.max(0, Math.min(HY_INS - 1, row))
  u.col = Math.max(0, Math.min(Math.max(0, patchCols(d, patchSide(d)).length - 1), col))
  u.top = Math.max(u.row - PATCH_ROWS + 1, Math.min(u.top, u.row))
  u.left = Math.max(u.col - PATCH_COLS + 1, Math.min(u.left, u.col))
}
/** The knobs of the grid; while the diagonal button is on, the one of the racks patches as it goes. */
export function turnPatch(d: D, axis: 'row' | 'col', n: number): void {
  const u = d.ui.dt
  if (axis === 'row') return selectCell(d, u.row + n, u.col)
  if (!u.cont) return selectCell(d, u.row, u.col + n)
  const side = patchSide(d)
  for (let k = 0; k < Math.abs(n); k++) {
    const c = patchCols(d, side)[u.col + Math.sign(n)]
    if (!c || u.row + 1 >= HY_INS) return
    selectCell(d, u.row + 1, u.col + Math.sign(n))
    setCell(d, side, u.row + 1, c, true)
  }
}

const openSelect = (d: D, slot: number) => {
  const x = d.dante.rack[slot]
  d.ui.sub = `dt-sel|${slot}`
  Object.assign(d.ui.dt, { tab: x?.model ? (x.unit ? 'SUPPORTED DEVICE' : x.model) : 'DEVICE LIST', pick: Math.max(0, SUPPORTED.findIndex((m) => m.model === x?.model)), unit: x?.unit || 1, label: x?.unit ? '' : (x?.label ?? ''), ins: x?.unit ? DEV_PORTS : x?.ins || DEV_PORTS, outs: x?.unit ? DEV_PORTS : x?.outs || DEV_PORTS })
  if (!x?.model) d.ui.dt.pick = 0
}
/** Can OK mount what DEVICE SELECT shows? Not a rack whose UNIT ID is mounted in another place (OM p.135-136 NOTE). */
export function selectOk(s: S, slot: number): boolean {
  const u = s.ui.dt
  const elsewhere = (unit: number) => s.dante.rack.some((x, k) => k !== slot && x.model && x.unit === unit)
  if (u.tab === 'NO ASSIGN') return true
  if (u.tab === 'DEVICE LIST') { const o = deviceList(s)[u.pick]; return !!o && !elsewhere(o.unit) }
  if (u.tab === 'SUPPORTED DEVICE') return !!SUPPORTED[u.pick] && !elsewhere(u.unit)
  return u.label.trim().length > 0
}
export function okSelect(d: D, slot: number): void {
  if (!selectOk(d, slot)) return
  const u = d.ui.dt
  const was = d.dante.rack[slot]
  if (was.unit && !d.dante.off.includes(was.unit)) d.dante.off.push(was.unit)
  if (u.tab === 'NO ASSIGN') unmountDevice(d, slot)
  else if (u.tab === 'DEVICE LIST') mountDevice(d, slot, onlineDevice(deviceList(d)[u.pick]))
  else if (u.tab === 'SUPPORTED DEVICE') { const m = SUPPORTED[u.pick]; mountDevice(d, slot, { model: m.model, unit: u.unit, label: onlineLabel(u.unit, m.model), ins: m.ins, outs: m.outs }) }
  else mountDevice(d, slot, { model: u.tab, unit: 0, label: u.label.trim(), ins: u.ins, outs: u.outs })
  const now = d.dante.rack[slot]
  if (now.unit) d.dante.off = d.dante.off.filter((x) => x !== now.unit)
  d.ui.sub = ''
}

export function pressDante(d: D, verb: string, a: string, b: string): boolean {
  if (!verb.startsWith('dt-')) return false
  const u = d.ui.dt
  const slot = Number(d.ui.sub.split('|')[1])
  switch (verb) {
    case 'dt-slot': { const k = Number(a); const x = d.dante.rack[k]; if (x?.model && x.unit && modelOf(x.model)?.ha) d.ui.sub = `dt-io|${k}`; else openSelect(d, k); return true }
    case 'dt-mount': openSelect(d, Number(a)); return true
    case 'dt-tab': u.tab = a; u.pick = 0; if (a === 'DVS' || a === 'MANUAL') d.ui.kbd.caret = u.label.length; return true
    case 'dt-pick': u.pick = Number(a); return true
    case 'dt-sort': { const o = deviceList(d)[u.pick]; u.sort = a; u.pick = Math.max(0, deviceList(d).findIndex((x) => x.unit === o?.unit)); return true }
    case 'dt-ok': okSelect(d, slot); return true
    case 'dt-only': { const x = d.dante.rack[Number(a)]; if (x && onlyEditable(d, x)) x.only = !x.only; return true }
    case 'dt-identify': { const o = deviceList(d)[u.pick]; if (o) d.ui.file = `${(Number.parseInt(d.ui.file) || 0) + 1} identify|${o.unit}`; return true }
    case 'dt-recall': { const x = d.dante.rack[Number(a)]; if (x?.model) x.recall = !x.recall; return true }
    case 'dt-setup': d.ui.sub = 'dt-setup'; Object.assign(u, { id: d.dante.setup.id, sec: d.dante.setup.secondary }); return true
    case 'dt-id': u.id = Number(a); return true
    case 'dt-sec': u.sec = a; return true
    case 'dt-cancel': Object.assign(u, { id: d.dante.setup.id, sec: d.dante.setup.secondary }); return true
    case 'dt-apply':
      if (u.id === d.dante.setup.id && u.sec === d.dante.setup.secondary) return true
      if (a !== 'ok') { d.ui.over = 'CONFIRMATION|Apply the DANTE SETUP settings?|dt-apply~ok'; return true }
      Object.assign(d.dante.setup, { id: u.id, secondary: u.sec })
      if (!u.id) d.dante.setup.patchBy = 'DANTE CONTROLLER'
      return true
    case 'dt-by': if (d.dante.setup.id) d.dante.setup.patchBy = a; return true
    case 'dt-bit': d.dante.setup.bit = Number(a); return true
    case 'dt-lat': d.dante.setup.latency = Number(a); return true
    case 'dt-master': d.dante.setup.master = !d.dante.setup.master; return true
    case 'dt-ha': d.ui.sub = `dt-ha|${a}|${b}`; return true
    case 'dt-patch': d.ui.sub = `dt-patch|${a}`; Object.assign(u, { top: 0, left: 0, row: 0, col: 0, cont: '' }); return true
    case 'dt-cell': {
      const c = patchCols(d, patchSide(d))[Number(b)]
      if (!c || !patchEditable(d)) return true
      setCell(d, patchSide(d), Number(a) + 1, c, !patched(d, patchSide(d), Number(a) + 1, c))
      selectCell(d, Number(a), Number(b))
      return true
    }
    // a touch on the list or on the bar: that row or column becomes the first one shown
    case 'dt-jump': {
      const [n, shown] = a === 'row' ? [HY_INS, PATCH_ROWS] : [patchCols(d, patchSide(d)).length, PATCH_COLS]
      const i = Math.max(0, Math.min(n - 1, Number(b)))
      if (a === 'row') Object.assign(u, { row: i, top: Math.max(0, Math.min(n - shown, i)) })
      else Object.assign(u, { col: i, left: Math.max(0, Math.min(n - shown, i)) })
      return true
    }
    case 'dt-cont': {
      const side = patchSide(d)
      const c = patchCols(d, side)[u.col]
      if (a === 'start') { if (!c || !patchEditable(d)) return true; u.cont = JSON.stringify({ ins: d.dante.ins, outs: d.dante.outs }); setCell(d, side, u.row + 1, c, true); return true }
      if (a === 'undo' && u.cont) Object.assign(d.dante, JSON.parse(u.cont))
      u.cont = ''
      return true
    }
    case 'dt-unpatch':
      if (!patchEditable(d)) return true
      if (a !== 'ok') { d.ui.over = 'CONFIRMATION|Clear all patches?|dt-unpatch~ok'; return true }
      d.dante.ins.fill('')
      return true
    case 'dt-refresh': d.dante.off = []; mountOnline(d, d.online); return true
    case 'dt-clear':
      if (!usedSlots(d)) return true
      if (a !== 'ok') { d.ui.over = 'CONFIRMATION|Clear all mounted devices?|dt-clear~ok'; return true }
      d.dante.off = [...new Set([...d.dante.off, ...d.dante.rack.filter((x) => x.unit).map((x) => x.unit)])]
      for (let k = 0; k < DEVICE_SLOTS; k++) unmountDevice(d, k)
      return true
  }
  return false
}
