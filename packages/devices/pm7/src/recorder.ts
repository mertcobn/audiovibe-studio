// The USB recorder's stick, title list and transport (OM p.298-306). The stick is this browser: what is recorded or
// loaded is there again on the next visit (device-kit stick.ts). The audio engine registers what plays and records (audio/engine.ts);
// the console's keys and screens only ask (`ask`, model/recorderMenu.ts), so its view never loads the audio code.

import { createStore } from 'zustand/vanilla'
import type { Pcm } from './audio/tape'
import { id3Of, mp3Of } from './audio/songFile'
import type { RecorderSet } from './model/state'
import { dropFiles, readFile, readList, writeFile, writeList } from '@audiovibe/device-kit/stick'

export const SONGS = '/YPE/SONGS/'
/** Seconds the FF and REW keys go in a second while held. TODO(verify) Yamaha prints no speed. */
const WIND = 10
/** The longest recording, which is kept in the browser's memory. */
export const REC_MAX = 30 * 60
/** What the stick holds, bytes. */
const STICK = 7.49e9
const MAX_SONGS = 300

/** A song or a folder; `path`: the folder it is in, '/YPE/SONGS/'. `check`: marked PLAY. */
export interface UsbItem { id: number; dir: boolean; path: string; file: string; title: string; artist: string; secs: number; format: string; bytes: number; check: boolean }
/** 'ready': recording standby. */
export type RecMode = 'stop' | 'play' | 'pause' | 'ready' | 'rec' | 'recpause'
export interface UsbState {
  mode: RecMode
  items: UsbItem[]
  path: string
  /** Chosen in the list (-1: the row of the folder above), and playing or paused (-1 none). */
  cur: number
  now: number
  /** Seconds of the song, or recorded so far. */
  pos: number
  /** Playlists by folder: the order and what was marked. */
  saved: Record<string, [number, boolean][]>
}
/** What is kept of the stick. */
interface StickList { items: UsbItem[]; saved: UsbState['saved'] }
export interface SongWriter { add(l: Float32Array, r: Float32Array): void; end(): Promise<ArrayBuffer | null> }
export interface RecorderBackend {
  rate: number
  tape(m: { song?: Pcm | null; pos?: number; play?: boolean; record?: boolean }): void
  decode(data: ArrayBuffer): Promise<AudioBuffer>
  /** A new file in one of REC_FORMATS at this sample rate, written while it is recorded. */
  file(format: string, rate: number): SongWriter
}
export const pm7Usb = createStore<UsbState>(() => ({ mode: 'stop', items: [], path: SONGS, cur: -1, now: -1, pos: 0, saved: {} }))

/** Songs played last, ready to play again, and files on their way to the stick. */
const songs = new Map<number, Pcm>()
const READY = 2
const writing = new Map<number, Promise<ArrayBuffer | null>>()
let backend: RecorderBackend | null = null
let ids = 0
let taking: { file: SongWriter; rate: number; n: number; format: string; path: string; stick: string } | null = null
/** AUTO REC while recording: what is taken goes on in a new file. */
let again = false
let set: RecorderSet = { gain: [0, 0], single: false, repeat: false, titles: true, follow: true, format: 'WAV 16bit', rate: '48kHz', cmd: '' }
/** A song of PLAYBACK LINK waits for its offset, or plays: it plays only once. */
let waiting: ReturnType<typeof setTimeout> | undefined
let once = false
let winding: ReturnType<typeof setInterval> | undefined

