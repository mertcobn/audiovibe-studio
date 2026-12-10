// The stream worker (roadmap B3/B4): holds the source tracks compressed and decodes, with WebCodecs,
// only the part of the song around the playhead (plan.ts), straight into the Rio worklet through
// its stream port. The song starts as soon as its first segment of every track is there; memory
// stays at the compressed files plus ~22 s of 16-bit sound, however long the song is.
/// <reference lib="webworker" />
import { BLOCK, toBlocks } from '../source'
import type { FromWorklet, ToWorklet } from '../rioWorklet'
import { readMp4 } from './mp4'
import { packetAt, type PacketTrack } from './packets'
import { SEG, SEG_BLOCKS, wantedSegments } from './plan'
import type { FromStream, StreamInput, ToStream } from './protocol'
import { resampler, type Resampler } from './resample'

const RATE = 44100
/** Segments decoding at once (all tracks together). */
const AT_ONCE = 6

type Readable =
  | { kind: 'packets'; p: PacketTrack; rs: Resampler }
  | { kind: 'pcm'; blocks: (ArrayBuffer | null)[] }

interface Track {
  id: string
  /** undefined: not arrived yet; null: missing or unreadable. */
  src: Readable | null | undefined
  length: number
  /** Segments the worklet holds. */
  have: Set<number>
  busy: boolean
  decoder: AudioDecoder | null
  job: { a: number; buf: Float32Array; rate: number } | null
}

const scope = self as unknown as DedicatedWorkerGlobalScope
let worklet: MessagePort | null = null
let gen = 0
let tracks: Track[] = []
let pos = 0
let loop = true
let ready = false
let inflight = 0
let wanted = new Set<number>()
let lastProgress = ''

const toMain = (m: FromStream) => scope.postMessage(m)
const toWorklet = (m: ToWorklet, transfer: Transferable[] = []) => worklet?.postMessage(m, transfer)

scope.onmessage = (e: MessageEvent<ToStream>) => {
  const m = e.data
  switch (m.t) {
    case 'port':
      worklet = m.port
      worklet.onmessage = (ev: MessageEvent<FromWorklet>) => {
        if (ev.data.t === 'pos') {
          pos = ev.data.frame
          pump()
        }
      }
      break
    case 'loop':
      loop = m.on
      pump()
      break
    case 'source':
      newSource(m.gen, m.ids)
      break
    case 'track':
      if (m.gen === gen && tracks[m.index]?.src === undefined) {
        setInput(tracks[m.index], m.input)
        finishIfAll()
      }
      break
  }
}

function newSource(g: number, ids: string[]) {
  gen = g
  const old = tracks
  const from = ids.map((id) => old.findIndex((t) => t.id === id))
  for (const t of old) if (!ids.includes(t.id)) t.decoder?.close()
  tracks = ids.map((id, k) => (from[k] >= 0 ? old[from[k]] : { id, src: undefined, length: 0, have: new Set(), busy: false, decoder: null, job: null }))
  if (from.some((i) => i >= 0)) toWorklet({ t: 'reorder', from })
  else {
    toWorklet({ t: 'clear' })
    pos = 0
  }
  ready = false
  lastProgress = ''
  const need = tracks.flatMap((t, k) => (t.src === undefined ? [k] : []))
  toMain({ t: 'need', gen, indices: need })
  finishIfAll()
}

function setInput(t: Track, input: StreamInput) {
  try {
    if (!input) t.src = null
    else if (input.kind === 'pcm') {
      t.src = { kind: 'pcm', blocks: input.blocks }
      t.length = input.length
    } else {
      const p = input.kind === 'mp4' ? readMp4(input.bytes) : input.track
      t.src = { kind: 'packets', p, rs: resampler(p.rate, RATE) }
      t.length = Math.floor((p.frames * RATE) / p.rate)
    }
  } catch (err) {
    console.warn('Stream: unreadable track', t.id, err)
    t.src = null
    t.length = 0
  }
}

function finishIfAll() {
  if (ready || tracks.some((t) => t.src === undefined)) return
  ready = true
  const lengths = tracks.map((t) => (t.src ? t.length : 0))
  toWorklet({ t: 'lengths', lengths })
  toMain({ t: 'meta', gen, lengths, failed: tracks.flatMap((t, k) => (t.src === null ? [k] : [])) })
  pump()
}

