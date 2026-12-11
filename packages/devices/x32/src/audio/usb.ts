// The X32's USB recorder (UM 5.17, 7.11): a stereo recorder and player on a USB stick. On the site the
// "stick" is this browser (IndexedDB): recordings are 16-bit WAV, files from the computer can be added,
// any file can be downloaded. The player plays into aux 7/8 (source USBL/USBR); the recorder records
// the two taps of the USB page's config tab (main L/R out of the box), after their faders.

import { createStore } from 'zustand/vanilla'
import { setSoundHold } from '@audiovibe/engine'
import { onUsbMessage, postUsb, x32Context, x32SampleRate } from './engine'
import type { FromX32Worklet } from './protocol'
import { decodeWav, encodeWav, recordingName } from '../model/wav'
import { x32Live } from '../live'

export interface UsbFile {
  id: string
  name: string
  /** Length in seconds (0: not known yet). */
  seconds: number
}

export interface UsbState {
  files: UsbFile[]
  /** The file picked on the list (6th encoder). */
  pick: number
  status: 'stop' | 'play' | 'pause' | 'rec'
  /** The file in the player (-1 none), its position and length in seconds. */
  loaded: number
  pos: number
  length: number
  /** Seconds recorded so far. */
  recSeconds: number
}

export const usbStore = createStore<UsbState>(() => ({ files: [], pick: 0, status: 'stop', loaded: -1, pos: 0, length: 0, recSeconds: 0 }))

/** Longest recording (memory: about 690 MB of float audio would be too much for a tab). */
export const MAX_RECORD_SECONDS = 30 * 60
const JUMP_SECONDS = 10

// ---- the stick: IndexedDB, or memory where there is none (tests) ----

interface Stored {
  id: string
  name: string
  seconds: number
  bytes: ArrayBuffer
  added: number
}

const memory = new Map<string, Stored>()
const DB = 'audiovibe-x32-usb'

function openDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null)
  return new Promise((resolve) => {
    const req = indexedDB.open(DB, 1)
    req.onupgradeneeded = () => req.result.createObjectStore('files', { keyPath: 'id' })
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => resolve(null)
  })
}

async function tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T | undefined> {
  const db = await openDb()
  if (!db) return undefined
  return new Promise((resolve) => {
    const req = fn(db.transaction('files', mode).objectStore('files'))
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => resolve(undefined)
  })
}

async function putFile(f: Stored): Promise<void> {
  memory.set(f.id, f)
  await tx('readwrite', (s) => s.put(f))
}

async function getFile(id: string): Promise<Stored | undefined> {
  return memory.get(id) ?? (await tx<Stored>('readonly', (s) => s.get(id) as IDBRequest<Stored>))
}

async function deleteFile(id: string): Promise<void> {
  memory.delete(id)
  await tx('readwrite', (s) => s.delete(id))
}

let loadedList = false

/** Reads the stick's file list once. */
export async function usbInit(): Promise<void> {
  if (loadedList) return
  loadedList = true
  onUsbMessage(receive)
  const all = (await tx<Stored[]>('readonly', (s) => s.getAll() as IDBRequest<Stored[]>)) ?? [...memory.values()]
  all.sort((a, b) => a.added - b.added)
  usbStore.setState({ files: all.map((f) => ({ id: f.id, name: f.name, seconds: f.seconds })) })
}