const get = pm7Usb.getState
const put = pm7Usb.setState
export function setRecorderBackend(b: RecorderBackend | null): void {
  if (!b && backend) ask('stop', set)
  backend = b
  if (b) void openStick()
}
let stick = 'local'
let opened: Promise<void> | null = null
/** The stick of the console on screen, for its settings files (live.ts). */
export const stickNow = () => stick
/** Ends the keeping of the open stick's list. */
let unkeep: (() => void) | null = null
/** The stick of the console on screen: each mixer of each project has its own (device-kit stick.ts). */
export function setStick(key: string): void {
  if (key === stick) return
  ask('stop', set)
  again = false
  unkeep?.()
  unkeep = null
  songs.clear()
  stick = key
  opened = null
  put(pm7Usb.getInitialState(), true)
  if (backend) void openStick()
}
/** Puts back what the stick held on the last visit, once; from then on every change of its list is kept. */
export function openStick(): Promise<void> {
  const at = stick
  return (opened ??= readList<StickList>(at).then((was) => {
    if (at !== stick) return
    if (was) {
      ids = Math.max(ids, ...was.items.map((x) => x.id))
      put((s) => ({ items: [...was.items, ...s.items.filter((x) => !was.items.some((y) => y.id === x.id))], saved: { ...was.saved, ...s.saved } }))
    }
    const keep = ({ items, saved }: UsbState) => void writeList(at, { items, saved })
    if (get().items.length !== (was?.items.length ?? 0)) keep(get())
    unkeep = pm7Usb.subscribe((s, old) => { if (s.items !== old.items || s.saved !== old.saved) keep(s) })
  }))
}
/** A recording that ends after its console left the screen goes on that console's stick. */
async function addAway(at: string, x: Omit<UsbItem, 'id' | 'check' | 'file' | 'title'>, ext: string, file: ArrayBuffer): Promise<void> {
  const was = (await readList<StickList>(at)) ?? { items: [], saved: {} }
  const id = (ids = Math.max(ids + 1, Date.now()))
  const title = nextTitle(was.items)
  await writeFile(at, id, file)
  await writeList(at, { ...was, items: [...was.items, { ...x, id, file: `${title}.${ext}`, title, check: true }] } satisfies StickList)
}
// TODO(verify) the default title and file name, which the manual does not print
const nextTitle = (items: UsbItem[]) => `REC_${String(Math.max(0, ...items.map((x) => Number(/^REC_(\d+)/.exec(x.file)?.[1] ?? 0))) + 1).padStart(4, '0')}`
/** What the open folder holds, folders first come first as they were made. */
export const listed = (s: UsbState) => s.items.filter((x) => x.path === s.path)
const itemOf = (id: number) => get().items.find((x) => x.id === id)
const change = (id: number, x: Partial<UsbItem>) => put((s) => ({ items: s.items.map((i) => (i.id === id ? { ...i, ...x } : i)) }))
/** Of the songs right in the SONGS folder: what DIRECT PLAY and PLAYBACK LINK can name. */
export const linkable = (s = get()) => s.items.filter((x) => !x.dir && x.path === SONGS && !/[|]/.test(x.title + x.file))
export const songTitles = () => linkable().map((x) => x.title)
/** Free bytes of the stick. */
export const freeBytes = (s: UsbState) => STICK - s.items.reduce((n, x) => n + x.bytes, 0)
export const freeText = (s: UsbState) => `${(freeBytes(s) / 1e9).toFixed(2)}GB (${Math.floor((freeBytes(s) / STICK) * 100)}%)`
export const timeText = (secs: number) => [secs / 3600, (secs / 60) % 60, secs % 60].map((n) => String(Math.floor(n)).padStart(2, '0')).join(':')
/** Whether the open list differs from the playlist that was saved. */
export function listChanged(s: UsbState): boolean {
  const was = s.saved[s.path]
  const now = listed(s).filter((x) => !x.dir)
  return !was || was.length !== now.length || now.some((x, i) => was[i][0] !== x.id || was[i][1] !== x.check)
}

