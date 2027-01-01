// The PM7 on screen (one mixer plays at a time): its state, edited by the front panel, heard at once by the mixer
// (audio/engine.ts) and saved by the panel a moment later. The panel loads it when the mixer becomes the playing one.

import { produce, type Draft } from 'immer'
import { createStore } from 'zustand/vanilla'
import { endPulses, faderStarts } from './model/gpo'
import type { IoRack, Pm7State } from './model/state'
import { danteInputs, danteOutputs, mountOnline, syncOnly } from './model/dante'
import { setDanteRoutes } from './model/patch'
import { repatch } from './model/repatch'
import { logLine, logName, logText } from './model/maint'
import { csvFiles, importCsv } from './model/csv'
import { dropFiles, readFile, writeFile } from '@audiovibe/device-kit/stick'
import { stickNow } from './recorder'
import { askedFile, decodeFile, encodeFile, encodeJson, fileName, listFile, loadPicked, openLoad, pathOf, stamp } from './model/files'

export interface Pm7Live {
  deviceId: string | null
  state: Pm7State | null
  /** UNIT IDs of the Rios on the PM7's Dante network (the panel's switched-on Rios). */
  units: number[]
  /** The RPio622s on its TWINLANe network. */
  racks: IoRack[]
  /** The Rios on its Dante network with their models (HY SLOT2 DEVICE LIST). */
  online: { unit: number; model: string }[]
}

export const pm7Live = createStore<Pm7Live>(() => ({ deviceId: null, state: null, units: [], racks: [], online: [] }))
const same = (a: IoRack[], b: IoRack[]) => JSON.stringify(a) === JSON.stringify(b)
const withRacks = (s: Pm7State, racks: IoRack[]): Pm7State => (same(s.racks, racks) ? s : { ...s, racks })
/** The racks of the Dante network put in the state; one not mounted yet is mounted in the first free place of the DEVICE RACK. */
function withOnline(s: Pm7State, online: Pm7Live['online']): Pm7State {
  const listed = JSON.stringify(s.online) === JSON.stringify(online) ? s : { ...s, online }
  return produce(listed, (d) => {
    mountOnline(d, online)
    syncOnly(d, s.online, online)
    // the SYSTEM LOG notes a rack that joins or leaves the network
    const name = (o: { unit: number; model: string }) => `Y${o.unit.toString(16).toUpperCase().padStart(3, '0')} ${o.model}`
    for (const o of online) if (!s.online.some((x) => x.unit === o.unit && x.model === o.model)) logLine(d, 'INFO', `I/O rack ${name(o)} found on HY SLOT2`)
    for (const o of s.online) if (!online.some((x) => x.unit === o.unit && x.model === o.model)) logLine(d, 'CAUTION', `I/O rack ${name(o)} lost on HY SLOT2`)
  })
}
// the DANTE PATCH of the console on screen is what the engine and the panel route by
let routed: Pm7State['dante'] | null = null
pm7Live.subscribe(({ state }) => {
  if ((state?.dante ?? null) === routed) return
  routed = state?.dante ?? null
  setDanteRoutes(state ? danteInputs(state) : null, state ? danteOutputs(state) : null)
})

/** Puts a console on screen (or none, with null). */
export function loadPm7(deviceId: string | null, state: Pm7State | null): void {
  pending = null
  const { racks, online } = pm7Live.getState()
  const on = deviceId && state ? produce(state, (d) => { logLine(d, 'INFO', 'Control surface started') }) : null
  pm7Live.setState({ deviceId, state: deviceId && on ? withOnline(withRacks(on, racks), online) : null })
}

/** The Rios on the network (UNIT IDs); the same list changes nothing. */
export function setPm7Network(units: number[]): void {
  const sorted = [...units].sort((a, b) => a - b)
  if (sorted.join() !== pm7Live.getState().units.join()) pm7Live.setState({ units: sorted })
}

/** The Rios on the Dante network with their models ('Rio3224-D3'); the same list changes nothing. */
export function setPm7Devices(list: Pm7Live['online']): void {
  const online = [...list].sort((a, b) => a.unit - b.unit)
  const { state, online: old } = pm7Live.getState()
  if (JSON.stringify(old) === JSON.stringify(online)) return
  pm7Live.setState({ online, state: state && withOnline(state, online) })
}

