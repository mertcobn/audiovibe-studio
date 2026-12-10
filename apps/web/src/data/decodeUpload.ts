// A dropped sound file → channels ready to store. The browser decodes any format it plays (wav, mp3,
// m4a, flac, ogg…) off the main thread; each channel of the file is a mono track, measured and
// compressed with Opus in a worker (uploadWorker.ts, roadmap B2/B3), so the page does not freeze.
// Without an Opus encoder the channels are kept as 16-bit blocks at the engine's rate, as before.
import { SAMPLE_RATE, type PacketTrack, type TrackData } from '@audiovibe/engine'
import { channelNames, MAX_CHANNEL_SECONDS } from '../domain/uploads'
import type { PrepareReply, PrepareRequest } from './uploadWorker'

/** Larger files are not read (a 5-minute 24-bit 96 kHz stereo wav is about 170 MB). */
export const MAX_FILE_BYTES = 400 * 1024 * 1024

export interface DecodedChannel {
  name: string
  seconds: number
  sounding: number
  /** dBFS, at least SILENT_PEAK. */
  peak: number
  track: TrackData | PacketTrack
}

export type DecodeResult = { ok: true; channels: DecodedChannel[] } | { ok: false; error: 'unreadable' | 'tooLong' | 'tooBig' }

let worker: Worker | null = null
let nextId = 0
const waiting = new Map<number, (r: PrepareReply) => void>()

function prepare(req: Omit<PrepareRequest, 'id'>): Promise<PrepareReply> {
  if (!worker) {
    worker = new Worker(new URL('./uploadWorker.ts', import.meta.url), { type: 'module' })
    worker.onmessage = (e: MessageEvent<PrepareReply>) => {
      waiting.get(e.data.id)?.(e.data)
      waiting.delete(e.data.id)
    }
  }
  const id = ++nextId
  return new Promise((resolve) => {
    waiting.set(id, resolve)
    worker!.postMessage({ ...req, id } satisfies PrepareRequest, req.channels.map((c) => c.buffer))
  })
}

let opusOk: Promise<boolean> | null = null
/** Can this browser compress with Opus (WebCodecs AudioEncoder, in a worker). */
export function canCompress(): Promise<boolean> {
  opusOk ??= typeof AudioEncoder === 'undefined' || typeof Worker === 'undefined'
    ? Promise.resolve(false)
    : AudioEncoder.isConfigSupported({ codec: 'opus', sampleRate: 48000, numberOfChannels: 1, bitrate: 64000 }).then((r) => !!r.supported, () => false)
  return opusOk
}

export async function decodeUpload(file: File): Promise<DecodeResult> {
  if (file.size > MAX_FILE_BYTES) return { ok: false, error: 'tooBig' }
  const opus = await canCompress()
  // Opus works at 48 kHz: decoding straight to it avoids a second rate change.
  const rate = opus ? 48000 : SAMPLE_RATE
  let audio: AudioBuffer
  try {
    const ctx = new OfflineAudioContext(1, 1, rate)
    audio = await ctx.decodeAudioData(await file.arrayBuffer())
  } catch {
    return { ok: false, error: 'unreadable' }
  }
  const seconds = audio.length / rate
  if (seconds > MAX_CHANNEL_SECONDS) return { ok: false, error: 'tooLong' }
  const names = channelNames(file.name, audio.numberOfChannels)
  const channels = names.map((_, c) => {
    const x = new Float32Array(audio.length)
    audio.copyFromChannel(x, c)
    return x
  })
  const r = await prepare({ rate, opus, channels })
  if (!r.ok) {
    console.warn('Upload: preparing failed', r.error)
    return { ok: false, error: 'unreadable' }
  }
  return { ok: true, channels: names.map((name, c) => ({ name, seconds, sounding: Math.min(seconds, r.channels[c].sounding), peak: r.channels[c].peak, track: r.channels[c].track })) }
}