function add(x: Omit<UsbItem, 'id' | 'check' | 'bytes'>, file?: Promise<ArrayBuffer | null>): number {
  // by the clock, so that a second tab never gives the same one
  const id = (ids = Math.max(ids + 1, Date.now()))
  put((s) => ({ items: [...s.items, { ...x, id, check: !x.dir, bytes: 0 }] }))
  if (!file) return id
  const at = stick
  writing.set(id, file)
  void file.then(async (data) => {
    if (data && at !== stick) {
      // the console left the screen meanwhile: its own stick gets the file
      const was = await readList<StickList>(at)
      if (was?.items.some((i) => i.id === id)) {
        await writeFile(at, id, data)
        await writeList(at, { ...was, items: was.items.map((i) => (i.id === id ? { ...i, bytes: data.byteLength } : i)) })
      }
    } else if (data && itemOf(id)) { change(id, { bytes: data.byteLength }); await writeFile(at, id, data) }
    writing.delete(id)
  })
  return id
}
/** The songs that play one after another: the marked ones of the folder the song is in. */
const queue = (id: number) => { const at = itemOf(id); return get().items.filter((x) => !x.dir && x.path === at?.path && (x.check || x.id === id)) }
function neighbour(id: number, step: number, round: boolean): number {
  const q = queue(id)
  const i = q.findIndex((x) => x.id === id) + step
  return (q[i] ?? (round ? q[(i + q.length) % q.length] : undefined))?.id ?? -1
}
/** Counts what is asked of the player: a song that comes late from the stick does not go over a later key. */
let asked = 0
function load(id: number, play: boolean): void {
  const b = backend
  if (!b || !itemOf(id)) return
  const turn = ++asked
  put((s) => ({ mode: play ? 'play' : s.mode === 'play' ? 'pause' : s.mode, now: id, pos: 0, cur: set.follow || s.cur < 0 ? id : s.cur }))
  const go = (song: Pcm) => { if (turn === asked && backend === b) b.tape({ song, pos: get().pos * b.rate, play: get().mode === 'play' && !winding }) }
  const pcm = songs.get(id)
  if (pcm) return go(pcm)
  b.tape({ song: null, play: false })
  void read(id, b).then((song) => {
    songs.set(id, song)
    for (const k of [...songs.keys()].slice(0, -READY)) songs.delete(k)
    go(song)
  }).catch((err: unknown) => { console.error('PM7 recorder: the song could not be read', err); if (turn === asked) stop() })
}
async function read(id: number, b: RecorderBackend): Promise<Pcm> {
  const file = (await writing.get(id)) ?? (await readFile<ArrayBuffer>(stick, id))
  if (!file) throw new Error('not on the stick')
  return pcmOf(await b.decode(file.slice(0)), /24bit/.test(itemOf(id)?.format ?? ''))
}
const pcmOf = (buf: AudioBuffer, fine: boolean): Pcm => [0, Math.min(1, buf.numberOfChannels - 1)].map((k) => { const x = buf.getChannelData(k); return fine ? x : Int16Array.from(x, (v) => Math.max(-32768, Math.min(32767, Math.round(v * 32768)))) }) as Pcm
function stop(): void {
  clearTimeout(waiting)
  once = false
  asked++
  const { mode } = get()
  if (mode === 'rec' || mode === 'recpause') backend?.tape({ record: false })
  else backend?.tape({ song: null, play: false })
  put({ mode: 'stop', pos: 0, now: -1 })
}
function record(): void {
  if (!backend || freeBytes(get()) <= 0 || get().items.filter((x) => x.path === get().path).length >= MAX_SONGS) return
  if (get().mode !== 'recpause') {
    const rate = parseFloat(set.rate) * 1000
    taking = { file: backend.file(set.format, rate), rate: backend.rate, n: 0, format: `${set.format} ${set.rate}`, path: get().path, stick }
  }
  asked++
  backend.tape({ record: true })
  put((s) => ({ mode: 'rec', now: -1, pos: s.mode === 'recpause' ? s.pos : 0 }))
}
/** A piece from the worklet; the last one closes the file. A pause also ends with one, and the recording goes on after it. */
export function takePiece(l: Float32Array, r: Float32Array, end: boolean): void {
  if (l.length && taking) {
    taking.n += l.length
    taking.file.add(l, r)
    const secs = taking.n / taking.rate
    if (get().mode === 'rec') { put({ pos: secs }); if (secs >= REC_MAX) stop() }
  }
  if (!end || get().mode === 'recpause') return
  const done = taking
  taking = null
  if (done?.n) {
    const x = { dir: false, path: done.path, artist: '', secs: done.n / done.rate, format: done.format }
    const ext = done.format.startsWith('MP3') ? 'mp3' : 'wav'
    if (done.stick !== stick) {
      void done.file.end().then((data) => data && addAway(done.stick, { ...x, bytes: data.byteLength }, ext, data))
      return
    }
    const title = nextTitle(get().items)
    const id = add({ ...x, file: `${title}.${ext}`, title }, done.file.end())
    put({ cur: id })
  } else void done?.file.end()
  if (again) { again = false; record() }
}
/** What the engine tells of the song it plays. */
export function tapeAt(secs: number, ended: boolean): void {
  const s = get()
  if (s.mode === 'play' || s.mode === 'pause') put({ pos: secs })
  if (!ended || s.mode !== 'play') return
  if (winding) return
  const next = once ? -1 : set.single ? (set.repeat ? s.now : -1) : neighbour(s.now, 1, set.repeat)
  if (next < 0) stop()
  else load(next, true)
}
export const recorderSettings = (x: RecorderSet): void => { set = x }

