// SETUP › SAVE/LOAD (OM p.344-352) and CSV FILE EXPORT/IMPORT (p.352-353). The USB flash drive is the computer, as on the
// DM7's USB1: SAVE writes a .PM7ALL (ALL) or .PM7PART (SCENE) and audiovibe's JSON file beside it (docs/mikser-dosyasi.md), LOAD
// opens either. Yamaha does not publish the .PM7ALL layout, so the one written here is this site's own (a JSON header naming it,
// then the console's settings): a real CSD-R7 will not open it, and a real console's file is refused. The model only asks for a
// file (`ui.file`, a counter and the request, as the recorder's `recorder.cmd`); live.ts writes and reads it.

import type { Draft } from 'immer'
import { readMixerState, writeMixerFile } from '@audiovibe/device-kit'
import { COLOR_NAMES, parsePm7State, VERSION, type Pm7State } from './state'

type S = Pm7State | Draft<Pm7State>
type D = Draft<Pm7State>

export const FILE_FORMAT = 'audiovibe-pm7all'
export const NAME_MAX = 16
export const COMMENT_MAX = 32
/** The tabs of SAVE SELECT (OM p.345-347). */
export const SAVE_TABS = ['ALL', 'SCENE', 'INPUT/OUTPUT', 'PLUG-IN/GEQ', 'OVERLAY', 'NAME/ASSIGN', 'SETUP']
export const SAVABLE = SAVE_TABS
/** The libraries each tab of a .PM7PART holds (OM p.345-347: IN/OUT EQ and DYN; plug-ins and GEQ; overlay; names and assigns; user setup). */
export const TAB_LIBS: Record<string, string[]> = { 'INPUT/OUTPUT': ['eq', 'dyn'], 'PLUG-IN/GEQ': ['plug', 'geq', 'peq'], OVERLAY: ['overlay'], 'NAME/ASSIGN': ['name-ch', 'name-mix', 'name-mtx', 'dca', 'mute'], SETUP: ['setup'] }
/** What a tab's file holds, for the data field. */
export function tabContents(s: S, tab: string): string {
  if (tab === 'ALL') return 'All data'
  if (tab === 'SCENE') return `${s.scenes.length} scenes`
  const libs = (TAB_LIBS[tab] ?? []).map((k) => `${k.toUpperCase()} ${s.libs[k]?.length ?? 0}`)
  return [...libs, ...(tab === 'SETUP' ? ['MONITOR', 'MIDI PGM', 'MIDI CTL'] : [])].join('  ')
}
/** What is on the drive: files saved or loaded in this console. */
export interface UsbFile { name: string; comment: string; type: string; stamp: string; lock: boolean }

/** What a settings file keeps: everything but the screens and the network the console found. */
function settingsOf(s: Pm7State): Partial<Pm7State> {
  const { ui: _ui, online: _o, racks: _r, usbFiles: _f, log: _l, ...rest } = s
  return rest
}
/** The bytes of a .PM7ALL (ALL) or .PM7PART (SCENE: the scene memories). */
export function encodeFile(s: Pm7State, type: string, comment: string): string {
  const libs = TAB_LIBS[type]
  const data = type === 'SCENE' ? { scenes: s.scenes } : libs ? { libs: Object.fromEntries(libs.map((k) => [k, s.libs[k] ?? []])), ...(type === 'SETUP' ? { monitor: s.monitor, setup: { ...s.setup, pc: s.setup.pc, cc: s.setup.cc } } : {}) } : settingsOf(s)
  return JSON.stringify({ format: FILE_FORMAT, version: 1, model: 'CSD-R7', type, comment: comment.slice(0, COMMENT_MAX), data })
}
/** audiovibe's PM7 JSON file, saved beside the .PM7ALL. */
export const encodeJson = (s: Pm7State, now = new Date()) => writeMixerFile('pm7', settingsOf(s), now)

/** A file read back: its type ('ALL', 'SCENE') and settings, or null when it is not this site's (a real console's included). */
export function decodeFile(text: string): { type: string; comment: string; data: Partial<Pm7State> } | null {
  try {
    const f = JSON.parse(text) as { format?: unknown; type?: unknown; comment?: unknown; data?: unknown }
    if (f.format === FILE_FORMAT && f.data && typeof f.data === 'object') return { type: typeof f.type === 'string' && SAVE_TABS.includes(f.type) ? f.type : 'ALL', comment: typeof f.comment === 'string' ? f.comment : '', data: f.data as Partial<Pm7State> }
    const state = readMixerState(f, 'pm7') as Partial<Pm7State> | null
    return state && state.version === VERSION ? { type: 'ALL', comment: '', data: state } : null
  } catch {
    return null
  }
}
/** A file name the console takes: 16 characters, and its extension. */
export const fileName = (name: string, type: string) => `${name.replace(/[^\w-]/g, '_').slice(0, NAME_MAX) || 'PM7'}.${type === 'ALL' ? 'PM7ALL' : 'PM7PART'}`

