// The DM7's screens and menus in one place (RM = reference manual, printed page numbers): the toolbar
// and the menu bar of a bay screen (p.52), the screens they open with their tabs, the UTILITY HOME
// buttons (p.285) and the PATCH screen (p.159-168). Pure: the centre screen draws from it, the tests
// check it against the manual. Differences from the manual: project files ekipman/yamaha-dm7/kilavuz-farklari.md.

import type { Draft } from 'immer'
import { CHANNELS, SUB_BUSES, type Dm7State } from '../../model/state'
import { patchTo, request } from '../../model/confirm'
import { DANTE_OUTS, INPUT_CATEGORIES, OUTPUT_SOURCES, outputLabel, patchLabel, patchLabelB } from '../../model/patch'

export type ScreenId = 'scene' | 'meter' | 'patch' | 'rack' | 'setup' | 'iodevice' | 'recorder' | 'liverec' | 'monitor' | 'chjob'

export interface ScreenSpec {
  /** Title bar text. */
  title: string
  /** Tabs (or the sub screens it leads to) as printed. */
  tabs: string[]
  /** RM page. */
  page: number
  /** Where each tab sits ([x, width]) when the real screen groups them (SCENE p.73); else evenly from the left. */
  tabAt?: [number, number][]
}

export const SCREENS: Record<ScreenId, ScreenSpec> = {
  // SCENE p.73: Scene List / Recall Safe / Global Paste on the left, the list views Comment … MIDI on the right
  scene: {
    title: 'SCENE', tabs: ['Scene List', 'Focus', 'Fade Time', 'Playback Link', 'Recall Safe', 'Global Paste', 'Comment', 'GPI', 'MIDI'], page: 73,
    tabAt: [[6, 50], [275, 42], [318, 42], [404, 42], [58, 50], [110, 50], [231, 42], [361, 42], [447, 42]],
  },
  meter: { title: 'METER', tabs: ['Input', 'Output', 'DCA'], page: 382 },
  patch: { title: 'PATCH', tabs: ['Input Ch', 'Output Ch', 'Output Port', 'Recording', 'Sub In'], page: 159 },
  rack: { title: 'RACK', tabs: ['Premium', 'FX', 'EQ'], page: 245 },
  setup: { title: 'SETUP', tabs: ['GENERAL', 'USER SETUP', 'BUS SETUP', 'WORD CLOCK', 'MIDI/GPI', 'DATE/TIME', 'NETWORK', 'PY Slot', 'DM7 CONTROL SETUP'], page: 93 },
  iodevice: { title: 'I/O DEVICE', tabs: ['DANTE SETUP', 'DANTE I/O DEVICE', 'CONSOLE I/O', 'DANTE PATCH'], page: 169 },
  // RECORDER and LIVE REC share one window, REC&PLAY, with side tabs (RM p.201, p.207)
  recorder: { title: 'REC&PLAY', tabs: ['RECORDER'], page: 201 },
  liverec: { title: 'REC&PLAY', tabs: ['LIVE REC', 'DAW REMOTE'], page: 207 },
  monitor: { title: 'MONITOR', tabs: ['MONITOR', 'CUE', 'OSCILLATOR', 'TALKBACK'], page: 225 },
  chjob: { title: 'CH JOB', tabs: ['DCA GROUP ASSIGN', 'MUTE GROUP ASSIGN', 'CH LINK', 'CH COPY', 'CH DEFAULT', 'CH MOVE'], page: 214 },
}

/** Toolbar icons left of the menu button (p.52). */
export const TOOLBAR: readonly { id: ScreenId; label: string }[] = [
  { id: 'scene', label: 'Scene' },
  { id: 'meter', label: 'Meter' },
  { id: 'patch', label: 'Patch' },
  { id: 'rack', label: 'Rack' },
]

/** The menu bar the menu button pulls down (p.52). */
export const MENU_BAR: readonly { id: ScreenId; label: string }[] = [
  { id: 'setup', label: 'Setup' },
  { id: 'patch', label: 'Patch' },
  { id: 'rack', label: 'Rack' },
  { id: 'iodevice', label: 'I/O Device' },
  { id: 'recorder', label: 'Recorder' },
  { id: 'liverec', label: 'Live Rec' },
  { id: 'monitor', label: 'Monitor' },
  { id: 'chjob', label: 'Ch Job' },
]

/** UTILITY screen HOME buttons (p.285). */
export const UTILITY_HOME = ['User Defined Keys', 'Monitor', 'Scene List', 'Assist (Beta)', 'Save/Load', 'Loudness Meter', 'System', 'Manual']

/** PATCH tabs the code names. */
export const PATCH_TAB = { inputCh: 0, outputCh: 1, outputPort: 2, recording: 3, subIn: 4 } as const

/** Rows a list screen shows at once. */
export const ROWS = 12