const newId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`

// ---- player ----

let current: { l: Float32Array; r: Float32Array; rate: number } | null = null

async function decode(bytes: ArrayBuffer): Promise<{ l: Float32Array; r: Float32Array } | null> {
  const rate = x32SampleRate()
  const w = decodeWav(bytes)
  if (w && w.rate === rate) return w
  const ctx = x32Context()
  if (!ctx) return w
  try {
    const b = await ctx.decodeAudioData(bytes.slice(0))
    return { l: b.getChannelData(0), r: b.numberOfChannels > 1 ? b.getChannelData(1) : b.getChannelData(0) }
  } catch {
    return w
  }
}

function hold() {
  const s = usbStore.getState().status
  setSoundHold('x32-usb', s === 'play' || s === 'rec')
}

function set(p: Partial<UsbState>) {
  usbStore.setState(p)
  hold()
}

/** Loads file k and plays it from the start. */
async function load(k: number): Promise<void> {
  const f = usbStore.getState().files[k]
  if (!f) return
  const stored = await getFile(f.id)
  if (!stored) return
  const audio = await decode(stored.bytes)
  if (!audio) return
  current = { ...audio, rate: x32SampleRate() }
  const length = audio.l.length / current.rate
  if (!postUsb({ t: 'usbPlay', playing: true, l: audio.l, r: audio.r, pos: 0 })) return
  set({ status: 'play', loaded: k, pos: 0, length })
}

/** PLAY (2nd encoder): plays the picked file, or goes on after a pause. */
export async function usbPlay(): Promise<void> {
  const s = usbStore.getState()
  if (s.status === 'rec') return
  if (s.status === 'play') {
    postUsb({ t: 'usbPlay', playing: false })
    set({ status: 'pause' })
    return
  }
  if (s.status === 'pause' && s.loaded === s.pick && current) {
    postUsb({ t: 'usbPlay', playing: true })
    set({ status: 'play' })
    return
  }
  await load(s.pick)
}

/** STOP (1st encoder): stops playing or recording. */
export async function usbStop(): Promise<void> {
  const s = usbStore.getState()
  if (s.status === 'rec') return finishRecording()
  postUsb({ t: 'usbPlay', playing: false, pos: 0 })
  set({ status: 'stop', pos: 0 })
}

/** REW / FF (3rd / 4th encoder): 10 seconds back or forward. */
export function usbJump(dir: -1 | 1): void {
  const s = usbStore.getState()
  if (!current || s.status === 'rec' || s.status === 'stop') return
  const pos = Math.max(0, Math.min(s.length, s.pos + dir * JUMP_SECONDS))
  postUsb({ t: 'usbPlay', playing: s.status === 'play', pos: pos * current.rate })
  set({ pos })
}

/** The 6th encoder: picks a file of the list. */
export function usbPick(n: number): void {
  const s = usbStore.getState()
  if (!s.files.length) return
  usbStore.setState({ pick: Math.max(0, Math.min(s.files.length - 1, s.pick + n)) })
}

/** Plays the picked file from its start (6th encoder push). */
export const usbPlayPicked = (): Promise<void> => (usbStore.getState().status === 'rec' ? Promise.resolve() : load(usbStore.getState().pick))

// ---- recorder ----

let chunks: { l: Float32Array; r: Float32Array }[] = []
let recorded = 0
let finishing: ReturnType<typeof setTimeout> | null = null

/** RECORD (5th encoder): records the configured taps until STOP. */
export function usbRecord(): void {
  const s = usbStore.getState()
  if (s.status === 'rec') return
  if (s.status === 'play' || s.status === 'pause') postUsb({ t: 'usbPlay', playing: false, pos: 0 })
  chunks = []
  recorded = 0
  if (!postUsb({ t: 'usbRec', on: true })) return
  set({ status: 'rec', recSeconds: 0 })
}

async function finishRecording(): Promise<void> {
  postUsb({ t: 'usbRec', on: false })
  // the worklet sends its last chunk after the stop message
  await new Promise<void>((resolve) => {
    finishing = setTimeout(resolve, 150)
  })
  finishing = null
  const rate = x32SampleRate()
  const n = chunks.reduce((a, c) => a + c.l.length, 0)
  const l = new Float32Array(n)
  const r = new Float32Array(n)
  let o = 0
  for (const c of chunks) {
    l.set(c.l, o)
    r.set(c.r, o)
    o += c.l.length
  }
  chunks = []
  set({ status: 'stop', recSeconds: 0 })
  if (!n) return
  await addRecording(l, r, rate)
}

/** Saves a recording on the stick (also what the tests call). */
export async function addRecording(l: Float32Array, r: Float32Array, rate: number, when = new Date()): Promise<void> {
  const f: Stored = { id: newId(), name: recordingName(when), seconds: l.length / rate, bytes: encodeWav(l, r, rate), added: Date.now() }
  await putFile(f)
  const files = [...usbStore.getState().files, { id: f.id, name: f.name, seconds: f.seconds }]
  usbStore.setState({ files, pick: files.length - 1 })
}

function receive(m: FromX32Worklet) {
  if (m.t === 'usbChunk') {
    if (usbStore.getState().status !== 'rec' && !finishing) return
    chunks.push({ l: m.l, r: m.r })
    recorded += m.l.length
    const secs = recorded / x32SampleRate()
    usbStore.setState({ recSeconds: secs })
    if (secs >= MAX_RECORD_SECONDS && usbStore.getState().status === 'rec') void finishRecording()
  } else if (m.t === 'usbPos') {
    const s = usbStore.getState()
    if (!current) return
    if (!m.ended) {
      usbStore.setState({ pos: m.pos / current.rate })
      return
    }
    // end of the file: the next one in folder mode, else stop
    const folder = x32Live.getState().state?.usb.folder
    if (folder && s.loaded + 1 < s.files.length) {
      usbStore.setState({ pick: s.loaded + 1 })
      void load(s.loaded + 1)
    } else set({ status: 'stop', pos: 0 })
  }
}

// ---- the files ----

/** Puts files from the computer on the stick. */
export async function usbAddFiles(files: File[]): Promise<void> {
  await usbInit()
  for (const file of files) {
    const bytes = await file.arrayBuffer()
    const w = decodeWav(bytes)
    const f: Stored = { id: newId(), name: file.name.slice(0, 64), seconds: w ? w.l.length / w.rate : 0, bytes, added: Date.now() }
    await putFile(f)
    usbStore.setState({ files: [...usbStore.getState().files, { id: f.id, name: f.name, seconds: f.seconds }] })
  }
}

/** Downloads the picked file. */
export async function usbDownload(k = usbStore.getState().pick): Promise<void> {
  const f = usbStore.getState().files[k]
  if (!f) return
  const stored = await getFile(f.id)
  if (!stored || typeof document === 'undefined') return
  const url = URL.createObjectURL(new Blob([stored.bytes], { type: f.name.toLowerCase().endsWith('.wav') ? 'audio/wav' : 'application/octet-stream' }))
  const a = document.createElement('a')
  a.href = url
  a.download = f.name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/** Deletes the picked file from the stick. */
export async function usbDelete(k = usbStore.getState().pick): Promise<void> {
  const s = usbStore.getState()
  const f = s.files[k]
  if (!f || (k === s.loaded && s.status !== 'stop')) return
  await deleteFile(f.id)
  const files = s.files.filter((_, i) => i !== k)
  usbStore.setState({ files, pick: Math.min(s.pick, Math.max(0, files.length - 1)), loaded: s.loaded === k ? -1 : s.loaded > k ? s.loaded - 1 : s.loaded })
}

/** "02:15" */
export const clock = (sec: number): string => `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(Math.floor(sec % 60)).padStart(2, '0')}`
