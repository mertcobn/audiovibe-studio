// SETUP › SAVE/LOAD (OM p.344-352); the CSV files are in csv.ts. The USB flash drive is the computer, as on the
// DM7's USB1, and what is saved stays in the browser too (live.ts), in the project's folders of the window: SAVE writes a .PM7ALL (ALL) or .PM7PART (SCENE and the rest) and audiovibe's JSON file beside it (docs/mikser-dosyasi.md), LOAD
// opens either. Yamaha does not publish the .PM7ALL layout, so the one written here is this site's own (a JSON header naming it,
// then the console's settings): a real CSD-R7 will not open it, and a real console's file is refused. The model only asks for a
// file (`ui.file`, a counter and the request, as the recorder's `recorder.cmd`); live.ts writes and reads it.

import type { Draft } from 'immer'
import { readMixerState, writeMixerFile } from '@audiovibe/device-kit'
import { LIB_MAX, LIB_NUMBERS, libUsage } from './library'
import { lin, type Param } from './params'
import { parsePm7State, SCENES_MAX, VERSION, type LibItem, type Pm7State } from './state'

type S = Pm7State | Draft<Pm7State>
type D = Draft<Pm7State>

export const FILE_FORMAT = 'audiovibe-pm7all'
export const NAME_MAX = 16
export const COMMENT_MAX = 32
/** The tabs of SAVE SELECT and LOAD SELECT (OM p.345-349, online manual p.871, p.878). */
export const SAVE_TABS = ['ALL', 'SCENE', 'INPUT/OUTPUT', 'PLUG-IN/GEQ', 'NAME/ASSIGN', 'OVERLAY', 'SETUP']
/** The data buttons of a tab, each a file type of its own: its libraries here (`of`: only those presets), or the settings it holds. Without either the data is not on this console. */
export interface FileData { label: string[]; type: string; libs?: string[]; of?: string; set?: 'monitor' | 'pc' | 'cc' }
export const TAB_DATA: Record<string, FileData[]> = {
  'INPUT/OUTPUT': [{ label: ['INPUT', 'CH LIB'], type: 'IN CH', libs: ['ch-in'] }, { label: ['OUTPUT', 'CH LIB'], type: 'OUT CH', libs: ['ch-out'] }, { label: ['INPUT', 'EQ LIB'], type: 'IN EQ', libs: ['eq'], of: 'INPUT' }, { label: ['OUTPUT', 'EQ LIB'], type: 'OUT EQ', libs: ['eq'], of: 'OUTPUT' }, { label: ['DYN', 'LIB'], type: 'DYNA', libs: ['dyn'] }],
  'PLUG-IN/GEQ': [{ label: ['PLUG-IN', 'LIB'], type: 'PLUG-IN', libs: ['plug'] }, { label: ['GEQ', 'LIB'], type: 'GEQ', libs: ['geq', 'peq'] }],
  'NAME/ASSIGN': [{ label: ['INPUT', 'NAMELIB'], type: 'IN NAM', libs: ['name-ch'] }, { label: ['MIX/ST', 'NAMELIB'], type: 'MX NAM', libs: ['name-mix'] }, { label: ['MTRX', 'NAMELIB'], type: 'MT NAM', libs: ['name-mtx'] }, { label: ['DCA', 'ASGNLIB'], type: 'DCA NM', libs: ['dca'] }, { label: ['MUTE', 'ASGNLIB'], type: 'MUT NM', libs: ['mute'] }],
  OVERLAY: [{ label: ['OVERLAY', 'LIB'], type: 'OVERLAY', libs: ['overlay'] }],
  SETUP: [{ label: ['USER', 'SET LIB'], type: 'U SET', libs: ['setup'] }, { label: ['MONITOR', 'SETUP'], type: 'MONITOR', set: 'monitor' }, { label: ['MIDI', 'PGM'], type: 'PGM', set: 'pc' }, { label: ['MIDI', 'CTL'], type: 'CTL', set: 'cc' }],
}
/** The library of one plug-in is a file type too (OM p.345-346). */
export const PLUG_CODES: Record<string, string> = {
  'REV-X': 'P REVX', VSS4HD: 'P VSS4', NonLin2: 'P NL2', Reverb: 'P REV', 'Stereo Reverb': 'P STRV', 'Early Ref.': 'P ER', 'Gate Reverb': 'P GTRV', 'Mono Delay': 'P MNDL', 'Stereo Delay': 'P STDL', 'Mod.Delay': 'P MDDL', 'Delay LCR': 'P DLCR', Echo: 'P ECHO', 'Analog Delay': 'P ADLY', Chorus: 'P CHOR', Flange: 'P FLNG', Symphonic: 'P SYMP', 'Dyna.Flange': 'P DYFL', 'Dyna.Phaser': 'P DYPH', Phaser: 'P PHAS',
  Max100: 'P M100', 'Dual Phaser': 'P DUPH', 'Vintage Phaser': 'P VPHS', 'HQ.Pitch': 'P HQPT', 'Dual Pitch': 'P DPT', 'H3000 Live': 'P H3KL', Tremolo: 'P TRML', 'Auto Pan': 'P APAN', Rotary: 'P ROTR', 'Ring Mod.': 'P RMOD', 'Mod.Filter': 'P MFIL', 'Dyna.Filter': 'P DFIL', RupertEQ773: 'P Q773', RupertEQ810: 'P Q810', Portico5033: 'P5033', 'EQ-1A': 'P EQ1', Equalizer601: 'P 601', DynamicEQ: 'P DEQ', DynamicEQ4: 'P DEQ4',
  RupertComp754: 'P C754', RupertComp830: 'P C830', Portico5043: 'P5043', Portico5045: 'P5045', U76: 'P U76', 'Opt-2A': 'P OP2', Comp276: 'P 276', BussComp369: 'P BCP', MBC4: 'P MBC4', Distortion: 'P DIST', 'Amp Simulate': 'P ASIM', OpenDeck: 'P OPDK',
}
const plugOf = (type: string) => Object.keys(PLUG_CODES).find((k) => PLUG_CODES[k] === type)
/** What a file type holds. */
export function dataOf(type: string): FileData | undefined {
  const plug = plugOf(type)
  return plug ? { label: [plug], type, libs: ['plug'], of: plug } : Object.values(TAB_DATA).flat().find((x) => x.type === type)
}
export const tabOf = (type: string): string => (SAVE_TABS.includes(type) ? type : plugOf(type) ? 'PLUG-IN/GEQ' : SAVE_TABS.find((t) => TAB_DATA[t]?.some((x) => x.type === type)) ?? 'ALL')
type Libs = Record<string, LibItem[]>
/** The presets of a kind of data, with the library each is in. */
export const presets = (libs: Partial<Libs> | undefined, x: FileData): { lib: string; item: LibItem }[] =>
  (x.libs ?? []).flatMap((lib) => (libs?.[lib] ?? []).filter((item) => !x.of || item.type === x.of).map((item) => ({ lib, item })))