/** Output ports in Dm7State.patch.outputs order. */
export const OUTPUT_PORTS: readonly string[] = [
  ...Array.from({ length: 16 }, (_, k) => `OMNI OUT ${k + 1}`),
  'AES/EBU OUT 1/2',
  'AES/EBU OUT 3/4',
  ...Array.from({ length: DANTE_OUTS }, (_, k) => `DANTE OUT ${k + 1}`),
]

export function screenOf(s: Dm7State): ScreenId | null {
  return s.ui.screen in SCREENS ? (s.ui.screen as ScreenId) : null
}

export function openScreen(d: Draft<Dm7State>, id: ScreenId): void {
  Object.assign(d.ui, { screen: id, tab: 0, menu: false, top: 0, pick: -1, chWin: '' })
}

/** × of a screen: back to SELECTED CHANNEL VIEW. */
export function closeScreen(d: Draft<Dm7State>): void {
  Object.assign(d.ui, { screen: 'home', menu: false, pick: -1 })
}

export function toggleMenu(d: Draft<Dm7State>): void {
  d.ui.menu = !d.ui.menu
}

export function setTab(d: Draft<Dm7State>, tab: number): void {
  const id = screenOf(d as Dm7State)
  if (!id || tab < 0 || tab >= SCREENS[id].tabs.length) return
  Object.assign(d.ui, { tab, top: 0, pick: -1 })
}

const listLength = (s: Dm7State) => (s.ui.tab === PATCH_TAB.outputPort ? OUTPUT_PORTS.length : s.ui.tab === PATCH_TAB.subIn ? SUB_BUSES.length : CHANNELS)

/** Scrolls the list by `n` rows. */
export function scrollPatch(d: Draft<Dm7State>, n: number): void {
  d.ui.top = Math.max(0, Math.min(Math.max(0, listLength(d as Dm7State) - ROWS), d.ui.top + n))
}

export interface PatchRow {
  ch: number
  id: string
  name: string
  inputB: string
  useB: boolean
  inputA: string
}

/** The Input Ch list from its first shown row (`units`: Rio UNIT IDs on the Dante network). */
export function patchRows(s: Dm7State, units: readonly number[]): PatchRow[] {
  return Array.from({ length: Math.min(ROWS, CHANNELS - s.ui.top) }, (_, k) => {
    const ch = s.ui.top + k
    return { ch, id: `CH ${ch + 1}`, name: s.channels[ch].name, inputA: patchLabel(ch, units, s.patch.inputs[ch]), inputB: patchLabelB(s.patch.inputsB[ch]), useB: s.patch.useB[ch] }
  })
}

export function outputRows(s: Dm7State): { port: number; id: string; source: string }[] {
  const top = Math.min(s.ui.top, OUTPUT_PORTS.length - 1)
  return OUTPUT_PORTS.slice(top, top + ROWS).map((id, k) => ({ port: top + k, id, source: outputLabel(s.patch.outputs[top + k]) }))
}

/** Opens the patch selection window for a row (a channel, or an output port on Output Port). */
export function openPick(d: Draft<Dm7State>, row: number, b = false): void {
  d.ui.pick = row
  d.ui.pickB = b
}

/** Input Select (RM SELECTED CHANNEL VIEW: "switch between Input A/B"): the channel plays Input B, or A again. */
export function toggleInputB(d: Draft<Dm7State>, ch: number): void {
  if (ch >= 0 && ch < d.patch.useB.length) d.patch.useB[ch] = !d.patch.useB[ch]
}

/** Input ports of the Grid screen, in category order (OMNI, DANTE, FX). */
export const GRID_PORTS: readonly string[] = INPUT_CATEGORIES.flatMap((c) => Array.from({ length: c.count }, (_, k) => `${c.name} ${k + 1}`))
/** Port columns the Grid screen shows at once. */
export const GRID_COLS = 16

/** The port that CH `ch` takes on Input A or B (A's factory patch included), '' none. */
export function gridPortOf(s: Dm7State, ch: number, b: boolean, units: readonly number[]): string {
  const label = b ? patchLabelB(s.patch.inputsB[ch]) : patchLabel(ch, units, s.patch.inputs[ch])
  if (label === '----') return ''
  const fx = /^FX(\d+) ([LR])$/.exec(label)
  return fx ? `FX ${(Number(fx[1]) - 1) * 2 + (fx[2] === 'L' ? 1 : 2)}` : label
}

export function openGrid(d: Draft<Dm7State>, on: boolean): void {
  d.ui.grid = on
  d.ui.steal = ''
  d.ui.pick = -1
}

export function scrollGrid(d: Draft<Dm7State>, n: number): void {
  d.ui.gridCol = Math.max(0, Math.min(GRID_PORTS.length - GRID_COLS, d.ui.gridCol + n))
}

