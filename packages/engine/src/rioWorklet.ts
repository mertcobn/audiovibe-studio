// AudioWorklet: the analog side of the virtual Rio3224-D.
// Plays every source track in sync, applies each input's head amp gain and clips
// at 0 dBFS like the AD converter. One mono output per feed (a track at one input; `map` says which).
//
// Runs in the AudioWorkletGlobalScope, so it may not import anything with side effects.

import { BLOCK_SHIFT, BLOCK } from './source'

declare class AudioWorkletProcessor {
  readonly port: MessagePort
}
declare function registerProcessor(name: string, ctor: new (options: { processorOptions: { tracks: number; outputs: number } }) => AudioWorkletProcessor): void
declare const sampleRate: number

export type ToWorklet =
  | { t: 'track'; index: number; blocks: (ArrayBuffer | null)[]; length: number }
  | { t: 'play' }
  | { t: 'pause' }
  | { t: 'seek'; frame: number }
  | { t: 'loop'; on: boolean }
  | { t: 'gain'; factors: number[] }
  /** Head amp HPF of each output, Hz (0: off): 2nd-order Butterworth, -12 dB/oct, after the AD. */
  | { t: 'hpf'; freqs: number[] }
  /** The track each output plays (-1: silent). */
  | { t: 'map'; tracks: number[] }
  /** A new source: drop every track and go back to the start. */
  | { t: 'clear' }
  /** The same source changed (a channel added or removed): new track k is old track from[k] (-1: none yet). */
  | { t: 'reorder'; from: number[] }
  /** Streaming (stream/worker.ts): the port the stream worker talks on (the messages below, and 'pos' back). */
  | { t: 'port'; port: MessagePort }
  /** Streaming: the length of every track; until a block arrives the worklet waits rather than play past it. */
  | { t: 'lengths'; lengths: number[] }
  /** Streaming: blocks first… of a track (null: silence). */
  | { t: 'blocks'; index: number; first: number; blocks: (ArrayBuffer | null)[] }
  /** Streaming: blocks first… of a track are not needed any more. */
  | { t: 'drop'; index: number; first: number; count: number }
  /** Live: the DAW worker's port (the 'live' messages below, and 'liveFill' back). */
  | { t: 'livePort'; port: MessagePort }
  /** Live DAW sound (daw/worker.ts): files are not played; the track index is the DAW channel (0-143). */
  | { t: 'live'; on: boolean }
  /** Live: the next `frames` samples of these DAW channels (planar); channels not listed are silent. */
  | { t: 'liveBlocks'; frames: number; channels: Uint8Array; data: Int16Array }

/** Position reports, and 'end' when the song ran out with loop off. */
export type FromWorklet = { t: 'pos'; frame: number } | { t: 'end' } | { t: 'peak'; peaks: number[] }

/** Meter updates per second. */
const METER_RATE = 30
/** Live ring per DAW channel (~186 ms); the DAW worker keeps ~10 ms ahead. */
const LIVE_RING = 8192
const LIVE_MASK = LIVE_RING - 1

class RioInputProcessor extends AudioWorkletProcessor {
  /** Per track its blocks: null silence, a hole (undefined) not loaded yet (streaming). */
  private tracks: (Int16Array | null | undefined)[][]
  private lengths: number[] = []
  private length = 0
  private pos = 0
  private playing = false
  private loop = true
  /** Track played by each output, -1 none. */
  private map: Int32Array
  private gain: Float32Array
  private target: Float32Array
  private sinceReport = 0
  private peak: Float32Array
  private sincePeak = 0
  /** HPF per output: biquad coefficients (b0 b1 b2 a1 a2) and state; on[i] false: no filter. */
  private hpfOn: Uint8Array
  private hpfCo: Float64Array
  private hpfZ: Float64Array
  /** The stream worker's port, while streaming. */
  private stream: MessagePort | null = null
  /** Live DAW mode: a ring per DAW channel, one shared write/read count. */
  private live = false
  private liveRings: (Int16Array | undefined)[] = []
  private liveWrite = 0
  private liveRead = 0
  private livePort: MessagePort | null = null
  /** Live: the rings ran dry while sound was flowing, since live mode began. */
  private liveStarved = 0
  private liveFlowing = false
  private sinceFill = 0

  constructor(options: { processorOptions: { tracks: number; outputs: number } }) {
    super()
    const { tracks, outputs } = options.processorOptions
    this.tracks = Array.from({ length: tracks }, () => [])
    this.map = new Int32Array(outputs).fill(-1)
    this.gain = new Float32Array(outputs)
    this.target = new Float32Array(outputs)
    this.peak = new Float32Array(outputs)
    this.hpfOn = new Uint8Array(outputs)
    this.hpfCo = new Float64Array(outputs * 5)
    this.hpfZ = new Float64Array(outputs * 2)
    this.port.onmessage = (e: MessageEvent<ToWorklet>) => this.receive(e.data)
  }

