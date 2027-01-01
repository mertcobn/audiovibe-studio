// The RECORDER screen's title list and transport (RM p.201-206), after the PM7's. The two USB sticks are this browser: what is
// recorded or loaded is there again on the next visit (device-kit stick.ts). The audio engine registers what plays and records
// (audio/engine.ts); the screen only asks (`ask`), so the console's view never loads the audio code.

import { createStore } from 'zustand/vanilla'
import { SongFile } from '@audiovibe/pm7/dsp/songFile'
import type { Pcm } from './audio/tape'
import { dropFiles, readFile, readList, writeFile, writeList } from '@audiovibe/device-kit/stick'

export const SONGS = '/YPE/SONGS/'
/** USB 2's songs live under its own root; the screen shows both as /YPE/SONGS (`pathText`). */
const USB2 = `2:${SONGS}`
/** Seconds the FF and REW keys go in a second while held. TODO(verify) Yamaha prints no speed. */
const WIND = 10
/** The longest recording, which is kept in the browser's memory. */
export const REC_MAX = 30 * 60
/** What the stick holds, bytes. */
const STICK = 7.49e9
const MAX_SONGS = 300

/** A song or a folder; `path`: the folder it is in, '/YPE/SONGS/' (USB 2: '2:/YPE/SONGS/'). `check`: marked PLAY. */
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
  /** Save File is writing. */
  saving: boolean
}
/** What is kept of the stick. */
interface StickList { items: UsbItem[]; saved: UsbState['saved'] }
/** What the transport reads of Dm7State.recorder. */
export interface RecorderSettings { single: boolean; repeat: boolean; format: string }
export interface RecorderBackend {
  rate: number
  tape(m: { song?: Pcm | null; pos?: number; play?: boolean; record?: boolean }): void
  decode(data: ArrayBuffer): Promise<AudioBuffer>
}
export const dm7Usb = createStore<UsbState>(() => ({ mode: 'stop', items: [], path: SONGS, cur: -1, now: -1, pos: 0, saved: {}, saving: false }))

/** Those recorded, loaded or played since the page was opened. */
const songs = new Map<number, Pcm>()
let backend: RecorderBackend | null = null
let ids = 0
let pieces: Pcm[] = []
let taking: { format: string; path: string; stick: string; rate: number } | null = null
let set: RecorderSettings = { single: true, repeat: false, format: 'WAV 96kHz 24bit' }
/** A song of PLAYBACK LINK waits for its offset, or plays: it plays only once. */
let waiting: ReturnType<typeof setTimeout> | undefined
let once = false
let winding: ReturnType<typeof setInterval> | undefined

