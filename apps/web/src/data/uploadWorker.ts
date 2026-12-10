// Prepares a dropped file's channels away from the page (roadmap B2/B3): measures each channel and
// compresses it with Opus (WebCodecs) for "Yüklediğim sesler"; where the browser has no Opus encoder
// they are kept as 16-bit blocks, as before. The page only decodes the file (the browser does that
// off the main thread) and stores the result.
/// <reference lib="webworker" />
import { toBlocks, type PacketTrack, type TrackData } from '@audiovibe/engine'
import { measureChannel } from '../domain/uploads'

/** Opus bit rate per mono channel: about 11 times smaller than 16-bit 44.1 kHz. */
export const OPUS_BITRATE = 64000
const OPUS_RATE = 48000

export interface PrepareRequest {
  id: number
  rate: number
  /** Compress with Opus (`rate` is then 48000). */
  opus: boolean
  channels: Float32Array<ArrayBuffer>[]
}
export interface PreparedChannel {
  peak: number
  sounding: number
  track: TrackData | PacketTrack
}
export type PrepareReply = { id: number; ok: true; channels: PreparedChannel[] } | { id: number; ok: false; error: string }

const scope = self as unknown as DedicatedWorkerGlobalScope

scope.onmessage = async (e: MessageEvent<PrepareRequest>) => {
  const { id, rate, opus, channels } = e.data
  try {
    const out = await Promise.all(channels.map(async (x) => ({ ...measureChannel(x, rate), track: opus ? await encodeOpus(x) : pcm(x) })))
    const transfer = out.flatMap((c) => ('codec' in c.track ? [c.track.bytes] : c.track.blocks.filter((b): b is ArrayBuffer => b !== null)))
    scope.postMessage({ id, ok: true, channels: out } satisfies PrepareReply, transfer)
  } catch (err) {
    scope.postMessage({ id, ok: false, error: String(err) } satisfies PrepareReply)
  }
}

function pcm(x: Float32Array): TrackData {
  return { blocks: toBlocks(x).map((b) => (b ? b.buffer : null)), length: x.length }
}

async function encodeOpus(x: Float32Array<ArrayBuffer>): Promise<PacketTrack> {
  const parts: Uint8Array[] = []
  const starts: number[] = []
  let description: ArrayBuffer | undefined
  let failure: unknown = null
  const enc = new AudioEncoder({
    output: (chunk, meta) => {
      const d = meta?.decoderConfig?.description
      if (d && !description) description = ArrayBuffer.isView(d) ? new Uint8Array(d.buffer, d.byteOffset, d.byteLength).slice().buffer : new Uint8Array(d as ArrayBuffer).slice().buffer
      const b = new Uint8Array(chunk.byteLength)
      chunk.copyTo(b)
      parts.push(b)
      starts.push(Math.round((chunk.timestamp * OPUS_RATE) / 1e6))
    },
    error: (err) => (failure = err),
  })
  enc.configure({ codec: 'opus', sampleRate: OPUS_RATE, numberOfChannels: 1, bitrate: OPUS_BITRATE })
  const step = OPUS_RATE * 10
  for (let o = 0; o < x.length; o += step) {
    const n = Math.min(step, x.length - o)
    enc.encode(new AudioData({ format: 'f32-planar', sampleRate: OPUS_RATE, numberOfFrames: n, numberOfChannels: 1, timestamp: Math.round((o * 1e6) / OPUS_RATE), data: x.subarray(o, o + n) }))
  }
  await enc.flush()
  enc.close()
  if (failure) throw failure
  const total = parts.reduce((s, p) => s + p.length, 0)
  const bytes = new Uint8Array(total)
  const offsets = new Uint32Array(parts.length)
  const sizes = new Uint32Array(parts.length)
  let o = 0
  parts.forEach((p, k) => {
    bytes.set(p, o)
    offsets[k] = o
    sizes[k] = p.length
    o += p.length
  })
  return { codec: 'opus', rate: OPUS_RATE, description, bytes: bytes.buffer, offsets, sizes, starts: Float64Array.from(starts), packetFrames: 960, frames: x.length, preroll: 4 }
}