  private receive(m: ToWorklet) {
    switch (m.t) {
      case 'track':
        this.tracks[m.index] = m.blocks.map((b) => (b ? new Int16Array(b) : null))
        this.lengths[m.index] = m.length
        this.length = Math.max(this.length, m.length)
        break
      case 'port':
        this.stream = m.port
        m.port.onmessage = (e: MessageEvent<ToWorklet>) => this.receive(e.data)
        return
      case 'lengths':
        this.lengths = m.lengths.slice()
        this.length = this.lengths.reduce((a, b) => Math.max(a, b), 0)
        for (let i = 0; i < this.lengths.length; i++) this.tracks[i] ??= []
        this.pos = Math.min(this.pos, this.length)
        break
      case 'blocks': {
        const t = (this.tracks[m.index] ??= [])
        m.blocks.forEach((b, k) => (t[m.first + k] = b ? new Int16Array(b) : null))
        return
      }
      case 'livePort':
        this.livePort = m.port
        m.port.onmessage = (e: MessageEvent<ToWorklet>) => this.receive(e.data)
        return
      case 'live':
        this.live = m.on
        this.liveRings = []
        this.liveWrite = this.liveRead = 0
        this.liveStarved = 0
        this.liveFlowing = false
        return
      case 'liveBlocks':
        this.liveBlocks(m.frames, m.channels, m.data)
        return
      case 'drop': {
        const t = this.tracks[m.index]
        if (t) for (let k = 0; k < m.count; k++) t[m.first + k] = undefined
        return
      }
      case 'clear':
        this.tracks = []
        this.lengths = []
        this.length = 0
        this.pos = 0
        break
      case 'reorder': {
        const tracks = this.tracks
        const lengths = this.lengths
        this.tracks = m.from.map((i) => (i >= 0 ? (tracks[i] ?? []) : []))
        this.lengths = m.from.map((i) => (i >= 0 ? (lengths[i] ?? 0) : 0))
        this.length = this.lengths.reduce((a, b) => Math.max(a, b), 0)
        this.pos = Math.min(this.pos, this.length)
        break
      }
      case 'play':
        this.playing = true
        break
      case 'pause':
        this.playing = false
        break
      case 'seek':
        this.pos = Math.max(0, Math.min(this.length, Math.floor(m.frame)))
        break
      case 'loop':
        this.loop = m.on
        break
      case 'gain':
        m.factors.forEach((f, i) => (this.target[i] = f))
        break
      case 'hpf':
        m.freqs.forEach((f, i) => this.setHpf(i, f))
        break
      case 'map':
        m.tracks.forEach((t, i) => (this.map[i] = t))
        break
    }
    this.report()
  }

  private setHpf(i: number, f: number) {
    if (i >= this.hpfOn.length) return
    if (!(f > 0)) {
      this.hpfOn[i] = 0
      this.hpfZ[2 * i] = this.hpfZ[2 * i + 1] = 0
      return
    }
    // cookbook high-pass, Q 1/√2
    const w = (2 * Math.PI * Math.min(f, sampleRate * 0.45)) / sampleRate
    const cw = Math.cos(w)
    const alpha = Math.sin(w) * Math.SQRT1_2
    const a0 = 1 + alpha
    const c = this.hpfCo
    c[5 * i] = (1 + cw) / 2 / a0
    c[5 * i + 1] = -(1 + cw) / a0
    c[5 * i + 2] = (1 + cw) / 2 / a0
    c[5 * i + 3] = (-2 * cw) / a0
    c[5 * i + 4] = (1 - alpha) / a0
    this.hpfOn[i] = 1
  }

  /** The HPF of output i over a rendered quantum, in place. */
  private runHpf(i: number, x: Float32Array, frames: number) {
    const c = this.hpfCo
    const b0 = c[5 * i], b1 = c[5 * i + 1], b2 = c[5 * i + 2], a1 = c[5 * i + 3], a2 = c[5 * i + 4]
    let z1 = this.hpfZ[2 * i]
    let z2 = this.hpfZ[2 * i + 1]
    for (let k = 0; k < frames; k++) {
      const v = x[k]
      const o = b0 * v + z1
      z1 = b1 * v - a1 * o + z2
      z2 = b2 * v - a2 * o
      x[k] = o
    }
    this.hpfZ[2 * i] = Number.isFinite(z1) && Math.abs(z1) > 1e-15 ? z1 : 0
    this.hpfZ[2 * i + 1] = Number.isFinite(z2) && Math.abs(z2) > 1e-15 ? z2 : 0
  }

  private report() {
    const m = { t: 'pos', frame: this.pos } satisfies FromWorklet
    this.port.postMessage(m)
    this.stream?.postMessage(m)
    this.sinceReport = 0
  }