const get = dm7Usb.getState
const put = dm7Usb.setState
export function setRecorderBackend(b: RecorderBackend | null): void {
  if (!b && backend) ask('stop', set)
  backend = b
  if (b) void openStick()
}
let stick = 'local'
let opened: Promise<void> | null = null
/** Ends the keeping of the open stick's list. */
let unkeep: (() => void) | null = null
/** The stick of the console on screen: each mixer of each project has its own (device-kit stick.ts). */
export function setStick(key: string): void {
  if (key === stick) return
  ask('stop', set)
  unkeep?.()
  unkeep = null
  songs.clear()
  stick = key
  opened = null
  put(dm7Usb.getInitialState(), true)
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
    unkeep = dm7Usb.subscribe((s, old) => { if (s.items !== old.items || s.saved !== old.saved) keep(s) })
  }))
}
/** A recording that ends after its console left the screen goes on that console's stick. */
async function addAway(at: string, x: Omit<UsbItem, 'id' | 'check' | 'file' | 'title'>, ext: string, file: Pcm): Promise<void> {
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
/** The songs right in USB 1's SONGS folder: what PLAYBACK LINK can name (RM p.83). */
export const linkable = (s = get()) => s.items.filter((x) => !x.dir && x.path === SONGS)
/** Free bytes of the stick. */
export const freeBytes = (s: UsbState) => STICK - s.items.reduce((n, x) => n + (x.path.startsWith('2:') === s.path.startsWith('2:') ? x.bytes : 0), 0)
export const freeText = (s: UsbState) => `${(freeBytes(s) / 1e9).toFixed(2)}GB (${Math.floor((freeBytes(s) / STICK) * 100)}%)`
export const timeText = (secs: number) => [secs / 3600, (secs / 60) % 60, secs % 60].map((n) => String(Math.floor(n)).padStart(2, '0')).join(':')
/** Whether the open list differs from the playlist that was saved. */
export function listChanged(s: UsbState): boolean {
  const was = s.saved[s.path]
  const now = listed(s).filter((x) => !x.dir)
  return !was || was.length !== now.length || now.some((x, i) => was[i][0] !== x.id || was[i][1] !== x.check)
}
const bytesOf = (format: string, secs: number) => { const n = parseFloat(/[\d.]+(?=kHz)/.exec(format)?.[0] ?? '48') * 1000; const mp3 = /(\d+)kbps/.exec(format); return Math.round(secs * (mp3 ? Number(mp3[1]) * 125 : (n * 2 * (format.includes('24') ? 24 : 16)) / 8)) }

function add(x: Omit<UsbItem, 'id' | 'check' | 'bytes'>, pcm?: Pcm): number {
  // by the clock, so that a second tab never gives the same one
  const id = (ids = Math.max(ids + 1, Date.now()))
  if (pcm) { songs.set(id, pcm); void writeFile(stick, id, pcm) }
  put((s) => ({ items: [...s.items, { ...x, id, check: !x.dir, bytes: x.dir ? 0 : bytesOf(x.format, x.secs) }] }))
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
  const pcm = songs.get(id)
  if (!backend) return
  const turn = ++asked
  if (!pcm) {
    const at = stick
    void readFile<Pcm>(at, id).then((x) => { if (x && at === stick && itemOf(id)) { songs.set(id, x); if (turn === asked) load(id, play) } })
    return
  }
  backend.tape({ song: pcm, pos: 0, play })
  put((s) => ({ mode: play ? 'play' : s.mode === 'play' ? 'pause' : s.mode, now: id, pos: 0, cur: id }))
}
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
  if (get().mode !== 'recpause') { pieces = []; taking = { format: set.format, path: get().path, stick, rate: backend.rate } }
  asked++
  backend.tape({ record: true })
  put((s) => ({ mode: 'rec', now: -1, pos: s.mode === 'recpause' ? s.pos : 0 }))
}
/** A piece from the worklet; the last one closes the file. A pause also ends with one, and the recording goes on after it. */
export function takePiece(l: Float32Array, r: Float32Array, end: boolean): void {
  if (l.length) {
    const keep = (x: Float32Array): Pcm[0] => (taking?.format.includes('24') ? x : Int16Array.from(x, (v) => Math.max(-32768, Math.min(32767, Math.round(v * 32768)))))
    pieces.push([keep(l), keep(r)])
    const secs = pieces.reduce((n, x) => n + x[0].length, 0) / (backend?.rate ?? 48000)
    if (get().mode === 'rec') { put({ pos: secs }); if (secs >= REC_MAX) stop() }
  }
  if (!end || get().mode === 'recpause') return
  const done = pieces
  const n = done.reduce((m, x) => m + x[0].length, 0)
  pieces = []
  if (n && taking) {
    const join = (k: 0 | 1) => {
      const out = done[0][k] instanceof Int16Array ? new Int16Array(n) : new Float32Array(n)
      let at = 0
      for (const x of done) { out.set(x[k], at); at += x[k].length }
      return out
    }
    const pcm: Pcm = [join(0), join(1)]
    const x = { dir: false, path: taking.path, artist: '', secs: n / taking.rate, format: taking.format }
    if (taking.stick !== stick) return void addAway(taking.stick, { ...x, bytes: bytesOf(x.format, x.secs) }, 'wav', pcm)
    const title = nextTitle(get().items)
    const id = add({ ...x, file: `${title}.wav`, title }, pcm)
    put({ cur: id })
  }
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
export const recorderSettings = (x: RecorderSettings): void => { set = x }
/** The stick on the screen, 1 or 2. */
export const usbOf = (s: UsbState): 1 | 2 => (s.path.startsWith('2:') ? 2 : 1)
export const pathText = (s: UsbState) => s.path.replace(/^2:/, '').replace(/\/$/, '')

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
/** Every folder under an item, and it. */
const under = (x: UsbItem) => (x.dir ? get().items.filter((i) => i.id === x.id || i.path.startsWith(`${x.path}${x.file}/`)) : [x])

/** One thing asked of the recorder: a word and what follows it. */
export function ask(cmd: string, settings: RecorderSettings): void {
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
    case 'stop':
      if (s.mode === 'recpause') { put({ mode: 'stop', pos: 0 }); return takePiece(new Float32Array(0), new Float32Array(0), true) }
      return stop()
    case 'rec': if (s.mode === 'stop' && backend) put({ mode: 'ready', pos: 0 }); return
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
    case 'check': { const x = itemOf(Number(arg)); return x && change(x.id, { check: !x.check }) }
    case 'shift': {
      const l = listed(s).map((x) => x.id)
      const [i, j] = [l.indexOf(s.cur), l.indexOf(s.cur) + Number(arg)]
      if (i < 0 || !(j in l)) return
      ;[l[i], l[j]] = [l[j], l[i]]
      return order(l)
    }
    case 'save': return put({ saved: { ...s.saved, [s.path]: listed(s).filter((x) => !x.dir).map((x) => [x.id, x.check]) } })
    case 'reload': { const was = s.saved[s.path]; if (!was) return; order(was.map(([id]) => id)); return was.forEach(([id, check]) => change(id, { check })) }
    case 'open': { const x = itemOf(Number(arg)); return x?.dir ? put({ path: `${x.path}${x.file}/`, cur: -1 }) : undefined }
    case 'usb': return put({ path: arg === '2' ? USB2 : SONGS, cur: -1 })
    case 'up': return s.path === SONGS || s.path === USB2 ? undefined : put({ path: s.path.replace(/[^/]+\/$/, ''), cur: -1 })
    case 'mkdir': { const name = arg.replaceAll('/', '').trim(); if (name && !listed(s).some((x) => x.dir && x.file === name)) add({ dir: true, path: s.path, file: name, title: name, artist: '', secs: 0, format: '' }); return }
    case 'delete': {
      if (!cur) return
      const gone = under(cur).map((x) => x.id)
      if (gone.includes(s.now)) stop()
      gone.forEach((id) => songs.delete(id))
      void dropFiles(stick, gone)
      const l = listed(s)
      const i = l.findIndex((x) => x.id === cur.id)
      return put((v) => ({ items: v.items.filter((x) => !gone.includes(x.id)), cur: l[i + 1]?.id ?? l[i - 1]?.id ?? -1 }))
    }
    case 'title': case 'file': {
      if (!cur || !arg.trim()) return
      if (cur.dir) {
        const [from, to] = [`${cur.path}${cur.file}/`, `${cur.path}${arg.replaceAll('/', '')}/`]
        put((v) => ({ items: v.items.map((x) => (x.path.startsWith(from) ? { ...x, path: to + x.path.slice(from.length) } : x)) }))
        return change(cur.id, { file: arg.replaceAll('/', ''), title: arg.replaceAll('/', '') })
      }
      return change(cur.id, what === 'file' ? { file: `${arg}${/\.\w+$/.exec(cur.file)?.[0] ?? ''}` } : { title: arg })
    }
    case 'load': return chooseFiles()
    case 'get': return void (cur && !cur.dir && !s.saving && download(cur.id))
  }
}