/** What is on the drive: files saved or loaded in this console, and its directories (type DIR). `dir`: the directory it is in, '' the top one, 'SHOWS/DAY1'. */
export interface UsbFile { name: string; comment: string; type: string; stamp: string; lock: boolean; dir: string }
export const DIR = '[DIR]'
export const FILES_MAX = 200
/** Where a file is: 'SHOWS/DAY1/A.PM7ALL'. */
export const pathOf = (f: { dir: string; name: string }) => (f.dir ? `${f.dir}/${f.name}` : f.name)
const named = (s: S, name: string) => s.usbFiles.find((x) => x.dir === s.ui.fs.dir && x.name.toLowerCase() === name.toLowerCase())
const extOf = (name: string) => /\.\w+$/.exec(name)?.[0] ?? ''

/** What a settings file keeps: everything but the screens and the network the console found. */
function settingsOf(s: Pm7State): Partial<Pm7State> {
  const { ui: _ui, online: _o, racks: _r, usbFiles: _f, log: _l, ...rest } = s
  return rest
}
/** The bytes of a .PM7ALL (ALL) or .PM7PART (the scene memories, or one kind of data). */
export function encodeFile(s: Pm7State, type: string, comment: string): string {
  const x = type === 'ALL' || type === 'SCENE' ? undefined : dataOf(type)
  const libs: Libs = {}
  if (x) for (const { lib, item } of presets(s.libs, x)) (libs[lib] ??= []).push(item)
  const data = type === 'SCENE' ? { scenes: s.scenes } : x ? { ...(x.libs ? { libs } : {}), ...(x.set === 'monitor' ? { monitor: s.monitor } : x.set ? { setup: { [x.set]: s.setup[x.set] } } : {}) } : settingsOf(s)
  return JSON.stringify({ format: FILE_FORMAT, version: 1, model: 'CSD-R7', type: x || type === 'SCENE' ? type : 'ALL', comment: comment.slice(0, COMMENT_MAX), data })
}
/** audiovibe's PM7 JSON file, saved beside the .PM7ALL. */
export const encodeJson = (s: Pm7State, now = new Date()) => writeMixerFile('pm7', settingsOf(s), now)