/**
 * A square of the Grid screen touched (training video #12, 4:55 and 6:13: "Touch a square to make the patch, either for
 * the A inputs or the B inputs"; "only one port can be patched to each channel at a time. If you try to make a second
 * patch, you get this 'Steal this patch' warning"): the patched square breaks the patch, a free channel takes the port,
 * a channel that already takes another port asks first.
 */
export function gridTouch(d: Draft<Dm7State>, ch: number, port: string, units: readonly number[]): void {
  const b = d.ui.gridB
  if (!d.ui.cont.on) Object.assign(d.ui.cont, { ch, port })
  const cur = gridPortOf(d as Dm7State, ch, b, units)
  if (cur === port) return patchTo(d, b, ch, 'NONE', 1)
  if (cur && d.pref.stealAsk) {
    d.ui.steal = `${ch}|${port}`
    return
  }
  patchTo(d, b, ch, port, 1)
}

const contList = (d: Draft<Dm7State>) => (d.ui.gridB ? d.patch.inputsB : d.patch.inputs)

/** Continuous Patch pressed (OK and NG appear): the patch now is kept for NG. */
export function startCont(d: Draft<Dm7State>): void {
  Object.assign(d.ui.cont, { on: true, n: 1, back: [...contList(d)] })
  d.ui.tt = 'cont'
}

/** The knob turned while Continuous Patch is on: CH ch… take port, port+1… one-to-one for n channels. */
export function turnCont(d: Draft<Dm7State>, step: number): void {
  const c = d.ui.cont
  if (!c.on) return
  c.n = Math.max(1, Math.min(CHANNELS - c.ch, c.n + step))
  const list = contList(d)
  c.back.forEach((v, k) => { list[k] = v })
  patchTo(d, d.ui.gridB, c.ch, c.port, c.n)
}

/** OK keeps the continuous patches, NG puts the patch back. */
export function endCont(d: Draft<Dm7State>, ok: boolean): void {
  const c = d.ui.cont
  if (!c.on) return
  if (!ok) c.back.forEach((v, k) => { contList(d)[k] = v })
  Object.assign(c, { on: false, n: 1, back: [] })
}

/** The answer to "Steal this patch?": OK patches the port in place of the old one, Cancel keeps the old one. */
export function answerSteal(d: Draft<Dm7State>, ok: boolean): void {
  const [ch, port] = d.ui.steal.split('|')
  d.ui.steal = ''
  if (ok && port) patchTo(d, d.ui.gridB, Number(ch), port, 1)
}

export function pickCategory(d: Draft<Dm7State>, cat: string): void {
  if (cat === 'CH' || cat === 'BUS' || INPUT_CATEGORIES.some((c) => c.name === cat)) d.ui.pickCat = cat
}

export function setSeq(d: Draft<Dm7State>, n: number): void {
  d.ui.seq = Math.max(1, Math.min(CHANNELS, Math.round(n)))
}

/** The Recording tab's selection window for Recording Out. */
export const recordingOut = (s: Dm7State) => s.ui.tab === PATCH_TAB.recording && s.ui.pickB
const outputTab = (s: Dm7State) => s.ui.tab === PATCH_TAB.outputPort

/** The ports the open selection window offers: 'OMNI 1'… of its category, or the output sources. */
export function PICK_PORTS(s: Dm7State): string[] {
  if (outputTab(s)) return OUTPUT_SOURCES.filter((o) => (s.ui.pickCat === 'CH') === /^ch\d/.test(o) || o === 'off')
  if (recordingOut(s)) return OUTPUT_PORTS.map((_, k) => `${k}`)
  const cat = INPUT_CATEGORIES.find((c) => c.name === s.ui.pickCat) ?? INPUT_CATEGORIES[0]
  return Array.from({ length: cat.count }, (_, k) => `${cat.name} ${k + 1}`)
}

/** A port pressed in the selection window: patched (with Sequential Patch), window shut. */
export function pickPort(d: Draft<Dm7State>, src: string): void {
  const row = d.ui.pick
  if (row < 0) return
  if (outputTab(d as Dm7State)) {
    if (row < d.patch.outputs.length && OUTPUT_SOURCES.includes(src)) request(d, 'patch', { to: 'out', b: false, row, src, seq: 1 })
  } else if (d.ui.tab === PATCH_TAB.recording) {
    request(d, 'patch', { to: d.ui.pickB ? 'rec' : 'play', b: false, row, src, seq: d.ui.pickB ? 1 : d.ui.seq })
  } else if (d.ui.tab === PATCH_TAB.subIn) {
    request(d, 'patch', { to: 'sub', b: false, row, src, seq: 1 })
  } else {
    request(d, 'patch', { b: d.ui.pickB, row, src, seq: d.ui.seq })
  }
  d.ui.pick = -1
}

/** Clear Patch: the row is left without a source. */
export function clearPatch(d: Draft<Dm7State>): void {
  pickPort(d, outputTab(d as Dm7State) ? 'off' : 'NONE')
}
