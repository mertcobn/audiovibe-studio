// The files of the USB recorder: what is recorded, written as WAV (16 or 24 bit) or MP3 at the sample rate of RECORDING FORMAT
// (OM p.303) while it comes, and the ID3 tag of an MP3 file that is brought.

const [HALF, STEPS] = [16, 256]
/** Changes the sample rate of sound that comes in pieces: a windowed sinc, 32 samples wide. */
class Rate {
  private step: number
  private table: Float32Array
  private held = new Float32Array(HALF)
  /** Where the next sample is, in samples of `held`. */
  private at = HALF
  private n = HALF
  constructor(from: number, to: number) {
    this.step = from / to
    const cut = Math.min(1, to / from) * 0.97
    this.table = new Float32Array((HALF * 2 + 1) * STEPS + 1)
    for (let i = 0; i < this.table.length; i++) {
      const x = i / STEPS - HALF
      const w = Math.abs(x) >= HALF ? 0 : 0.42 + 0.5 * Math.cos((Math.PI * x) / HALF) + 0.08 * Math.cos((2 * Math.PI * x) / HALF)
      this.table[i] = w * (x === 0 ? cut : Math.sin(Math.PI * x * cut) / (Math.PI * x))
    }
  }
  run(x: Float32Array): Float32Array {
    if (this.step === 1) return x
    const all = new Float32Array(this.n + x.length)
    all.set(this.held.subarray(0, this.n))
    all.set(x, this.n)
    const out = new Float32Array(Math.max(0, Math.ceil((all.length - HALF - this.at) / this.step)))
    let k = 0
    for (; k < out.length && this.at + HALF < all.length; k++, this.at += this.step) {
      const i0 = Math.floor(this.at)
      const f = this.at - i0
      let v = 0
      for (let i = i0 - HALF + 1; i <= i0 + HALF; i++) {
        const p = (i - i0 - f + HALF) * STEPS
        const j = Math.floor(p)
        v += all[i] * (this.table[j] + (this.table[j + 1] - this.table[j]) * (p - j))
      }
      out[k] = v
    }
    const from = Math.max(0, Math.floor(this.at) - HALF)
    this.held = all.slice(from)
    this.n = this.held.length
    this.at -= from
    return out.subarray(0, k)
  }
  /** The last samples, still held for those after them. */
  end(): Float32Array { return this.step === 1 ? new Float32Array(0) : this.run(new Float32Array(HALF)) }
}

const whole = (x: Float32Array, most: number) => Int32Array.from(x, (v) => Math.max(-most - 1, Math.min(most, Math.round(v * (most + 1)))))
interface Mp3 { encodeBuffer(l: Int16Array, r: Int16Array): Uint8Array; flush(): Uint8Array }

export class SongFile {
  private parts: Uint8Array<ArrayBuffer>[] = []
  private rates: [Rate, Rate]
  private rate: number
  private bits: number
  private mp3: Mp3 | null
  private constructor(from: number, rate: number, bits: number, mp3: Mp3 | null) {
    this.rates = [new Rate(from, rate), new Rate(from, rate)]
    this.rate = rate
    this.bits = bits
    this.mp3 = mp3
  }
  /** `format`: a word of REC_FORMATS; `from`: the rate of what comes. The MP3 encoder (LAME) is only fetched for an MP3. */
  static async open(format: string, from: number, rate: number): Promise<SongFile> {
    const [kind, how] = format.split(' ')
    const mp3 = kind === 'MP3' ? new (await import('@breezystack/lamejs')).Mp3Encoder(2, rate, parseInt(how)) as Mp3 : null
    return new SongFile(from, rate, parseInt(how), mp3)
  }
  add(l: Float32Array, r: Float32Array): void { this.write(this.rates[0].run(l), this.rates[1].run(r)) }
  private write(l: Float32Array, r: Float32Array): void {
    if (!l.length) return
    if (this.mp3) { this.parts.push(Uint8Array.from(this.mp3.encodeBuffer(Int16Array.from(whole(l, 32767)), Int16Array.from(whole(r, 32767))))); return }
    const size = this.bits / 8
    const sides = [l, r].map((x) => whole(x, 2 ** (this.bits - 1) - 1))
    const out = new Uint8Array(l.length * 2 * size)
    let at = 0
    for (let i = 0; i < l.length; i++) for (const x of sides) for (let b = 0; b < size; b++) out[at++] = x[i] >> (b * 8)
    this.parts.push(out)
  }
  end(): ArrayBuffer {
    this.write(this.rates[0].end(), this.rates[1].end())
    if (this.mp3) this.parts.push(Uint8Array.from(this.mp3.flush()))
    const n = this.parts.reduce((m, x) => m + x.length, 0)
    const head = this.mp3 ? 0 : 44
    const out = new Uint8Array(head + n)
    if (head) {
      const v = new DataView(out.buffer)
      const word = (at: number, s: string) => [...s].forEach((c, i) => { out[at + i] = c.charCodeAt(0) })
      const frame = this.bits / 4
      word(0, 'RIFF'); v.setUint32(4, 36 + n, true); word(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 2, true)
      v.setUint32(24, this.rate, true); v.setUint32(28, this.rate * frame, true); v.setUint16(32, frame, true); v.setUint16(34, this.bits, true); word(36, 'data'); v.setUint32(40, n, true)
    }
    let at = head
    for (const x of this.parts) { out.set(x, at); at += x.length }
    this.parts = []
    return out.buffer
  }
}

