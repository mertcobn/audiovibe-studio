// A whole-sample delay line for INPUT DELAY, OUTPUT PORT DELAY and MONITOR DELAY (RM p40-42,
// p56, p105). Runs in the mixing worklet: no imports, no allocation after the first set().
// A changed delay time jumps, as on the console (no glide between two times).

/** Mixer taps that are also columns (after every other column), for the taps after them (mixWorklet.ts). */
export const MAX_TAP_COLS = 256

export class DelayLine {
  private buf: Float32Array | null = null
  private pos = 0
  private n = 0
  /** Samples of sound still inside the line. */
  private tail = 0

  private readonly max: number

  /** `max`: the longest delay in samples. */
  constructor(max: number) {
    this.max = max
  }

  /** The delay in samples now. */
  get samples(): number {
    return this.n
  }

  /** Delayed sound is still coming out. */
  get ringing(): boolean {
    return this.tail > 0
  }

  set(samples: number): void {
    const n = Math.max(0, Math.min(this.max, Math.round(samples) || 0))
    if (n === this.n) return
    if (n > 0 && !this.buf) this.buf = new Float32Array(this.max + 1)
    this.n = n
    if (n === 0) this.tail = 0
  }

  /** Delays x in place over `frames` samples. */
  process(x: Float32Array, frames: number): void {
    const buf = this.buf
    if (!buf) return
    const len = buf.length
    const n = this.n
    let pos = this.pos
    let any = false
    for (let i = 0; i < frames; i++) {
      const v = x[i]
      if (v !== 0) any = true
      buf[pos] = v
      let r = pos - n
      if (r < 0) r += len
      x[i] = n === 0 ? v : buf[r]
      pos = pos + 1 === len ? 0 : pos + 1
    }
    this.pos = pos
    this.tail = any ? n + frames : Math.max(0, this.tail - frames)
  }
}