function seek(secs: number): void {
  const x = itemOf(get().now)
  if (!x || !backend) return
  const pos = Math.min(x.secs, Math.max(0, secs))
  backend.tape({ pos: pos * backend.rate })
  put({ pos })
}
function wind(step: number): void {
  if (winding) { clearInterval(winding); winding = undefined; if (get().mode === 'play') backend?.tape({ play: true }); return }
  if (!step) return
  const { mode } = get()
  if (mode !== 'play' && mode !== 'pause') return
  backend?.tape({ play: false })
  winding = setInterval(() => seek(get().pos + step * WIND * 0.1), 100)
}
function skip(step: number): void {
  const { now, cur, pos, mode } = get()
  if (/^rec|ready/.test(mode)) return
  const at = now >= 0 ? now : cur
  if (step < 0 && now >= 0 && pos > 0.5) return seek(0)
  const next = neighbour(at, step, false)
  if (next < 0) return
  if (mode === 'stop') put({ cur: next })
  else load(next, mode === 'play')
}
const order = (ids: number[]) => put((s) => { const by = new Map(ids.map((id, i) => [id, i])); const list = [...listed(s)].sort((a, b) => (by.get(a.id) ?? 1e9) - (by.get(b.id) ?? 1e9)); return { items: [...s.items.filter((x) => x.path !== s.path), ...list] } })
let sorted = ''
const byText = (a: string, b: string) => a.localeCompare(b, 'en', { numeric: true })
/** Every folder under an item, and it. */
const under = (x: UsbItem) => (x.dir ? get().items.filter((i) => i.id === x.id || i.path.startsWith(`${x.path}${x.file}/`)) : [x])

/** One thing asked of the recorder: a word of `RecorderSet.cmd` and what follows it. */
export function ask(cmd: string, settings: RecorderSet): void {
  set = settings
  const at = cmd.indexOf(' ')
  const [what, arg] = at < 0 ? [cmd, ''] : [cmd.slice(0, at), cmd.slice(at + 1)]
  const s = get()
  const cur = itemOf(s.cur)
  switch (what) {
    case 'play':
      if (s.mode === 'ready' || s.mode === 'recpause') return record()
      if (s.mode === 'rec') { put({ mode: 'recpause' }); return backend?.tape({ record: false }) }
      if (s.mode === 'play') { backend?.tape({ play: false }); return put({ mode: 'pause' }) }
      if (s.mode === 'pause') { backend?.tape({ play: true }); return put({ mode: 'play' }) }
      if (cur && !cur.dir) { stop(); load(cur.id, true) }
      return
    // keys that have only one side of PLAY/PAUSE
    case 'start': return /^(play|rec)$/.test(s.mode) ? undefined : ask('play', settings)
    case 'pause': return /^(play|rec)$/.test(s.mode) ? ask('play', settings) : undefined
    case 'stop':
      if (s.mode === 'recpause') { put({ mode: 'stop', pos: 0 }); return takePiece(new Float32Array(0), new Float32Array(0), true) }
      return stop()
    case 'rec': if (s.mode === 'stop' && backend) put({ mode: 'ready', pos: 0 }); return
    case 'recstart': if (!/^rec/.test(s.mode)) { stop(); record() } return
    case 'autorec': if (/^rec/.test(s.mode)) { again = true; ask('stop', settings) } else ask('recstart', settings); return
    case 'direct': { const x = s.items.find((i) => !i.dir && i.path === SONGS && i.title === arg); if (x && !/^rec/.test(s.mode)) load(x.id, true); return }
    case 'link': {
      const [offset, ...name] = arg.split(' ')
      if (/^rec|ready/.test(s.mode)) return
      stop()
      waiting = setTimeout(() => { const x = linkable().find((i) => i.file === name.join(' ')); if (x && !/^rec|ready/.test(get().mode)) { load(x.id, true); once = true } }, Number(offset) * 1000)
      return
    }
    case 'rew': return skip(-1)
    case 'ff': return skip(1)
    case 'wind': return wind(Number(arg))
    case 'pick': return put({ cur: Number(arg) })
    case 'move': { const l = listed(s); const i = l.findIndex((x) => x.id === s.cur) + Number(arg); return put({ cur: l[Math.min(l.length - 1, i)]?.id ?? -1 }) }
    case 'check': { const x = itemOf(Number(arg)); return x && change(x.id, { check: !x.check }) }
    case 'follow': return s.now >= 0 ? put({ cur: s.now, path: itemOf(s.now)?.path ?? s.path }) : undefined
    case 'shift': {
      const l = listed(s).map((x) => x.id)
      const [i, j] = [l.indexOf(s.cur), l.indexOf(s.cur) + Number(arg)]
      if (i < 0 || !(j in l)) return
      ;[l[i], l[j]] = [l[j], l[i]]
      return order(l)
    }
    case 'sort': {
      const key = arg as 'title' | 'file' | 'artist'
      const list = [...listed(s)].sort((a, b) => Number(b.dir) - Number(a.dir) || byText(a.dir ? a.file : a[key], b.dir ? b.file : b[key]))
      sorted = sorted === key ? '' : key
      return order((sorted ? list : list.reverse()).map((x) => x.id))
    }
    case 'save': return put({ saved: { ...s.saved, [s.path]: listed(s).filter((x) => !x.dir).map((x) => [x.id, x.check]) } })
    case 'reload': { const was = s.saved[s.path]; if (!was) return; order(was.map(([id]) => id)); return was.forEach(([id, check]) => change(id, { check })) }
    case 'open': { const x = itemOf(Number(arg)); return x?.dir ? put({ path: `${x.path}${x.file}/`, cur: -1 }) : undefined }
    case 'up': return s.path === SONGS ? undefined : put({ path: s.path.replace(/[^/]+\/$/, ''), cur: -1 })
    case 'mkdir': { const name = arg.replaceAll('/', '').trim(); if (name && !listed(s).some((x) => x.dir && x.file === name)) add({ dir: true, path: s.path, file: name, title: name, artist: '', secs: 0, format: '' }); return }
    case 'delete': {
      if (!cur) return
      const gone = under(cur).map((x) => x.id)
      if (gone.includes(s.now)) stop()
      gone.forEach((id) => { songs.delete(id); writing.delete(id) })
      void dropFiles(stick, gone)
      const l = listed(s)
      const i = l.findIndex((x) => x.id === cur.id)
      return put((v) => ({ items: v.items.filter((x) => !gone.includes(x.id)), cur: l[i + 1]?.id ?? l[i - 1]?.id ?? -1 }))
    }
    case 'title': case 'file': case 'artist': {
      if (!cur || (what !== 'artist' && !arg.trim())) return
      if (cur.dir) {
        const [from, to] = [`${cur.path}${cur.file}/`, `${cur.path}${arg.replaceAll('/', '')}/`]
        put((v) => ({ items: v.items.map((x) => (x.path.startsWith(from) ? { ...x, path: to + x.path.slice(from.length) } : x)) }))
        return change(cur.id, { file: arg.replaceAll('/', ''), title: arg.replaceAll('/', '') })
      }
      return change(cur.id, what === 'file' ? { file: `${arg}${/\.\w+$/.exec(cur.file)?.[0] ?? ''}` } : { [what]: arg })
    }
    case 'load': return chooseFiles()
  }
}