  private liveBlocks(frames: number, channels: Uint8Array, data: Int16Array) {
    // Too far ahead (the worker ran while this thread was stalled): keep the newest.
    if (this.liveWrite + frames - this.liveRead > LIVE_RING) this.liveRead = this.liveWrite + frames - LIVE_RING
    const at = this.liveWrite
    const listed = new Uint8Array(256)
    channels.forEach((c, k) => {
      listed[c] = 1
      const ring = (this.liveRings[c] ??= new Int16Array(LIVE_RING))
      for (let i = 0; i < frames; i++) ring[(at + i) & LIVE_MASK] = data[k * frames + i]
    })
    this.liveRings.forEach((ring, c) => {
      if (ring && !listed[c]) for (let i = 0; i < frames; i++) ring[(at + i) & LIVE_MASK] = 0
    })
    this.liveWrite += frames
  }

  /** Live: one render quantum from the rings; what is not there yet is silence. */
  private processLive(outputs: Float32Array[][], frames: number) {
    const n = this.map.length
    const have = Math.min(frames, this.liveWrite - this.liveRead)
    for (let i = 0; i < n; i++) {
      const ring = this.map[i] >= 0 ? this.liveRings[this.map[i]] : undefined
      if (!ring) continue
      const out = outputs[i][0]
      const g = this.gain[i]
      let peak = this.peak[i]
      for (let k = 0; k < have; k++) {
        const v = (ring[(this.liveRead + k) & LIVE_MASK] / 32767) * g
        const o = v > 1 ? 1 : v < -1 ? -1 : v // AD converter clips at 0 dBFS
        out[k] = o
        const a = o < 0 ? -o : o
        if (a > peak) peak = a
      }
      this.peak[i] = peak
    }
    this.liveRead += have
    // A drop-out: the rings ran dry while sound was flowing (the worker was late), counted once until it flows again.
    if (have < frames && this.liveFlowing) this.liveStarved++
    this.liveFlowing = have === frames
    // Tell the DAW worker how much is queued (~every 6 ms): it tops the rings up on the audio clock.
    if (++this.sinceFill >= 2 && this.livePort) {
      this.sinceFill = 0
      this.livePort.postMessage({ t: 'liveFill', fill: this.liveWrite - this.liveRead, written: this.liveWrite, starved: this.liveStarved })
    }
  }

  /** Streaming: are the blocks of the next `frames` there for every track that plays (else wait for them). */
  private loaded(frames: number): boolean {
    const end = this.pos + frames - 1
    const wrap = end >= this.length && this.loop
    for (let i = 0; i < this.map.length; i++) {
      const t = this.map[i]
      if (t < 0) continue
      const blocks = this.tracks[t]
      const len = this.lengths[t] ?? 0
      if (!blocks) continue
      if (this.pos < len && blocks[this.pos >> BLOCK_SHIFT] === undefined) return false
      if (end < len && blocks[end >> BLOCK_SHIFT] === undefined) return false
      if (wrap && len > 0 && blocks[0] === undefined) return false
    }
    return true
  }

  process(_inputs: Float32Array[][], outputs: Float32Array[][]): boolean {
    const frames = outputs[0][0].length
    const n = this.map.length
    if (this.live) this.processLive(outputs, frames)
    else if (this.playing && this.length > 0 && (!this.stream || this.loaded(frames))) {
      for (let k = 0; k < frames; k++) {
        if (this.pos >= this.length) {
          if (!this.loop) {
            // End of the song: stop and rewind, like a player.
            this.playing = false
            this.pos = 0
            this.port.postMessage({ t: 'end' } satisfies FromWorklet)
            this.report()
            break
          }
          this.pos = 0
        }
        const b = this.pos >> BLOCK_SHIFT
        const o = this.pos & (BLOCK - 1)
        for (let i = 0; i < n; i++) {
          const t = this.map[i]
          if (t < 0) continue
          const blk = this.tracks[t]?.[b]
          if (!blk) continue
          const v = (blk[o] / 32767) * this.gain[i]
          const out = v > 1 ? 1 : v < -1 ? -1 : v // AD converter clips at 0 dBFS
          outputs[i][0][k] = out
          const a = out < 0 ? -out : out
          if (a > this.peak[i]) this.peak[i] = a
        }
        this.pos++
      }
    }
    // Head amp HPF after the AD (the meters read before it). TODO(verify) the HPF's place in the Rio.
    for (let i = 0; i < n; i++) if (this.hpfOn[i] && this.map[i] >= 0) this.runHpf(i, outputs[i][0], frames)
    // Move gains to their targets once per render quantum (no zipper noise at these steps).
    for (let i = 0; i < n; i++) this.gain[i] += (this.target[i] - this.gain[i]) * 0.5
    this.sinceReport += frames
    if (this.sinceReport >= sampleRate / 10) this.report()
    this.sincePeak += frames
    if (this.sincePeak >= sampleRate / METER_RATE) {
      this.port.postMessage({ t: 'peak', peaks: Array.from(this.peak) } satisfies FromWorklet)
      this.peak.fill(0)
      this.sincePeak = 0
    }
    return true
  }
}

registerProcessor('rio-input', RioInputProcessor)
