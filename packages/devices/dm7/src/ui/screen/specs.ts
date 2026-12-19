// The DM7's screens and menus in one place (RM = reference manual, printed page numbers): the toolbar
// and the menu bar of a bay screen (p.52), the screens they open with their tabs, the UTILITY HOME
// buttons (p.285) and the PATCH screen (p.159-168). Pure: the centre screen draws from it, the tests
// check it against the manual. Differences from the manual: project files ekipman/yamaha-dm7/kilavuz-farklari.md.

import type { Draft } from 'immer'
import { CHANNELS, type Dm7State } from '../../model/state'
import { INPUT_CATEGORIES, OUTPUT_SOURCES, outputLabel, patchInputs, patchLabel } from '../../model/patch'

export type ScreenId = 'scene' | 'meter' | 'patch' | 'rack' | 'setup' | 'iodevice' | 'recorder' | 'liverec' | 'monitor' | 'chjob'

export interface ScreenSpec {
  /** Title bar text. */
  title: string
  /** Tabs (or the sub screens it leads to) as printed. */
  tabs: string[]
  /** RM page. */
  page: number
}

export const SCREENS: Record<ScreenId, ScreenSpec> = {
  scene: { title: 'SCENE', tabs: ['Scene List', 'FOCUS', 'FADE TIME', 'PLAYBACK LINK', 'Recall Safe', 'Global Paste'], page: 73 },
  meter: { title: 'METER', tabs: ['Input', 'Output', 'DCA'], page: 382 },
  patch: { title: 'PATCH', tabs: ['Input Ch', 'Output Ch', 'Output Port', 'Recording', 'Sub In'], page: 159 },
  rack: { title: 'RACK', tabs: ['Premium', 'FX', 'EQ'], page: 245 },
  setup: { title: 'SETUP', tabs: ['GENERAL', 'USER SETUP', 'BUS SETUP', 'WORD CLOCK', 'MIDI/GPI', 'DATE/TIME', 'NETWORK', 'PY Slot', 'DM7 CONTROL SETUP'], page: 93 },
  iodevice: { title: 'I/O DEVICE', tabs: ['DANTE SETUP', 'DANTE I/O DEVICE', 'CONSOLE I/O', 'DANTE PATCH'], page: 169 },
  recorder: { title: 'RECORDER', tabs: ['RECORDER'], page: 201 },
  liverec: { title: 'LIVE REC', tabs: ['LIVE REC', 'DAW REMOTE'], page: 207 },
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
export const OUTPUT_PORTS: readonly string[] = [...Array.from({ length: 16 }, (_, k) => `OMNI OUT ${k + 1}`), 'AES/EBU OUT 1/2', 'AES/EBU OUT 3/4']

export function screenOf(s: Dm7State): ScreenId | null {
  return s.ui.screen in SCREENS ? (s.ui.screen as ScreenId) : null
}

export function openScreen(d: Draft<Dm7State>, id: ScreenId): void {
  Object.assign(d.ui, { screen: id, tab: 0, menu: false, top: 0, pick: -1 })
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

const listLength = (s: Dm7State) => (s.ui.tab === PATCH_TAB.outputPort ? OUTPUT_PORTS.length : CHANNELS)

/** Scrolls the list by `n` rows. */
export function scrollPatch(d: Draft<Dm7State>, n: number): void {
  d.ui.top = Math.max(0, Math.min(Math.max(0, listLength(d as Dm7State) - ROWS), d.ui.top + n))
}

export interface PatchRow {
  ch: number
  id: string
  name: string
  inputA: string
}

/** The Input Ch list from its first shown row (`units`: Rio UNIT IDs on the Dante network). */
export function patchRows(s: Dm7State, units: readonly number[]): PatchRow[] {
  return Array.from({ length: Math.min(ROWS, CHANNELS - s.ui.top) }, (_, k) => {
    const ch = s.ui.top + k
    return { ch, id: `CH ${ch + 1}`, name: s.channels[ch].name, inputA: patchLabel(ch, units, s.patch.inputs[ch]) }
  })
}

export function outputRows(s: Dm7State): { port: number; id: string; source: string }[] {
  const top = Math.min(s.ui.top, OUTPUT_PORTS.length - 1)
  return OUTPUT_PORTS.slice(top, top + ROWS).map((id, k) => ({ port: top + k, id, source: outputLabel(s.patch.outputs[top + k]) }))
}

/** Opens the patch selection window for a row (a channel, or an output port on Output Port). */
export function openPick(d: Draft<Dm7State>, row: number): void {
  d.ui.pick = row
}

export function pickCategory(d: Draft<Dm7State>, cat: string): void {
  if (INPUT_CATEGORIES.some((c) => c.name === cat)) d.ui.pickCat = cat
}

export function setSeq(d: Draft<Dm7State>, n: number): void {
  d.ui.seq = Math.max(1, Math.min(CHANNELS, Math.round(n)))
}

const outputTab = (s: Dm7State) => s.ui.tab === PATCH_TAB.outputPort

/** The ports the open selection window offers: 'OMNI 1'… of its category, or the output sources. */
export function PICK_PORTS(s: Dm7State): string[] {
  if (outputTab(s)) return [...OUTPUT_SOURCES]
  const cat = INPUT_CATEGORIES.find((c) => c.name === s.ui.pickCat) ?? INPUT_CATEGORIES[0]
  return Array.from({ length: cat.count }, (_, k) => `${cat.name} ${k + 1}`)
}

/** A port pressed in the selection window: patched (with Sequential Patch), window shut. */
export function pickPort(d: Draft<Dm7State>, src: string): void {
  const row = d.ui.pick
  if (row < 0) return
  if (outputTab(d as Dm7State)) {
    if (row < d.patch.outputs.length && OUTPUT_SOURCES.includes(src)) d.patch.outputs[row] = src
  } else {
    patchInputs(d.patch.inputs, row, src, d.ui.seq)
  }
  d.ui.pick = -1
}

/** Clear Patch: the row is left without a source. */
export function clearPatch(d: Draft<Dm7State>): void {
  pickPort(d, outputTab(d as Dm7State) ? 'off' : 'NONE')
}