/** A file read back: its type ('ALL', 'SCENE') and settings, or null when it is not this site's (a real console's included). */
export function decodeFile(text: string): { type: string; comment: string; data: Partial<Pm7State> } | null {
  try {
    const f = JSON.parse(text) as { format?: unknown; type?: unknown; comment?: unknown; data?: unknown }
    if (f.format === FILE_FORMAT && f.data && typeof f.data === 'object') return { type: typeof f.type === 'string' && (SAVE_TABS.includes(f.type) || dataOf(f.type)) ? f.type : 'ALL', comment: typeof f.comment === 'string' ? f.comment : '', data: f.data as Partial<Pm7State> }
    const state = readMixerState(f, 'pm7') as Partial<Pm7State> | null
    return state && state.version === VERSION ? { type: 'ALL', comment: '', data: state } : null
  } catch {
    return null
  }
}
/** A file name the console takes: 16 characters, and its extension. */
export const fileName = (name: string, type: string) => `${name.replace(/[^\w-]/g, '_').slice(0, NAME_MAX) || 'PM7'}.${type === 'ALL' ? 'PM7ALL' : 'PM7PART'}`

export interface FileContents { type: string; comment: string; data: Partial<Pm7State> }
/** A whole .PM7ALL into the console: its settings are replaced; the screens, the network and the drive stay. */
export function loadInto(d: D, file: Pick<FileContents, 'data'>): void {
  const keep = { ui: d.ui, online: d.online, racks: d.racks, usbFiles: d.usbFiles, log: d.log }
  Object.assign(d, parsePm7State({ ...file.data, version: VERSION }), keep)
}