/** The RPio622s on TWINLANe; a CSD-R7 sees M1-M8 only (System Setup Guide p.36). */
export function setPm7Racks(list: IoRack[]): void {
  const racks = list.filter((r) => r.unit >= 1 && r.unit <= 8).sort((a, b) => a.unit - b.unit)
  const { state, racks: old } = pm7Live.getState()
  if (!same(old, racks)) pm7Live.setState({ racks, state: state && withRacks(state, racks) })
}

/** A whole-state change of the console on screen (its front panel). */
export function replacePm7(next: Pm7State): void {
  const { state } = pm7Live.getState()
  if (!state || next === state) return
  const done = faderStarts(state, next)
  pm7Live.setState({ state: done })
  if (done.ui.file !== state.ui.file && done.ui.file) driveFile(done)
  // a pulse of a GPI OUT port ends by itself
  const until = Math.max(...done.ui.gpo)
  if (until > 0 && done.ui.gpo !== state.ui.gpo) setTimeout(() => editPm7((d) => endPulses(d, Date.now())), Math.max(1, until - Date.now()))
}
/** One edit of the console on screen. */
export function editPm7(fn: (d: Draft<Pm7State>) => void): void {
  const { state } = pm7Live.getState()
  if (state) replacePm7(produce(state, fn))
}

/** The source moved to another stage box: the console on screen follows it (model/repatch.ts). */
export function movePm7Source(moves: ReadonlyMap<string, string>): void {
  const { state } = pm7Live.getState()
  if (state) replacePm7(repatch(state, moves))
}

/** What a rack of the network already had set, learnt without it being an edit of the console. */
let learning = false
export function learnPm7(fn: (d: Draft<Pm7State>) => void): void {
  const { state } = pm7Live.getState()
  if (!state) return
  learning = true
  try { pm7Live.setState({ state: produce(state, fn) }) } finally { learning = false }
}

const finders = new Set<(unit: number) => void>()
/** DEVICE IDENTIFY: the UNIT ID of the rack that has to show itself. */
export function onPm7Identify(cb: (unit: number) => void): () => void {
  finders.add(cb)
  return () => void finders.delete(cb)
}

/** Called after every edit of the console on screen (not when one is loaded or a rack joins its network). */
export function onPm7Edit(cb: () => void): () => void {
  return pm7Live.subscribe((s, old) => {
    if (!learning && s.deviceId && s.deviceId === old.deviceId && s.state && old.state && s.state !== old.state && s.racks === old.racks && s.online === old.online) cb()
  })
}

