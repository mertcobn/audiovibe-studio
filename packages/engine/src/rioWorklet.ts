// AudioWorklet: the analog side of the virtual Rio3224-D.
// Plays every source track in sync, applies each input's head amp gain and clips
// at 0 dBFS like the AD converter. One mono output per track.
//
// Runs in the AudioWorkletGlobalScope, so it may not import anything with side effects.

import { BLOCK_SHIFT, BLOCK } from './source'

declare class AudioWorkletProcessor {
  readonly port: MessagePort
}
declare function registerProcessor(name: string, ctor: new (options: { processorOptions: { tracks: number } }) => AudioWorkletProcessor): void
declare const sampleRate: number

export type ToWorklet =
  | { t: 'track'; index: number; blocks: (ArrayBuffer | null)[]; length: number }
  | { t: 'play' }
  | { t: 'pause' }
  | { t: 'seek'; frame: number }
  | { t: 'loop'; on: boolean }
  | { t: 'gain'; factors: number[] }

/** Position reports, and 'end' when the song ran out with loop off. */
export type FromWorklet = { t: 'pos'; frame: number } | { t: 'end' } | { t: 'peak'; peaks: number[] }

/** Meter updates per second. */
const METER_RATE = 30

class RioInputProcessor extends AudioWorkletProcessor {
  private tracks: (Int16Array | null)[][]
  private length = 0
  private pos = 0
  private playing = false
  private loop = true
  private gain: Float32Array
  private target: Float32Array
  private sinceReport = 0
  private peak: Float32Array
  private sincePeak = 0

  constructor(options: { processorOptions: { tracks: number } }) {
    super()
    const n = options.processorOptions.tracks
    this.tracks = Array.from({ length: n }, () => [])
    this.gain = new Float32Array(n)
    this.target = new Float32Array(n)
    this.peak = new Float32Array(n)
    this.port.onmessage = (e: MessageEvent<ToWorklet>) => this.receive(e.data)
  }

  private receive(m: ToWorklet) {
    switch (m.t) {
      case 'track':
        this.tracks[m.index] = m.blocks.map((b) => (b ? new Int16Array(b) : null))
        this.length = Math.max(this.length, m.length)
        break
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
    }
    this.report()
  }

  private report() {
    this.port.postMessage({ t: 'pos', frame: this.pos } satisfies FromWorklet)
    this.sinceReport = 0
  }

  process(_inputs: Float32Array[][], outputs: Float32Array[][]): boolean {
    const frames = outputs[0][0].length
    const n = this.tracks.length
    if (this.playing && this.length > 0) {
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
          const blk = this.tracks[i][b]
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
