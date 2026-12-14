// Live DAW sound in the browser (spec §6.3): frames from every hub land on one 44.1 kHz timeline (the
// DAW's position, so channels from different hubs stay in phase), are held ~100 ms against network and
// scheduling jitter, and are read out with a tiny rate correction (±200 ppm, cubic interpolation) so
// the DAW's and the browser's audio clocks can differ without the buffer running dry or growing.
import type { DawFrame } from './frame'

const RATE = 44100
const RING = 1 << 15 // ~0.74 s per channel
const MASK = RING - 1
/** More than this ahead of the target (a burst after a stall): skip to the newest audio. */
const MAX_EXCESS = 4410
/** Position jumps further than this (DAW seek, loop, a new song): start over there. */
const JUMP = RATE
/** A channel absent this long is dropped. */
const IDLE = RATE / 2
const FADE = 220 // 5 ms
/**
 * Audio held against jitter (ms). Mert prefers smooth over fast (13 Dec 2026): 60 dropped out 5× in a 10 min
 * 72-channel soak; 150 covers the plugin hub's longest wait for a late track (Hub.cpp kMaxWait).
 */
export const TARGET_MS = 150
const MAX_PPM = 200e-6
/** Fill error (s) inside which the controller holds its correction. */
const DEADBAND = 0.004
const KP = 0.1
const KI = 0.01
/** Smoothing of the measured fill, s. */
const SMOOTH = 1

interface Channel {
  buf: Int16Array
  first: number
  written: number
}

export interface LivePull {
  channels: Uint8Array
  /** Planar: channel k's n samples at data[k*n .. (k+1)*n). */
  data: Int16Array
}

export class LiveBuffer {
  /** Drop-outs since this buffer started playing (each one fades out, waits for the target, fades in). */
  underruns = 0
  private readonly target: number
  private chans = new Map<number, Channel>()
  private writeEnd = -1
  private read = 0
  private waiting = true
  private fadeIn = false
  private smoothed: number
  private integral = 0
  private rate = 1
  private firstOut = 0
  /** Per pull: the sample index and the four interpolation weights of each output sample. */
  private idx = new Float64Array(0)
  private w = new Float64Array(0)
  private m = new Int32Array(0)

  constructor(o: { targetMs?: number; rate?: number } = {}) {
    this.target = Math.round(((o.targetMs ?? TARGET_MS) / 1000) * (o.rate ?? RATE))
    this.smoothed = this.target
  }

  push(f: DawFrame, _nowMs: number): void {
    if (!f.frames) return
    const end = f.pos + f.frames
    if (this.writeEnd < 0 || f.pos > this.writeEnd + JUMP || end < this.read - JUMP) this.reset(f.pos)
    f.channels.forEach((c, k) => {
      let ch = this.chans.get(c)
      if (!ch) {
        ch = { buf: new Int16Array(RING), first: f.pos, written: f.pos }
        this.chans.set(c, ch)
      }
      // A gap since this channel's last frame (it was silent): zeros, not what the ring held before.
      for (let p = Math.max(ch.written, f.pos - RING); p < f.pos; p++) ch.buf[p & MASK] = 0
      const src = f.data.subarray(k * f.frames, (k + 1) * f.frames)
      for (let i = 0; i < f.frames; i++) ch.buf[(f.pos + i) & MASK] = src[i]
      ch.first = Math.min(ch.first, f.pos)
      ch.written = Math.max(ch.written, end)
    })
    this.writeEnd = Math.max(this.writeEnd, end)
  }