/** A loaded file into the console: ALL replaces the settings (the screens, the network and the drive stay), SCENE the scene memories. */
export function loadInto(d: D, file: { type: string; data: Partial<Pm7State> }): void {
  const keep = { ui: d.ui, online: d.online, racks: d.racks, usbFiles: d.usbFiles, log: d.log }
  if (file.type === 'SCENE') {
    d.scenes = parsePm7State({ ...settingsOf(d as Pm7State), scenes: file.data.scenes ?? [] }).scenes
    return
  }
  const libs = TAB_LIBS[file.type]
  if (libs) {
    const back = parsePm7State({ ...settingsOf(d as Pm7State), libs: { ...(d as Pm7State).libs, ...file.data.libs }, ...(file.type === 'SETUP' ? { monitor: file.data.monitor ?? d.monitor, setup: { ...d.setup, pc: file.data.setup?.pc ?? d.setup.pc, cc: file.data.setup?.cc ?? d.setup.cc } } : {}) })
    for (const k of libs) d.libs[k] = back.libs[k]
    if (file.type === 'SETUP') { d.monitor = back.monitor; d.setup.pc = back.setup.pc; d.setup.cc = back.setup.cc }
    return
  }
  const next = parsePm7State({ ...file.data, version: VERSION })
  Object.assign(d, next, keep)
}

// ---- the window: `ui.popup` 'setup/save', SAVE SELECT `ui.sub` 'sl-select', the questions in `ui.over`
const ask = (d: D, what: string) => { d.ui.file = `${(Number.parseInt(d.ui.file) || 0) + 1} ${what}` }
export const askedFile = (cmd: string) => cmd.slice(cmd.indexOf(' ') + 1)
export const stamp = (now = new Date()) => `${now.getFullYear()}.${String(now.getMonth() + 1).padStart(2, '0')}.${String(now.getDate()).padStart(2, '0')} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`

/** Puts a file on the drive's list (saved or loaded), the newest first. */
export function listFile(d: D, f: UsbFile): void {
  d.usbFiles = [f, ...d.usbFiles.filter((x) => x.name !== f.name)].slice(0, 50)
}
export function pressFile(d: D, verb: string, a: string): boolean {
  const u = d.ui.fs
  switch (verb) {
    case 'sl-save': d.ui.sub = 'sl-select'; u.tab = 'ALL'; return true
    case 'sl-tab': if (SAVABLE.includes(a)) u.tab = a; return true
    case 'sl-name': u.name = u.name || `PM7_${String(d.usbFiles.length + 1).padStart(3, '0')}`; d.ui.edit = 'file|name'; d.ui.kbd.caret = u.name.length; return true
    case 'sl-comment': d.ui.edit = 'file|comment'; d.ui.kbd.caret = u.comment.length; return true
    case 'sl-write': {
      if (!u.name.trim()) return true
      const name = fileName(u.name, u.tab)
      if (a !== 'ok' && d.usbFiles.some((x) => x.name === name)) { d.ui.over = `CONFIRMATION|Overwrite ${name}?|sl-write~ok`; return true }
      ask(d, `save|${u.tab}|${u.name}|${u.comment}`)
      listFile(d, { name, comment: u.comment, type: u.tab, stamp: stamp(), lock: false })
      d.ui.sub = d.ui.edit = ''
      return true
    }
    case 'sl-load': ask(d, 'load'); return true
    case 'sl-loaded': if (a === 'ok') ask(d, 'apply'); return true
    case 'sl-row': u.row = Number(a); return true
    case 'sl-lock': { const f = d.usbFiles[Number(a)]; if (f) f.lock = !f.lock; return true }
    case 'sl-delete': {
      const f = d.usbFiles[u.row]
      if (!f || f.lock) return true
      if (a !== 'ok') { d.ui.over = `CONFIRMATION|Delete ${f.name}?|sl-delete~ok`; return true }
      d.usbFiles.splice(u.row, 1)
      u.row = Math.min(u.row, d.usbFiles.length - 1)
      return true
    }
    case 'sl-sort': u.sort = u.sort === a ? `-${a}` : a; return true
    case 'csv-export': if (a === 'ok') ask(d, 'csv-export'); else d.ui.over = 'CONFIRMATION|Export the CSV files?|csv-export~ok'; return true
    case 'csv-import': if (a === 'ok') ask(d, 'csv-import'); else d.ui.over = 'CONFIRMATION|Import a CSV file?|csv-import~ok'; return true
  }
  return false
}
/** The drive's list as the window shows it, by the heading touched last. */
export function sortedFiles(s: S): (UsbFile & { at: number })[] {
  const key = s.ui.fs.sort.replace('-', '') as keyof UsbFile
  const down = s.ui.fs.sort.startsWith('-')
  return s.usbFiles.map((f, at) => ({ ...f, at })).sort((a, b) => (key in a ? String(a[key]).localeCompare(String(b[key])) * (down ? -1 : 1) : 0))
}