// ---- LOAD SELECT (OM p.349-351, online manual p.878-880): `ui.fs.load` lists what is in the file, live.ts holds the file itself.
export interface Source { no: number; title: string }
/** The open file: its name and type, and by kind of data ('SCENE', 'IN EQ', 'P REVX'…) what it has to load. */
export interface LoadFile { name: string; type: string; has: Record<string, Source[]> }
const bare = (x: { no: number; title: string }): Source => ({ no: x.no, title: x.title })
const SCENE_STEP = 100
/** What a console or a file holds of each kind; a setting with no list is there as an empty one. */
export function contents(data: Partial<Pm7State>): Record<string, Source[]> {
  const out: Record<string, Source[]> = {}
  if (data.scenes?.length) out.SCENE = data.scenes.map((x) => ({ no: x.num, title: x.title }))
  const plugs = Object.keys(PLUG_CODES).map((k) => dataOf(PLUG_CODES[k])!)
  for (const x of [...Object.values(TAB_DATA).flat().filter((v) => v.type !== 'PLUG-IN'), ...plugs]) {
    const list = presets(data.libs as Libs | undefined, x)
    if (list.length) out[x.type] = list.map(({ item }) => bare(item))
    else if (x.set === 'monitor' ? data.monitor : x.set ? data.setup?.[x.set] : false) out[x.type] = []
  }
  return out
}
export function openLoad(d: D, name: string, file: FileContents): void {
  const u = d.ui.fs
  u.load = { name, type: file.type, has: contents(file.data) }
  u.tab = tabOf(file.type)
  u.data = dataOf(file.type)?.type ?? ''
  u.multi = u.direct = false
  d.ui.sub = 'sl-pick'
  firstData(d)
}
/** The tabs of LOAD SELECT the open file has something for. */
export const loadTabs = (s: S): string[] => {
  const f = s.ui.fs.load
  return f ? SAVE_TABS.filter((t) => (t === 'ALL' ? f.type === 'ALL' : Object.keys(f.has).some((k) => tabOf(k) === t))) : []
}
/** The plug-ins with presets: on the console (SAVE SELECT) or in the open file. */
export const plugList = (s: S): string[] => { const has = s.ui.sub === 'sl-pick' ? s.ui.fs.load?.has ?? {} : contents({ libs: s.libs } as Partial<Pm7State>); return Object.keys(PLUG_CODES).filter((k) => has[PLUG_CODES[k]]) }
/** The first kind of data of the tab that is there, unless one is chosen. */
function firstData(d: D): void {
  const u = d.ui.fs
  const has = d.ui.sub === 'sl-pick' ? u.load?.has ?? {} : contents(d as Pm7State)
  const all = u.tab === 'SCENE' ? ['SCENE'] : (TAB_DATA[u.tab] ?? []).flatMap((x) => (x.type === 'PLUG-IN' ? plugList(d).map((k) => PLUG_CODES[k]) : [x.type]))
  if (u.tab === 'ALL') u.data = ''
  else if (!all.includes(u.data) || !has[u.data]) u.data = all.find((k) => has[k]) ?? all[0] ?? TAB_DATA[u.tab]?.[0].type ?? ''
  chooseSource(d, 0)
  u.checks = []
}
/** SOURCE (FILE): what the open file has of the chosen data. */
export const sources = (s: S): Source[] => s.ui.fs.load?.has[s.ui.fs.data] ?? []
/** The highest number data can be loaded to (MAX No.). */
export const loadMax = (s: S) => (s.ui.fs.data === 'SCENE' ? 99_999 : LIB_NUMBERS)
/** What the console has of the chosen data. */
export const here = (s: S): Source[] => contents({ scenes: s.scenes, libs: s.libs } as Partial<Pm7State>)[s.ui.fs.data] ?? []
/** DESTINATION (CONSOLE): what is stored there, and the number chosen. */
export const targets = (s: S): Source[] => { const list = here(s); return [...list, ...(list.some((x) => x.no === s.ui.fs.to) || !sources(s).length ? [] : [{ no: s.ui.fs.to, title: '' }])].sort((a, b) => a.no - b.no) }
function chooseSource(d: D, i: number): void {
  const list = sources(d)
  d.ui.fs.src = Math.max(0, Math.min(list.length - 1, i))
  // its own number first. TODO(verify) which one the console offers
  d.ui.fs.to = list[d.ui.fs.src]?.no ?? 1
}
/** The items to be loaded and the number each goes to: the first to the chosen one, the others as far from it as in the file. */
export function picked(s: S): { from: number; to: number }[] {
  const u = s.ui.fs
  const list = sources(s)
  const take = u.multi ? list.filter((_, i) => u.checks.includes(i)) : list.slice(u.src, u.src + 1)
  return take.map((x) => ({ from: x.no, to: x.no - take[0].no + u.to })).filter((x) => x.to <= loadMax(s))
}
export const overwritten = (s: S) => { const list = here(s); return picked(s).filter((x) => list.some((y) => y.no === x.to)).length }
/** [LOAD] is there with the whole file, or with something chosen. */
export const canLoad = (s: S) => { const f = s.ui.fs.load; return !!f && (s.ui.fs.tab === 'ALL' ? f.type === 'ALL' : dataOf(s.ui.fs.data)?.set ? !!f.has[s.ui.fs.data] : picked(s).length > 0) }
/** What LOAD SELECT has chosen, out of the file into the console. */
export function loadPicked(d: D, file: FileContents): void {
  const { tab, data } = d.ui.fs
  if (tab === 'ALL') return loadInto(d, file)
  const x = dataOf(data)
  // the parts of a file are repaired as a saved console is
  const from = parsePm7State({ ...settingsOf(d as Pm7State), scenes: file.data.scenes ?? [], libs: { ...file.data.libs }, monitor: file.data.monitor ?? d.monitor, setup: { ...d.setup, pc: file.data.setup?.pc ?? d.setup.pc, cc: file.data.setup?.cc ?? d.setup.cc } })
  const moves = picked(d)
  if (data === 'SCENE') {
    const add = moves.flatMap((m) => from.scenes.filter((q) => q.num === m.from).map((q) => ({ ...q, num: m.to })))
    d.scenes = [...d.scenes.filter((q) => !add.some((y) => y.num === q.num)), ...add].sort((a, b) => a.num - b.num).slice(0, SCENES_MAX)
  } else if (x?.set === 'monitor') d.monitor = from.monitor
  else if (x?.set) Object.assign(d.setup, { [x.set]: from.setup[x.set] })
  else if (x) {
    for (const { lib, item } of presets(from.libs, x)) {
      const to = moves.find((m) => m.from === item.no)?.to
      if (to === undefined) continue
      const was = d.libs[lib].findIndex((q) => q.no === to)
      if (was >= 0) d.libs[lib][was] = { ...item, no: to }
      else if (libUsage(d) < LIB_MAX) d.libs[lib].push({ ...item, no: to })
    }
    for (const lib of x.libs ?? []) d.libs[lib].sort((a, b) => a.no - b.no)
  }
}

