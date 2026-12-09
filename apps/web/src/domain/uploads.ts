// "Yüklediğim sesler" (Mert, 9 Aralık 2026): the user's own multitrack. The sound stays in this
// browser (data/audioStore.ts); the project keeps only the channel list (name, length).
import type { JackSpec } from './catalog'

export interface UploadChannel {
  /** Key of the sound in this browser and the jack id of the channel ('upload:<id>'). */
  id: string
  name: string
  /** Length, seconds. */
  seconds: number
  /** Seconds that are not digital silence: what the browser keeps in memory while it plays. */
  sounding: number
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
    out.push({ id: c.id, name: c.name.slice(0, 40), seconds: c.seconds, sounding: c.sounding })
    if (out.length === MAX_UPLOAD_CHANNELS) break
  }
  return out
}

/** The outputs of "Yüklediğim sesler": one per channel, numbered in list order. */
export function uploadJacks(list: UploadChannel[] | undefined): JackSpec[] {
  return (list ?? []).map((c, i) => ({ id: c.id, label: `${i + 1} ${c.name}`, direction: 'out', kind: 'line', enabled: true }))
}
