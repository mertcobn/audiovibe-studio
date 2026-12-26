// Time code from outside (EVENT LIST › SOURCE, OM p.334): MIDI time code, and the SMPTE time code that is a sound at TC IN.

/** Hours, minutes, seconds, frames; `late`: frames gone by since then. */
export interface TcRead { parts: number[]; late: number }

export class MtcReader {
  private bits = 0
  private next = 0
  /** Two frames of quarter frames make a time; a full frame message is one at once. */
  feed(b: readonly number[]): TcRead | null {
    if (b[0] === 0xf0 && b[1] === 0x7f && b[3] === 1 && b[4] === 1 && b.length >= 10) return { parts: [b[5] & 31, b[6], b[7], b[8]], late: 0 }
    if (b[0] !== 0xf1) return null
    const piece = b[1] >> 4
    if (piece === 0) this.bits = this.next = 0
    if (piece !== this.next) { this.next = -1; return null }
    // eight nibbles: frames, seconds, minutes, hours, low before high
    this.bits += (b[1] & 15) * 16 ** piece
    this.next++
    if (piece < 7) return null
    const byte = (i: number) => Math.floor(this.bits / 256 ** i) % 256
    return { parts: [byte(3) & 31, byte(2) & 63, byte(1) & 63, byte(0) & 31], late: 1.75 }
  }
}

/** The end of every frame of SMPTE time code. */
const SYNC = [0, 0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 1]
/** Where units and tens stand among the 80 bits: hours, minutes, seconds, frames. */
const FIELDS = [[48, 56, 2], [32, 40, 3], [16, 24, 3], [0, 8, 2]]
/** The 80 bits of a time. */
export function ltcBits(parts: number[]): number[] {
  const bits = Array<number>(64).fill(0)
  FIELDS.forEach(([units, tens, wide], i) => {
    for (let k = 0; k < 4; k++) bits[units + k] = ((parts[i] % 10) >> k) & 1
    for (let k = 0; k < wide; k++) bits[tens + k] = (Math.floor(parts[i] / 10) >> k) & 1
  })
  return [...bits, ...SYNC]
}

/** Biphase mark: the level turns at every bit, and once more in the middle of a 1. */
export class LtcReader {
  /** Samples of a bit, followed as the code speeds up and slows down. */
  private bit: number
  private since = 0
  private high = false
  private peak = 0
  private half = false
  private bits: number[] = []
  constructor(rate: number) { this.bit = rate / (27 * 80) }
  feed(x: Float32Array, got: (parts: number[]) => void): void {
    for (const v of x) {
      this.since++
      this.peak = Math.max(Math.abs(v), this.peak * 0.9995)
      const edge = Math.max(0.002, this.peak * 0.2)
      if (this.high ? v > -edge : v < edge) continue
      this.high = !this.high
      const n = this.since
      this.since = 0
      const short = n < this.bit * 0.75
      const now = short ? n * 2 : n
      if (now < this.bit * 0.6 || now > this.bit * 1.6) { this.half = false; this.bits = []; continue }
      this.bit += (now - this.bit) * 0.05
      if (!short) { this.half = false; this.put(0, got) } else if (this.half) { this.half = false; this.put(1, got) } else this.half = true
    }
  }
  private put(b: number, got: (parts: number[]) => void): void {
    this.bits.push(b)
    if (this.bits.length > 80) this.bits.shift()
    if (this.bits.length < 80 || SYNC.some((v, i) => this.bits[64 + i] !== v)) return
    const read = (from: number, n: number) => { let v = 0; for (let k = 0; k < n; k++) v |= this.bits[from + k] << k; return v }
    const parts = FIELDS.map(([units, tens, wide]) => read(tens, wide) * 10 + read(units, 4))
    this.bits = []
    if (parts[0] < 24 && parts[1] < 60 && parts[2] < 60 && parts[3] < 30) got(parts)
  }
}