const CODES = ['windows-1252', 'utf-16', 'utf-16be', 'utf-8']
const clean = (s: string) => s.split('\0')[0].trim()
/** Title and artist of an MP3 file: ID3v2.2-2.4 at its start, or ID3v1 at its end. */
export function id3Of(data: ArrayBuffer): { title: string; artist: string } {
  const b = new Uint8Array(data)
  const got = { title: '', artist: '' }
  const word = (at: number, n: number) => String.fromCharCode(...b.subarray(at, at + n))
  const size7 = (at: number) => (b[at] << 21) | (b[at + 1] << 14) | (b[at + 2] << 7) | b[at + 3]
  if (b.length > 10 && word(0, 3) === 'ID3') {
    const ver = b[3]
    const end = Math.min(b.length, 10 + size7(6))
    const long = ver === 2 ? 3 : 4
    const head = ver === 2 ? 6 : 10
    let at = 10
    // an extended header before the frames
    if (b[5] & 0x40 && ver > 2) at += ver === 4 ? size7(10) : new DataView(data).getUint32(10) + 4
    while (at + head < end && b[at]) {
      const id = word(at, long)
      const n = ver === 2 ? (b[at + 3] << 16) | (b[at + 4] << 8) | b[at + 5] : ver === 4 ? size7(at + 4) : new DataView(data).getUint32(at + 4)
      const key = /^TT2|^TIT2/.test(id) ? 'title' : /^TP1|^TPE1/.test(id) ? 'artist' : null
      if (key && n > 1) got[key] ||= clean(new TextDecoder(CODES[b[at + head]] ?? CODES[0]).decode(b.subarray(at + head + 1, Math.min(end, at + head + n))))
      at += head + n
    }
  }
  const old = b.length - 128
  if (old >= 0 && word(old, 3) === 'TAG') {
    const text = (at: number) => clean(new TextDecoder(CODES[0]).decode(b.subarray(old + at, old + at + 30)))
    got.title ||= text(3)
    got.artist ||= text(33)
  }
  return got
}

const KBPS = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320]
/** Bit rate of the first frame of an MP3 (MPEG-1 Layer 3) and its sample rate. */
export function mp3Of(data: ArrayBuffer): { kbps: number; rate: number } | null {
  const b = new Uint8Array(data)
  let at = b[0] === 0x49 && b[1] === 0x44 && b[2] === 0x33 ? 10 + ((b[6] << 21) | (b[7] << 14) | (b[8] << 7) | b[9]) : 0
  for (; at + 4 < b.length; at++) {
    if (b[at] !== 0xff || (b[at + 1] & 0xfe) !== 0xfa) continue
    const [kbps, rate] = [KBPS[b[at + 2] >> 4], [44100, 48000, 32000][(b[at + 2] >> 2) & 3]]
    if (kbps && rate) return { kbps, rate }
  }
  return null
}