  /** n samples per active channel, or null while (re)filling to the target. */
  pull(n: number): LivePull | null {
    if (this.writeEnd < 0) return null
    let fill = this.writeEnd - this.read
    if (this.waiting) {
      // Start once the target is still there after this read (the controller holds the fill after reads).
      if (fill < this.target + n) return null
      this.waiting = false
      this.fadeIn = true
      this.read = Math.round(this.read)
      this.firstOut = this.read
      this.smoothed = this.target
    }
    if (fill > this.target + n + MAX_EXCESS) {
      // A burst after a stall (hidden tab, busy machine): play the newest audio, not the backlog.
      this.read = this.writeEnd - this.target - n
      this.smoothed = this.target
      fill = this.target + n
    }
    const channels = this.activeChannels()
    if (!channels.length) return null
    const ratio = this.rate
    const avail = Math.max(0, Math.floor((fill - 3) / ratio))
    const underrun = avail < n
    const data = new Int16Array(channels.length * n)
    const count = underrun ? Math.min(n, avail) : n
    const lo = Math.floor(this.read) - 1
    const hi = Math.floor(this.read + (count - 1) * ratio) + 2
    // Where and how to interpolate is the same for every channel: worked out once per pull (Catmull-Rom
    // weights, with the fades folded in), then each channel is four multiplies per sample.
    if (this.idx.length < n) {
      this.idx = new Float64Array(n)
      this.w = new Float64Array(4 * n)
      this.m = new Int32Array(4 * n)
    }
    const idx = this.idx, w = this.w, m = this.m
    for (let i = 0; i < count; i++) {
      const t = this.read + i * ratio
      const j = Math.floor(t)
      const x = t - j
      let g = 1
      if (i < FADE && this.fadeIn) g = i / FADE
      if (underrun && i >= avail - FADE) g *= Math.max(0, (avail - 1 - i) / FADE)
      const x2 = x * x, x3 = x2 * x
      idx[i] = j
      m[4 * i] = (j - 1) & MASK
      m[4 * i + 1] = j & MASK
      m[4 * i + 2] = (j + 1) & MASK
      m[4 * i + 3] = (j + 2) & MASK
      w[4 * i] = g * 0.5 * (-x3 + 2 * x2 - x)
      w[4 * i + 1] = g * (x === 0 ? 1 : 0.5 * (3 * x3 - 5 * x2 + 2))
      w[4 * i + 2] = g * 0.5 * (-3 * x3 + 4 * x2 + x)
      w[4 * i + 3] = g * 0.5 * (x3 - x2)
    }
    channels.forEach((c, k) => {
      const ch = this.chans.get(c)!
      const out = data.subarray(k * n, (k + 1) * n)
      const buf = ch.buf
      // Fast path (nearly always): every sample read is in the ring, no bounds checks per sample.
      const inside = lo >= ch.first && hi < ch.written && lo >= ch.written - RING
      // Int16Array stores truncate toward zero: ±0.5 rounds to nearest.
      if (inside) {
        for (let i = 0, q = 0; i < count; i++, q += 4) {
          const v = w[q] * buf[m[q]] + w[q + 1] * buf[m[q + 1]] + w[q + 2] * buf[m[q + 2]] + w[q + 3] * buf[m[q + 3]]
          out[i] = v >= 32767 ? 32767 : v <= -32768 ? -32768 : v + (v < 0 ? -0.5 : 0.5)
        }
      } else {
        for (let i = 0, q = 0; i < count; i++, q += 4) {
          const j = idx[i]
          const v = w[q] * this.at(ch, j - 1) + w[q + 1] * this.at(ch, j) + w[q + 2] * this.at(ch, j + 1) + w[q + 3] * this.at(ch, j + 2)
          out[i] = v >= 32767 ? 32767 : v <= -32768 ? -32768 : v + (v < 0 ? -0.5 : 0.5)
        }
      }
    })
    this.fadeIn = false
    if (underrun) {
      this.underruns++
      this.read = this.writeEnd
      this.waiting = true
      this.integral = 0
      this.rate = 1
    } else {
      this.read += n * ratio
      this.control(n / RATE)
    }
    return { channels: new Uint8Array(channels), data }
  }

  /** End of the timeline written so far (-1 before the first frame). */
  end(): number {
    return this.writeEnd
  }

  fillMs(): number {
    return this.writeEnd < 0 ? 0 : ((this.writeEnd - this.read) / RATE) * 1000
  }

  ratio(): number {
    return this.rate
  }

  /** Channels heard in the last 0.5 s, ascending. */
  activeChannels(): number[] {
    const out: number[] = []
    for (const [c, ch] of this.chans) {
      if (ch.written > this.read - IDLE) out.push(c)
      else this.chans.delete(c)
    }
    return out.sort((a, b) => a - b)
  }

  /** Timeline position of the first sample after the last (re)start (tests). */
  debugFirstPos(): number {
    return this.firstOut
  }

  private at(ch: Channel, p: number): number {
    return p < ch.first || p >= ch.written || p < ch.written - RING ? 0 : ch.buf[p & MASK]
  }

  private control(dt: number): void {
    const fill = this.writeEnd - this.read
    this.smoothed += (fill - this.smoothed) * Math.min(1, dt / SMOOTH)
    const err = (this.smoothed - this.target) / RATE
    let p = 0
    if (Math.abs(err) > DEADBAND) {
      p = KP * err
      this.integral += err * dt
      this.integral = Math.max(-MAX_PPM / KI, Math.min(MAX_PPM / KI, this.integral))
    }
    const adj = Math.max(-MAX_PPM, Math.min(MAX_PPM, p + KI * this.integral))
    this.rate = 1 + adj
  }

  private reset(pos: number): void {
    this.chans.clear()
    this.writeEnd = pos
    this.read = pos
    this.waiting = true
    this.integral = 0
    this.rate = 1
    this.smoothed = this.target
  }
}
