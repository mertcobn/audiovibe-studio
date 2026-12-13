// Live DAW sound in the browser (spec §6.3): frames from every hub land on one 44.1 kHz timeline (the
// DAW's position, so channels from different hubs stay in phase), are held ~60 ms against network and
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

  constructor(o: { targetMs?: number; rate?: number } = {}) {
    this.target = Math.round(((o.targetMs ?? 60) / 1000) * (o.rate ?? RATE))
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
    channels.forEach((c, k) => {
      const ch = this.chans.get(c)!
      const out = data.subarray(k * n, (k + 1) * n)
      for (let i = 0; i < n; i++) {
        if (underrun && i >= avail) break
        const t = this.read + i * ratio
        const j = Math.floor(t)
        const x = t - j
        const y0 = this.at(ch, j - 1), y1 = this.at(ch, j), y2 = this.at(ch, j + 1), y3 = this.at(ch, j + 2)
        let v = x === 0 ? y1 : y1 + 0.5 * x * (y2 - y0 + x * (2 * y0 - 5 * y1 + 4 * y2 - y3 + x * (3 * (y1 - y2) + y3 - y0)))
        if (this.fadeIn && i < FADE) v *= i / FADE
        if (underrun && i >= avail - FADE) v *= Math.max(0, (avail - 1 - i) / FADE)
        out[i] = v > 32767 ? 32767 : v < -32768 ? -32768 : Math.round(v)
      }
    })
    this.fadeIn = false
    if (underrun) {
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