/** Drop what is not wanted any more, start decoding what is missing (nearest the playhead first). */
function pump() {
  if (!ready) return
  const song = tracks.reduce((a, t) => Math.max(a, t.length), 0)
  const order = wantedSegments(pos, song, loop)
  wanted = new Set(order)
  tracks.forEach((t, k) => {
    for (const s of t.have) {
      if (wanted.has(s)) continue
      t.have.delete(s)
      toWorklet({ t: 'drop', index: k, first: s * SEG_BLOCKS, count: SEG_BLOCKS })
    }
  })
  outer: for (const s of order) {
    for (const t of tracks) {
      if (inflight >= AT_ONCE) break outer
      if (!t.src || t.busy || t.have.has(s) || s * SEG >= t.length) continue
      void decode(t, s)
    }
  }
  progress()
}

function progress() {
  const at = Math.floor(pos / SEG)
  const live = tracks.filter((t) => t.src && pos < t.length)
  const loaded = live.filter((t) => t.have.has(at)).length
  const key = `${gen}:${loaded}/${live.length}`
  if (key === lastProgress) return
  lastProgress = key
  toMain({ t: 'progress', gen, loaded, total: live.length })
}

async function decode(t: Track, s: number) {
  t.busy = true
  inflight++
  let blocks: (ArrayBuffer | null)[]
  try {
    blocks = await segment(t, s)
  } catch (err) {
    console.warn('Stream: segment failed', t.id, s, err)
    blocks = Array<null>(SEG_BLOCKS).fill(null)
  }
  t.busy = false
  inflight--
  const k = tracks.indexOf(t)
  if (k >= 0 && wanted.has(s) && !t.have.has(s)) {
    t.have.add(s)
    toWorklet({ t: 'blocks', index: k, first: s * SEG_BLOCKS, blocks }, blocks.filter((b): b is ArrayBuffer => b !== null))
  }
  pump()
}

/** The 16-bit blocks of segment `s` of a track. */
async function segment(t: Track, s: number): Promise<(ArrayBuffer | null)[]> {
  const src = t.src!
  const from = s * SEG
  const count = Math.min(SEG, t.length - from)
  if (src.kind === 'pcm') {
    const n = Math.ceil(count / BLOCK)
    return Array.from({ length: n }, (_, k) => src.blocks[s * SEG_BLOCKS + k]?.slice(0) ?? null)
  }
  const { p, rs } = src
  const [a, b] = rs.inputSpan(from, count)
  const job = { a, buf: new Float32Array(b - a), rate: p.rate }
  t.job = job
  const dec = decoderOf(t, p)
  const first = Math.max(0, packetAt(p, a) - p.preroll)
  const last = Math.min(p.sizes.length - 1, packetAt(p, b - 1) + 1)
  for (let i = first; i <= last; i++) {
    dec.decode(new EncodedAudioChunk({
      type: 'key',
      timestamp: Math.round((p.starts[i] * 1e6) / p.rate),
      data: new Uint8Array(p.bytes, p.offsets[i], p.sizes[i]),
    }))
  }
  await dec.flush()
  t.job = null
  return toBlocks(rs.range(job.buf, a, from, count)).map((x) => (x ? x.buffer : null))
}

function decoderOf(t: Track, p: PacketTrack): AudioDecoder {
  if (!t.decoder || t.decoder.state === 'closed') {
    t.decoder = new AudioDecoder({
      output: (d) => {
        const job = t.job
        if (job) {
          const at = Math.round((d.timestamp * job.rate) / 1e6) - job.a
          const n = d.numberOfFrames
          const lo = Math.max(0, -at)
          const hi = Math.min(n, job.buf.length - at)
          if (hi > lo) {
            const tmp = new Float32Array(n)
            d.copyTo(tmp, { planeIndex: 0, format: 'f32-planar' })
            job.buf.set(tmp.subarray(lo, hi), at + lo)
          }
        }
        d.close()
      },
      error: (err) => console.warn('Stream: decoder error', t.id, err),
    })
  } else t.decoder.reset()
  t.decoder.configure({ codec: p.codec, sampleRate: p.rate, numberOfChannels: 1, description: p.description })
  return t.decoder
}