/** A stick with songs in the RECORDING connector: the person's own audio files. */
function chooseFiles(): void {
  if (typeof document === 'undefined') return
  const input = Object.assign(document.createElement('input'), { type: 'file', accept: '.wav,.mp3,audio/wav,audio/mpeg', multiple: true })
  input.onchange = () => { for (const f of input.files ?? []) void addFile(f) }
  input.click()
}
export async function addFile(f: File): Promise<void> {
  if (!/\.(wav|mp3)$/i.test(f.name)) return
  try {
    const at = stick
    const data = await f.arrayBuffer()
    const head = new DataView(data)
    const wav = /\.wav$/i.test(f.name) && data.byteLength > 36
    const buf = backend ? await backend.decode(data.slice(0)) : await new OfflineAudioContext(2, 1, 48000).decodeAudioData(data.slice(0))
    const mp3 = wav ? null : mp3Of(data)
    const tag = wav ? { title: '', artist: '' } : id3Of(data)
    const format = wav ? `WAV ${head.getUint16(34, true)}bit ${head.getUint32(24, true) / 1000}kHz` : `MP3 ${mp3?.kbps ?? Math.round((data.byteLength * 8) / buf.duration / 1000)}kbps ${(mp3?.rate ?? buf.sampleRate) / 1000}kHz`
    if (at !== stick) return // another console is on screen by now
    const id = add({ dir: false, path: SONGS, file: f.name, title: tag.title || f.name.replace(/\.\w+$/, ''), artist: tag.artist, secs: buf.duration, format }, Promise.resolve(data))
    if (get().cur < 0 && get().path === SONGS) put({ cur: id })
  } catch (err) {
    console.error('PM7 recorder: the file could not be read', err)
  }
}
