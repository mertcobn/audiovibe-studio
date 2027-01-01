// The small faults of the real console that the sound shows: the delay a rack insert adds and the
// clicks of the head amp PAD and of a lost word clock. Runs in the mixing worklet: no imports.

/**
 * Delay a GEQ, PEQ, Automixer or premium unit adds to the channel it is inserted on (OM p54: a GEQ
 * or an effect delays the signal; mixed with an undelayed path it combs). TODO(verify): Yamaha
 * publishes no value; 0.5 ms puts the first notch at 1 kHz.
 */
export const RACK_INSERT_MS = 0.5

/** Seconds of one click, its level, and the average clicks per second with no valid word clock. TODO(verify) */
const CLICK_S = 0.003
const CLICK_LEVEL = 0.06
const CRACKLE_RATE = 7

/** A short noise burst that dies away; adds nothing when none is running. */
export class Click {
  private left = 0
  private seed = 1
  private readonly len: number

  constructor(rate: number) {
    this.len = Math.max(1, Math.round(CLICK_S * rate))
  }

  trigger(): void {
    this.left = this.len
  }

  get running(): boolean {
    return this.left > 0
  }

  /** Adds the burst to x. */
  add(x: Float32Array, frames: number): void {
    for (let i = 0; i < frames && this.left > 0; i++, this.left--) {
      const g = this.left / this.len
      x[i] += CLICK_LEVEL * g * g * this.noise()
    }
  }

  /** -1 … 1, the same row of numbers every time. */
  noise(): number {
    this.seed = (this.seed * 16807) % 2147483647
    return (this.seed / 2147483647) * 2 - 1
  }
}

/** The word clock of a console: crackle while there is no valid clock, one noise when it changes. */
export class ClockFault {
  private ok = true
  private readonly click: Click
  private readonly rate: number
  private readonly buf = new Float32Array(1024)

  constructor(rate: number) {
    this.rate = rate
    this.click = new Click(rate)
  }

  set(ok: boolean): void {
    this.ok = ok
    this.click.trigger()
  }

  /** This render quantum's noise, or null: every played output adds the same. */
  tick(frames: number): Float32Array | null {
    if (!this.ok && (this.click.noise() + 1) / 2 < (CRACKLE_RATE * frames) / this.rate) this.click.trigger()
    if (!this.click.running) return null
    this.buf.fill(0, 0, frames)
    this.click.add(this.buf, frames)
    return this.buf
  }
}

/** Packets lost per second when the Dante latency is too short for the network, and how long the sound is gone. TODO(verify) */
const LATE_RATE = 4
const LATE_S = 0.012

/**
 * Dante packets that arrive after the latency time: the receiver has nothing to play, the sound drops
 * out for a moment (RM p228: "if a problem occurs, select 5.0 ms"). The same gaps on every input.
 */
export class LatePackets {
  private left = 0
  private readonly pick: Click
  private readonly rate: number
  private readonly buf = new Float32Array(1024)

  constructor(rate: number) {
    this.rate = rate
    this.pick = new Click(rate)
  }

  /** This render quantum's gain: 1, or 0 inside a gap. */
  tick(frames: number): Float32Array {
    if (this.left <= 0 && (this.pick.noise() + 1) / 2 < (LATE_RATE * frames) / this.rate) this.left = Math.round(LATE_S * this.rate)
    for (let i = 0; i < frames; i++) this.buf[i] = this.left-- > 0 ? 0 : 1
    return this.buf
  }
}