// ---- the windows: `ui.popup` 'setup/save' and 'setup/csv', SAVE SELECT `ui.sub` 'sl-select', its file name 'sl-name', LOAD SELECT 'sl-pick', the questions in `ui.over`
const ask = (d: D, what: string) => { d.ui.file = `${(Number.parseInt(d.ui.file) || 0) + 1} ${what}` }
export const askedFile = (cmd: string) => cmd.slice(cmd.indexOf(' ') + 1)
const two = (n: number) => String(n).padStart(2, '0')
/** 'YYYY.MM.DD hh:mm:ss', which sorts as it stands. */
export const stamp = (now = new Date()) => `${now.getFullYear()}.${two(now.getMonth() + 1)}.${two(now.getDate())} ${two(now.getHours())}:${two(now.getMinutes())}:${two(now.getSeconds())}`
/** As the list shows it, on two lines (online manual p.870). */
export const stampLines = (v: string): string[] => { const m = /^(\d+)\.(\d+)\.(\d+) (\d+):(\d+)(?::(\d+))?/.exec(v); return m ? [`${m[2]} / ${m[3]} / ${m[1]}`, `${m[4]} : ${m[5]} : ${m[6] ?? '00'}`] : [v] }

/** Puts a file on the drive's list (saved or loaded), in the open directory, the newest first and chosen. */
export function listFile(d: D, f: Omit<UsbFile, 'dir'>): void {
  const { dir } = d.ui.fs
  d.usbFiles = [{ ...f, dir }, ...d.usbFiles.filter((x) => x.dir !== dir || x.name !== f.name)]
  // a full drive loses its oldest file, never a directory
  if (d.usbFiles.length > FILES_MAX) { const old = d.usbFiles.reduce((at, x, i) => (x.type !== DIR && !x.lock ? i : at), -1); d.usbFiles.splice(old > 0 ? old : FILES_MAX, 1) }
  d.ui.fs.row = 0
}
/** The text the keyboard of the save window writes into. */
export const fileText = (s: S) => (NAMING[s.ui.sub] ? { get: () => s.ui.fs.text, set: (v: string) => { s.ui.fs.text = v }, max: s.ui.sub === 'sl-comment' ? COMMENT_MAX : NAME_MAX } : saveText(s))
const saveText = (s: S) => ({ get: () => (s.ui.fs.field === 'comment' ? s.ui.fs.comment : s.ui.fs.name), set: (v: string) => { if (s.ui.fs.field === 'comment') s.ui.fs.comment = v; else s.ui.fs.name = v }, max: s.ui.fs.field === 'comment' ? COMMENT_MAX : NAME_MAX })
/** The keyboard windows of the list, with the name of their button (OM p.351-352). */
export const NAMING: Record<string, { title: string; label: string; ok: string }> = {
  'sl-mkdir': { title: 'MAKE DIR', label: 'DIRECTORY NAME', ok: 'MAKE' }, 'sl-paste': { title: 'PASTE', label: 'FILE NAME', ok: 'PASTE' },
  'sl-rename': { title: 'FILE NAME EDIT', label: 'FILE NAME', ok: 'RENAME' }, 'sl-comment': { title: 'COMMENT EDIT', label: 'COMMENT', ok: 'SET' },
}
const openNaming = (d: D, sub: string, text: string) => { d.ui.sub = sub; d.ui.fs.text = text; d.ui.kbd.caret = text.length }
const cleanName = (v: string) => v.trim().replace(/[^\w .-]/g, '_').slice(0, NAME_MAX)
/** What MAKE, PASTE, RENAME or SET does; a name that is there already is refused (OM p.351-352). */
function putName(d: D): void {
  const u = d.ui.fs
  const f = chosenFile(d)
  const what = d.ui.sub
  const name = cleanName(u.text)
  if (what === 'sl-comment') { if (f && !f.lock) d.usbFiles[f.at].comment = u.text.slice(0, COMMENT_MAX); d.ui.sub = ''; return }
  if (!name || (what !== 'sl-mkdir' && what !== 'sl-paste' && (!f || f.lock))) return
  const full = what === 'sl-mkdir' ? name : name + extOf(what === 'sl-paste' ? u.clip!.name : f!.name)
  const there = named(d, full)
  if (there && !(what === 'sl-rename' && there === d.usbFiles[f!.at])) { d.ui.over = `ERROR|${full} already exists.|`; return }
  if (what === 'sl-mkdir') listFile(d, { name: full, comment: '', type: DIR, stamp: stamp(), lock: false })
  else if (what === 'sl-paste') { listFile(d, { ...u.clip!, name: full, stamp: stamp(), lock: false }); ask(d, `paste|${pathOf(d.usbFiles[0])}`) }
  else if (full !== f!.name) { const was = pathOf(f!); d.usbFiles[f!.at].name = full; ask(d, `move|${was}|${pathOf(d.usbFiles[f!.at])}`) }
  d.ui.sub = ''
}