// ---- CSV (OM p.352): channel names, colours and icons, and the input patch. TODO(verify) the columns of Yamaha's Data List.
const csvCell = (v: string) => (/[",\n]/.test(v) ? `"${v.replaceAll('"', '""')}"` : v)
const row = (cells: (string | number)[]) => cells.map((c) => csvCell(String(c))).join(',')
export function csvFiles(s: S): [string, string][] {
  const names = (list: { name: string; color: string; icon: string }[], tag: string) => [row(['No', 'Name', 'Color', 'Icon']), ...list.map((x, i) => row([`${tag}${i + 1}`, x.name, x.color, x.icon]))].join('\n')
  return [
    ['InName.csv', names(s.channels, 'CH')],
    ['MixName.csv', names(s.mixes, 'MIX')],
    ['MtxName.csv', names(s.matrices, 'MTRX')],
    ['StName.csv', names(s.stereos, 'ST')],
    ['MuteDCAName.csv', [row(['No', 'Name', 'Color', 'Icon']), ...s.dcas.map((x, i) => row([`DCA${i + 1}`, x.name, x.color, x.icon])), ...s.muteNames.map((n, i) => row([`MUTE${i + 1}`, n, '', '']))].join('\n')],
    ['InPatch.csv', [row(['No', 'INPUT A', 'INPUT B', 'A/B']), ...s.patch.inputs.map((p, i) => row([`CH${i + 1}`, p, s.patch.inputsB[i], s.patch.useB[i] ? 'B' : 'A']))].join('\n')],
  ]
}
function parseCsv(text: string): string[][] {
  const out: string[][] = []
  let cell = ''; let line: string[] = []; let quoted = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (quoted) { if (c === '"' && text[i + 1] === '"') { cell += '"'; i++ } else if (c === '"') quoted = false; else cell += c; continue }
    if (c === '"') quoted = true
    else if (c === ',') { line.push(cell); cell = '' } else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; line.push(cell); out.push(line); line = []; cell = '' } else cell += c
  }
  if (cell || line.length) { line.push(cell); out.push(line) }
  return out
}
const PORT = /^(|OMNI \d+|AES \d+|DANTE \d+|RPIO \d+|USB [12])$/
/** One of the CSV files read back into the console; false when it is none of them. */
export function importCsv(d: D, name: string, text: string): boolean {
  const rows = parseCsv(text).slice(1).filter((r) => r.length > 1)
  const put = (list: { name: string; color: string; icon: string }[], tag: string) => {
    for (const [no, n, color, icon] of rows) {
      const i = Number(no.replace(tag, '')) - 1
      const x = list[i]
      if (!x || !no.startsWith(tag)) continue
      x.name = n.slice(0, 8)
      if ((COLOR_NAMES as readonly string[]).includes(color)) x.color = color
      if (icon) x.icon = icon
    }
  }
  const base = name.replace(/^.*[\\/]/, '').replace(/\s*\(\d+\)(?=\.csv$)/i, '').toLowerCase()
  if (base === 'inname.csv') put(d.channels, 'CH')
  else if (base === 'mixname.csv') put(d.mixes, 'MIX')
  else if (base === 'mtxname.csv') put(d.matrices, 'MTRX')
  else if (base === 'stname.csv') put(d.stereos, 'ST')
  else if (base === 'mutedcaname.csv') {
    put(d.dcas, 'DCA')
    for (const [no, n] of rows) { const i = Number(no.replace('MUTE', '')) - 1; if (no.startsWith('MUTE') && i >= 0 && i < d.muteNames.length) d.muteNames[i] = n.slice(0, 8) }
  } else if (base === 'inpatch.csv') {
    for (const [no, a = '', b = '', ab = 'A'] of rows) {
      const i = Number(no.replace('CH', '')) - 1
      if (!no.startsWith('CH') || i < 0 || i >= d.patch.inputs.length || !PORT.test(a) || !PORT.test(b)) continue
      d.patch.inputs[i] = a
      d.patch.inputsB[i] = b
      d.patch.useB[i] = ab === 'B'
    }
  } else return false
  return true
}