// ---- SAVE/LOAD and CSV (model/files.ts): the USB flash drive is the computer, and what was saved is kept in this browser
// too, on the stick of this console in this project (device-kit stick.ts), by its path: 'sl:SHOWS/A.PM7ALL'
/** A file read by LOAD, waiting for the OK of its question; `kept`: it is on the list already. */
let pending: { name: string; kept: boolean; text: string; file: NonNullable<ReturnType<typeof decodeFile>> } | null = null
const keyOf = (path: string) => `sl:${path}`
/** What COPY took. */
let copied: Promise<string | undefined> = Promise.resolve(undefined)
/** The list is the console's, so a file is read from the stick and written to it in the order the keys were pressed. */
let busy: Promise<unknown> = Promise.resolve()
const queue = <T>(job: () => Promise<T>): Promise<T> => { const next = busy.then(job, job); busy = next; return next }
const keep = (path: string, text: string) => { const at = stickNow(); void queue(() => writeFile(at, keyOf(path), text)) }
const kept = (path: string) => { const at = stickNow(); return queue(() => readFile<string>(at, keyOf(path))) }
const pathIn = (s: Pm7State, name: string) => pathOf({ dir: s.ui.fs.dir, name })
/** Opens LOAD SELECT on a file; false when it is none of this site's. */
function openFile(name: string, text: string, isKept: boolean): void {
  const file = decodeFile(text)
  if (!file) return say('ERROR', `${name}: unsupported file.`)
  pending = { name, kept: isKept, file, text }
  editPm7((d) => openLoad(d, name, file))
}
const LOADS = '.PM7ALL,.PM7PART,.json,application/json'
/** Files of the computer on the list, in the open directory, and kept. */
async function bring(files: File[]): Promise<void> {
  const read = await Promise.all(files.map(async (f) => [f.name, await f.text()] as const))
  const bad: string[] = []
  for (const [name, text] of read) {
    const csv = /\.csv$/i.test(name)
    const file = csv ? null : decodeFile(text)
    if (!csv && !file) { bad.push(name); continue }
    editPm7((d) => listFile(d, { name, comment: file?.comment ?? '', type: csv ? 'CSV' : file!.type, stamp: stamp(), lock: false }))
    const { state } = pm7Live.getState()
    if (state) keep(pathIn(state, name), text)
  }
  if (bad.length) say('ERROR', `${bad[0]}: unsupported file.`)
}
function download(text: string, name: string, type: string): void {
  if (typeof document === 'undefined') return
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([text], { type }))
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}
function choose(accept: string, multiple: boolean, then: (files: File[]) => void): void {
  if (typeof document === 'undefined') return
  const input = Object.assign(document.createElement('input'), { type: 'file', accept, multiple })
  input.onchange = () => then([...(input.files ?? [])])
  input.click()
}
const say = (title: string, text: string, ok = '') => editPm7((d) => { d.ui.over = `${title}|${text}|${ok}` })
/** Whether a file is named in what is asked. */
const verbArg = (s: Pm7State) => askedFile(s.ui.file).includes('|')
function driveFile(s: Pm7State): void {
  const [verb, type = 'ALL', name = '', comment = ''] = askedFile(s.ui.file).split('|')
  if (verb === 'identify') {
    finders.forEach((f) => f(Number(type)))
  } else if (verb === 'log') {
    download(logText(s), logName(Date.now()), 'text/plain')
  } else if (verb === 'save') {
    const file = fileName(name, type)
    const text = encodeFile(s, type, comment)
    keep(pathIn(s, file), text)
    download(text, file, 'application/octet-stream')
    if (type === 'ALL') download(encodeJson(s), file.replace(/\.PM7ALL$/, '.json'), 'application/json')
  } else if (verb === 'load') {
    const fromComputer = () => choose(LOADS, false, ([f]) => { if (f) void f.text().then((text) => openFile(f.name, text, false)) })
    const { deviceId } = pm7Live.getState()
    // `type` is the path here
    if (!verbArg(s)) fromComputer()
    else void kept(type).then((text) => {
      if (pm7Live.getState().deviceId !== deviceId) return
      if (text === undefined) fromComputer()
      else openFile(type.slice(type.lastIndexOf('/') + 1), text, true)
    })
  } else if (verb === 'bring') {
    choose(type === 'csv' ? '.csv,text/csv' : LOADS, true, (files) => void bring(files))
  } else if (verb === 'copy') {
    copied = kept(type)
  } else if (verb === 'paste') {
    const was = copied
    const at = stickNow()
    void queue(async () => { const text = await was; if (text !== undefined) await writeFile(at, keyOf(type), text) })
  } else if (verb === 'move') {
    const at = stickNow()
    void queue(async () => {
      const text = await readFile<string>(at, keyOf(type))
      if (text === undefined) return
      await writeFile(at, keyOf(name), text)
      await dropFiles(at, [keyOf(type)])
    })
  } else if (verb === 'drop') {
    const at = stickNow()
    void queue(() => dropFiles(at, [keyOf(type)]))
  } else if (verb === 'apply' && pending) {
    const { name: n, file, text, kept: listed } = pending
    pending = null
    if (!listed) keep(pathIn(s, n), text)
    editPm7((d) => { loadPicked(d, file); if (!listed) listFile(d, { name: n, comment: file.comment, type: file.type, stamp: stamp(), lock: false }) })
  } else if (verb === 'csv-export') {
    for (const [n, text] of csvFiles(s)) { keep(pathIn(s, n), text); download(text, n, 'text/csv') }
    editPm7((d) => { for (const [n] of csvFiles(s).reverse()) listFile(d, { name: n, comment: '', type: 'CSV', stamp: stamp(), lock: false }) })
  } else if (verb === 'csv-import') {
    const take = (read: readonly (readonly [string, string])[], list: boolean) => {
      let done = 0
      editPm7((d) => { for (const [n, text] of read) if (importCsv(d, n, text)) { done++; if (list) { listFile(d, { name: n, comment: '', type: 'CSV', stamp: stamp(), lock: false }); keep(pathIn(s, n), text) } } })
      if (!done) say('ERROR', 'No CSV file of this console.')
    }
    const fromComputer = () => choose('.csv,text/csv', true, (files) => { void Promise.all(files.map(async (f) => [f.name, await f.text()] as const)).then((read) => take(read, true)) })
    const { deviceId } = pm7Live.getState()
    if (!verbArg(s)) fromComputer()
    else void kept(type).then((text) => {
      if (pm7Live.getState().deviceId !== deviceId) return
      if (text === undefined) fromComputer()
      else take([[type.slice(type.lastIndexOf('/') + 1), text]], false)
    })
  }
}