/** The type of the file SAVE would write, '' when there is nothing of it to save. */
export const saveType = (s: S): string => { const { tab, data } = s.ui.fs; return tab === 'ALL' ? 'ALL' : contents(s as Pm7State)[data] ? data : '' }
export function pressFile(d: D, verb: string, a: string): boolean {
  const u = d.ui.fs
  switch (verb) {
    case 'sl-save': d.ui.sub = 'sl-select'; u.tab = 'ALL'; firstData(d); return true
    case 'sl-tab': if (SAVE_TABS.includes(a)) { u.tab = a; firstData(d) } return true
    case 'sl-data': u.data = a === 'PLUG-IN' ? PLUG_CODES[plugList(d)[0]] ?? a : a; u.checks = []; chooseSource(d, 0); return true
    case 'sl-go':
      if (!saveType(d)) return true
      u.name ||= `PM7_${String(d.usbFiles.length + 1).padStart(3, '0')}`
      d.ui.sub = 'sl-name'
      u.field = 'name'
      d.ui.kbd.caret = u.name.length
      return true
    case 'sl-field': u.field = a; d.ui.kbd.caret = fileText(d).get().length; return true
    case 'sl-write': {
      const type = saveType(d)
      if (!u.name.trim() || !type) return true
      const name = fileName(u.name, type)
      const old = named(d, name)
      if (old?.lock) { d.ui.over = `ERROR|${name} is write protected.|`; return true }
      if (a !== 'ok' && old) { d.ui.over = `CONFIRMATION|Overwrite ${name}?|sl-write~ok`; return true }
      ask(d, `save|${type}|${u.name}|${u.comment.replaceAll('|', ' ')}`)
      listFile(d, { name, comment: u.comment, type, stamp: stamp(), lock: false })
      d.ui.sub = ''
      return true
    }
    // the chosen file; one this browser does not have is looked for on the computer
    case 'sl-load': { const f = chosenFile(d); ask(d, f && f.type !== DIR ? `load|${pathOf(f)}` : 'load'); return true }
    // VOLUME NAME: files of the computer come into the open directory
    case 'sl-volume': ask(d, d.ui.popup === 'setup/csv' ? 'bring|csv' : 'bring'); return true
    case 'sl-open': { const f = d.usbFiles[Number(a)]; if (f?.type === DIR) { u.dir = pathOf(f); u.row = -1 } return true }
    case 'sl-up': {
      if (!u.dir) return true
      const from = u.dir
      u.dir = from.includes('/') ? from.slice(0, from.lastIndexOf('/')) : ''
      u.row = d.usbFiles.findIndex((x) => x.type === DIR && pathOf(x) === from)
      return true
    }
    case 'sl-mkdir': openNaming(d, verb, ''); return true
    case 'sl-copy': { const f = chosenFile(d); if (f && f.type !== DIR) { u.clip = { name: f.name, comment: f.comment, type: f.type }; ask(d, `copy|${pathOf(f)}`) } return true }
    case 'sl-paste': if (canPaste(d)) openNaming(d, verb, u.clip!.name.slice(0, -extOf(u.clip!.name).length || undefined)); return true
    case 'sl-rename': { const f = chosenFile(d); if (f && !f.lock && f.type !== DIR) openNaming(d, verb, f.name.slice(0, -extOf(f.name).length || undefined)); return true }
    case 'sl-comment': { const f = chosenFile(d); if (f && !f.lock) openNaming(d, verb, f.comment); return true }
    case 'sl-name-ok': if (NAMING[d.ui.sub]) putName(d); return true
    case 'll-src': chooseSource(d, Number(a)); return true
    case 'll-to': u.to = Number(a) || u.to; return true
    case 'll-check': { const i = Number(a); u.checks = u.checks.includes(i) ? u.checks.filter((x) => x !== i) : [...u.checks, i].sort((x, y) => x - y); u.multi = true; u.to = sources(d)[u.checks[0]]?.no ?? u.to; return true }
    case 'll-multi': u.multi = !u.multi; u.checks = u.multi && sources(d).length ? [u.src] : []; return true
    case 'll-all': u.multi = true; u.checks = sources(d).map((_, i) => i); u.to = sources(d)[0]?.no ?? u.to; return true
    case 'll-clear': u.checks = []; return true
    case 'll-by': u.direct = a === 'direct'; return true
    case 'll-load':
      if (!canLoad(d)) return true
      if (a !== 'ok') { d.ui.over = `CONFIRMATION|Load ${u.load?.name}?\\nThe current ${u.tab === 'ALL' ? 'settings' : 'data'} will be replaced.|ll-load~ok`; return true }
      ask(d, 'apply')
      d.ui.sub = ''
      return true
    case 'sl-row': u.row = Number(a); return true
    case 'sl-lock': { const f = d.usbFiles[Number(a)]; if (f && f.type !== DIR) f.lock = !f.lock; return true }
    case 'sl-delete': {
      const f = chosenFile(d)
      // a directory cannot be deleted (OM p.351)
      if (!f || f.lock || f.type === DIR) return true
      if (a !== 'ok') { d.ui.over = `CONFIRMATION|Delete ${f.name}?|sl-delete~ok`; return true }
      const next = sortedFiles(d)
      const at = next.findIndex((x) => x.at === f.at)
      const to = next[at + 1] ?? next[at - 1]
      d.usbFiles.splice(f.at, 1)
      u.row = to ? d.usbFiles.findIndex((x) => x.dir === u.dir && x.name === to.name) : 0
      ask(d, `drop|${pathOf(f)}`)
      return true
    }
    case 'sl-sort': u.sort = u.sort === a ? `-${a}` : a; return true
    case 'csv-export': if (a === 'ok') ask(d, 'csv-export'); else d.ui.over = 'CONFIRMATION|Export the CSV files?|csv-export~ok'; return true
    case 'csv-import': { const f = chosenFile(d); const one = f && f.type !== DIR ? f : null; if (a === 'ok') ask(d, one ? `csv-import|${pathOf(one)}` : 'csv-import'); else d.ui.over = `CONFIRMATION|Import ${one?.name ?? 'a CSV file'}?|csv-import~ok`; return true }
  }
  return false
}
/** PASTE is there once a file of this window is copied (OM p.351). */
export const canPaste = (s: S) => !!s.ui.fs.clip && (s.ui.fs.clip.type === 'CSV') === (s.ui.popup === 'setup/csv')
/** The open directory as the window shows it, directories first, by the heading touched last. */
export function sortedFiles(s: S): (UsbFile & { at: number })[] {
  const key = s.ui.fs.sort.replace('-', '') as keyof UsbFile
  const down = s.ui.fs.sort.startsWith('-')
  const csv = s.ui.popup === 'setup/csv'
  return s.usbFiles.map((f, at) => ({ ...f, at })).filter((f) => f.dir === s.ui.fs.dir && (f.type === DIR || (f.type === 'CSV') === csv)).sort((a, b) => Number(b.type === DIR) - Number(a.type === DIR) || (key in a ? String(a[key]).localeCompare(String(b[key])) * (down ? -1 : 1) : 0))
}
/** Where the chosen file stands in it. */
export const fileAt = (s: S) => Math.max(0, sortedFiles(s).findIndex((f) => f.at === s.ui.fs.row))