/** Frames written between two looks at the page. */
const WRITE = 48000
/** A song as the WAV file its Rec Format names: its sample rate (the sound in memory is at the console's) and bits. A song that came as MP3 goes out as 48 kHz 16 bit. */
export async function fileOf(id: number): Promise<{ name: string; data: ArrayBuffer } | null> {
  const x = itemOf(id)
  const pcm = songs.get(id) ?? (await readFile<Pcm>(stick, id))
  if (!x || !pcm) return null
  const [, khz, bits] = /^WAV ([\d.]+)kHz (\d+)bit/.exec(x.format) ?? ['', '48', '16']
  const file = await SongFile.open(`WAV ${bits === '24' ? 24 : 16}bit`, backend?.rate ?? 48000, Number(khz) * 1000)
  const part = (k: 0 | 1, at: number) => { const p = pcm[k].subarray(at, at + WRITE); return p instanceof Int16Array ? Float32Array.from(p, (v) => v / 32768) : p }
  for (let at = 0; at < pcm[0].length; at += WRITE) {
    file.add(part(0, at), part(1, at))
    await new Promise((go) => setTimeout(go))
  }
  return { name: `${x.file.replace(/\.\w+$/, '')}.wav`, data: file.end() }
}
/** Save File: the song goes to the person's own computer. */
async function download(id: number): Promise<void> {
  put({ saving: true })
  try {
    const f = await fileOf(id)
    if (!f) return
    const url = URL.createObjectURL(new Blob([f.data], { type: 'audio/wav' }))
    Object.assign(document.createElement('a'), { href: url, download: f.name }).click()
    setTimeout(() => URL.revokeObjectURL(url), 60000)
  } catch (err) {
    console.error('DM7 recorder: the file could not be written', err)
  } finally {
    put({ saving: false })
  }
}

/** A stick with songs in the USB connector: the person's own audio files. */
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
    const pcm = [0, Math.min(1, buf.numberOfChannels - 1)].map((k) => Int16Array.from(buf.getChannelData(k), (v) => Math.max(-32768, Math.min(32767, Math.round(v * 32768))))) as Pcm
    const title = f.name.replace(/\.\w+$/, '')
    const format = wav ? `WAV ${head.getUint32(24, true) / 1000}kHz ${head.getUint16(34, true)}bit` : `MP3 ${buf.sampleRate / 1000}kHz ${Math.round((data.byteLength * 8) / buf.duration / 1000)}kbps`
    if (at !== stick) return // another console is on screen by now
    const { path, cur } = get()
    const id = add({ dir: false, path, file: f.name, title, artist: '', secs: buf.duration, format }, pcm)
    if (cur < 0) put({ cur: id })
  } catch (err) {
    console.error('DM7 recorder: the file could not be read', err)
  }
}
