// "Yüklediğim sesler" (Mert, 9 Aralık 2026): the user's own multitrack. The sound stays in this
// browser (data/audioStore.ts); the project keeps only the channel list (name, length).
import { BLOCK } from '@audiovibe/engine'
import type { JackSpec } from './catalog'

export interface UploadChannel {
  /** Key of the sound in this browser and the jack id of the channel ('upload:<id>'). */
  id: string
  name: string
  /** Length, seconds. */
  seconds: number
  /** Seconds that are not digital silence: what the browser keeps in memory while it plays. */
  sounding: number
  /** Highest sample, dBFS (measured once; missing in uploads made before 10 Dec 2026). */
  peak?: number
  /** Rio inputs ("Y1.5") that got this channel's starting gain; another input gets it when the cable moves there. */
  gainAt?: string[]
}

/** Up to two mixers' inputs: a CL5 has 72 mono input channels (Mert: "iki mixer sınırı kadar input"). */
export const MAX_UPLOAD_CHANNELS = 144
/** One channel up to 5 minutes (spec §18). */
export const MAX_CHANNEL_SECONDS = 5 * 60
/**
 * The whole upload while it plays sits in the browser's memory as 16-bit 44.1 kHz (about 5.3 MB a
 * minute a channel; silence is not kept). 150 sounding channel-minutes is about 800 MB at most, a
 * little more than the site's own 26 tracks. Site estimate.
 */
export const MAX_TOTAL_SECONDS = 150 * 60
/** A file is played at its recorded level at this head amp gain (dB), like the site's tracks (`refGain`). */
export const UPLOAD_REF_GAIN = 30

/**
 * Starting head amp gain (Mert, 10 Aralık 2026: "sinyal azıcık gözüksün, yüklenen sese göre"): each
 * channel's loudest moment lands at this level on the Rio input, like a line check: the SIG LED
 * (-40 dBFS) lights, far below clipping. The user turns it up from there.
 */
export const START_PEAK_DB = -24
/** The peak stored for a silent channel (JSON has no -Infinity). */
export const SILENT_PEAK = -120
/** The Rio / CL5 head amp range, 1 dB steps (CL OM p11). */
const HA_MIN = -6
const HA_MAX = 66

/** Highest sample of a channel kept as 16-bit blocks, dBFS; -Infinity for silence. */
export function peakDb(blocks: (ArrayBuffer | null)[]): number {
  let max = 0
  for (const b of blocks) {
    if (!b) continue
    for (const v of new Int16Array(b)) max = Math.max(max, Math.abs(v))
  }
  return max ? 20 * Math.log10(Math.min(1, max / 32767)) : -Infinity
}

/**
 * A decoded channel, measured before it is compressed (data/uploadWorker.ts): its peak (dBFS, at
 * least SILENT_PEAK) and how long it sounds, seconds (blocks of digital silence, ±1 LSB, do not count).
 */
export function measureChannel(x: Float32Array, rate: number): { peak: number; sounding: number } {
  let max = 0
  let sounding = 0
  const quiet = 1.5 / 32767
  for (let start = 0; start < x.length; start += BLOCK) {
    const end = Math.min(start + BLOCK, x.length)
    let blockMax = 0
    for (let i = start; i < end; i++) {
      const a = x[i] < 0 ? -x[i] : x[i]
      if (a > blockMax) blockMax = a
    }
    if (blockMax > quiet) sounding += end - start
    if (blockMax > max) max = blockMax
  }
  const peak = max > quiet ? 20 * Math.log10(Math.min(1, max)) : -Infinity
  return { peak: Math.max(SILENT_PEAK, peak), sounding: sounding / rate }
}

/** The gain that puts this peak at START_PEAK_DB (at UPLOAD_REF_GAIN the file plays as recorded); null for silence. */
export function startGain(peak: number): number | null {
  if (!Number.isFinite(peak)) return null
  return Math.max(HA_MIN, Math.min(HA_MAX, Math.round(UPLOAD_REF_GAIN + START_PEAK_DB - peak)))
}

/** A Rio input port of the engine ('Y1.5'). */
export const isRioPort = (port: string): boolean => /^Y\d+\.\d+$/.test(port)

/**
 * Channels plugged into inputs that have not had their starting gain yet: Rio inputs by default (OMNI IN
 * is the console's own); `isPort` picks others (the X32's own inputs).
 */
export function gainsToSet(list: UploadChannel[], feeds: { track: number; port: string }[], isPort: (port: string) => boolean = isRioPort): { id: string; ports: string[]; gain: number }[] {
  const out: { id: string; ports: string[]; gain: number }[] = []
  list.forEach((c, track) => {
    const gain = c.peak === undefined ? null : startGain(c.peak)
    if (gain === null) return
    const ports = feeds.filter((f) => f.track === track && isPort(f.port) && !(c.gainAt ?? []).includes(f.port)).map((f) => f.port)
    if (ports.length) out.push({ id: c.id, ports, gain })
  })
  return out
}

export type UploadError = 'tooLong' | 'tooMany' | 'full'

/** Can these channels be added to the ones there are; null when they can. */
export function fitUpload(have: UploadChannel[], more: UploadChannel[]): UploadError | null {
  if (more.some((c) => c.seconds > MAX_CHANNEL_SECONDS)) return 'tooLong'
  if (have.length + more.length > MAX_UPLOAD_CHANNELS) return 'tooMany'
  const total = [...have, ...more].reduce((s, c) => s + c.sounding, 0)
  return total > MAX_TOTAL_SECONDS ? 'full' : null
}

/** The channel names of a file: its name, with L / R for stereo, 1, 2, 3… for more. */
export function channelNames(fileName: string, channels: number): string[] {
  const name = fileName.replace(/\.[^.]*$/, '').trim().slice(0, 32) || '?'
  if (channels === 1) return [name]
  if (channels === 2) return [`${name} L`, `${name} R`]
  return Array.from({ length: channels }, (_, i) => `${name} ${i + 1}`)
}

export const newUploadId = (): string => crypto.randomUUID().replaceAll('-', '').slice(0, 12)

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0

/** A stored or imported channel list; broken entries and duplicates are dropped. */
export function parseUploads(raw: unknown): UploadChannel[] {
  if (!Array.isArray(raw)) return []
  const out: UploadChannel[] = []
  for (const c of raw) {
    if (!isObj(c) || typeof c.id !== 'string' || !/^[\w-]{1,40}$/.test(c.id) || typeof c.name !== 'string') continue
    if (!isNum(c.seconds) || !isNum(c.sounding) || out.some((x) => x.id === c.id)) continue
    const peak = typeof c.peak === 'number' && !Number.isNaN(c.peak) ? { peak: c.peak } : {}
    const gainAt = Array.isArray(c.gainAt) ? { gainAt: c.gainAt.filter((p): p is string => typeof p === 'string') } : {}
    out.push({ id: c.id, name: c.name.slice(0, 40), seconds: c.seconds, sounding: c.sounding, ...peak, ...gainAt })
    if (out.length === MAX_UPLOAD_CHANNELS) break
  }
  return out
}

/** The outputs of "Yüklediğim sesler": one per channel, numbered in list order. */
export function uploadJacks(list: UploadChannel[] | undefined): JackSpec[] {
  return (list ?? []).map((c, i) => ({ id: c.id, label: `${i + 1} ${c.name}`, direction: 'out', kind: 'line', enabled: true }))
}