/** The chosen file, in the middle row; its place in `usbFiles` too. */
export const chosenFile = (s: S) => sortedFiles(s)[fileAt(s)] as (UsbFile & { at: number }) | undefined

/** The knobs of these windows: the row of the list, the plug-in, the source and the destination. */
export function fileParam(s: S, name: string): Param | undefined {
  const d = s as D
  const step = (at: number, n: number, set: (i: number) => void) => lin(() => at, (v) => set(Math.round(v)), 0, Math.max(1, n - 1), 1, 0, 'fill', 1)
  switch (name) {
    case 'fl-row': { const list = sortedFiles(s); return step(fileAt(s), list.length, (i) => { const f = list[i]; if (f) d.ui.fs.row = f.at }) }
    case 'fl-plug': { const list = plugList(s); return step(Math.max(0, list.findIndex((k) => PLUG_CODES[k] === s.ui.fs.data)), list.length, (i) => { if (list[i] && tabOf(s.ui.fs.data) === 'PLUG-IN/GEQ' && s.ui.fs.data !== 'GEQ') pressFile(d, 'sl-data', PLUG_CODES[list[i]]) }) }
    case 'fl-src': return step(s.ui.fs.src, sources(s).length, (i) => chooseSource(d, i))
    case 'fl-to': {
      const list = targets(s)
      if (!s.ui.fs.direct) return step(Math.max(0, list.findIndex((x) => x.no === s.ui.fs.to)), list.length, (i) => { if (list[i]) d.ui.fs.to = list[i].no })
      const by = s.ui.fs.data === 'SCENE' ? SCENE_STEP : 1
      return lin(() => s.ui.fs.to, (v) => { d.ui.fs.to = Math.round(v) }, by, loadMax(s), by, by, 'fill', 1)
    }
  }
}
