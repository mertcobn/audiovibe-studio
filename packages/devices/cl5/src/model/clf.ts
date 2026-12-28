// Yamaha CL .CLF file (CL Editor 5.8.1.27 "ALL" file). The layout is not published: it was worked
// out by comparing files that Mert saved from CL Editor, each with one change (docs/kaynaklar/
// cl5-clf-bicimi.md). Big-endian throughout.
//
// File:  record(type 1, 0x28 bytes: 0170 05c0 <block count> 0000 + 32 byte program name)
//        record(type 2, block directory: <id:2> 0000 <absolute offset:4> per block)
//        blocks.
// Record: <type:1> 00 00 00 <size:4> <data:size>.
// Block:  record type 1 (0170 <id:2> <count:2> 0000), record type 2 (index: <id:2> 0000
//         <absolute offset:4> per item), then one record type 3 per item.
// Block 0x10 holds the scenes: items 1 … 300 are the scene memories, item 0xfffe is the current
// memory (the edit buffer). An empty scene is a type 3 record of size 0.

export const CLF_SCENE_BLOCK = 0x10
export const CLF_CURRENT = 0xfffe
export const CLF_SCENE_SIZE = 44644
/** The words of a scene record from its start up to and with the checksum add up to this. */
const SCENE_SUM = 0xcd944d40
const SCENE_SUM_END = 39472 // the checksum is the last word before this offset

export interface ClfBlock {
  id: number
  offset: number
  end: number
}

export class ClfError extends Error {}

const u16 = (b: Uint8Array, o: number) => (b[o] << 8) | b[o + 1]
const u32 = (b: Uint8Array, o: number) => ((b[o] << 24) | (b[o + 1] << 16) | (b[o + 2] << 8) | b[o + 3]) >>> 0

export function readBlocks(b: Uint8Array): ClfBlock[] {
  if (b.length < 0x40 || b[0] !== 1 || u32(b, 4) !== 0x28 || u16(b, 8) !== 0x0170) throw new ClfError('not a CL file')
  if (b[0x30] !== 2) throw new ClfError('no block directory')
  const size = u32(b, 0x34)
  const list: ClfBlock[] = []
  for (let p = 0x38; p < 0x38 + size; p += 8) list.push({ id: u16(b, p), offset: u32(b, p + 4), end: 0 })
  const starts = list.map((x) => x.offset).concat(b.length)
  list.forEach((x, i) => (x.end = starts[i + 1]))
  for (const x of list) if (x.offset < 0x38 + size || x.end > b.length || x.end < x.offset) throw new ClfError('bad block offset')
  return list
}

/** Absolute offset and size of a block item's data (type 3 record), or null when the item is missing. */
export function itemData(b: Uint8Array, blockId: number, itemId: number): { offset: number; size: number } | null {
  const blk = readBlocks(b).find((x) => x.id === blockId)
  if (!blk) return null
  let p = blk.offset
  if (b[p] !== 1) throw new ClfError('bad block head')
  p += 8 + u32(b, p + 4)
  if (b[p] !== 2) throw new ClfError('bad block index')
  const n = u32(b, p + 4)
  for (let q = p + 8; q < p + 8 + n; q += 8) {
    if (u16(b, q) !== itemId) continue
    const at = u32(b, q + 4)
    if (b[at] !== 3) throw new ClfError('bad item')
    return { offset: at + 8, size: u32(b, at + 4) }
  }
  return null
}

/** The current memory (edit buffer) record. */
export function currentScene(b: Uint8Array): number {
  const it = itemData(b, CLF_SCENE_BLOCK, CLF_CURRENT)
  if (!it || it.size !== CLF_SCENE_SIZE) throw new ClfError('no current memory')
  return it.offset
}

export function sceneChecksumOk(b: Uint8Array, rec: number): boolean {
  return sumWords(b, rec, rec + SCENE_SUM_END) === SCENE_SUM
}

export function fixSceneChecksum(b: Uint8Array, rec: number): void {
  const at = rec + SCENE_SUM_END - 4
  const rest = (sumWords(b, rec, rec + SCENE_SUM_END) - u32(b, at)) >>> 0
  const v = (SCENE_SUM - rest) >>> 0
  b[at] = v >>> 24
  b[at + 1] = (v >>> 16) & 0xff
  b[at + 2] = (v >>> 8) & 0xff
  b[at + 3] = v & 0xff
}

function sumWords(b: Uint8Array, from: number, to: number): number {
  let s = 0
  for (let p = from; p < to; p += 4) s = (s + u32(b, p)) >>> 0
  return s
}

// Fields of a scene record (offsets from the record start), from the two sets of sample files.
// Inputs are numbered 0 … 87: CH1-72, then ST IN 1L, 1R … 8L, 8R (ST IN 1 fader checked at 72/73).
// "checked" = two or more channels seen, so the stride is known; "one point" = one channel seen.
export const CLF_FIELD = {
  title: 20, // 16 bytes ASCII
  on: 2402, // bit per input, CH1 = bit 0 of the first byte, 1 = ON (CH1, CH3 checked)
  pan: 2510, // int8 per input, -63 = L63, +63 = R63 (CH1, CH3 checked)
  fader: 2606, // uint16 per input (CH1-9, ST IN 1 L/R checked)
  eqGain: 7372, // int16 per input, 0.1 dB; band LOW, LOW MID, HIGH MID, HIGH every 396 bytes (CH1 all bands, CH3 LOW MID)
  eqFreq: 7372 - 96, // byte per input, 1/12 octave steps, 72 = 1 kHz (CH1 LOW MID; defaults 36/72/96/112)
  eqQ: 7372 - 192, // byte per input, index into the Q table from the top: 23 = 0.70, 14 = 2.0 (CH1 LOW MID)
  send: 10492, // uint16 per input, fader scale; MIX2 at +216 (CH1 and CH3 to MIX1, CH1 to MIX2 checked)
  mixFader: 19138, // uint16 per MIX (MIX1 checked; the 23 after it hold 0 dB)
  stereoFader: 21170, // uint16, STL then STR (checked)
  nameA: 29260, // first 4 characters, 4 bytes per input (CH1, CH3 checked)
  nameB: 29644, // characters 5-8, 4 bytes per input (CH3 checked), zero filled
  haGain: 31516, // dB + 6 (CH1 port 1: +30 → 36, -6 → 0; CH3 port 3: +50 → 56 at +64). Not used: stride unclear
  phantom: 32060, // 1 = +48V (CH1 and CH3, 8 bytes apart). Not used: tied to the port, not the channel
} as const
export const CLF_EQ_BAND_STRIDE = 396
export const CLF_MIX_STRIDE = 216
export const CLF_INPUTS = 88

/**
 * Fader value in the file, 0 … 1023 (0 = -∞). Checked: +10 dB 1023, 0 dB 823, -5 723, -10 623,
 * -20 423, -30 323, -40 223, -50 173, -60 123. So 20 steps per dB down to -20, 10 to -40, 5 to -60.
 * Below -60 dB the steps are spread evenly down to -138 dB at 1. TODO(verify)
 */
export function clfFaderToDb(v: number): number {
  if (v <= 0) return -Infinity
  if (v >= 423) return (Math.min(v, 1023) - 823) / 20
  if (v >= 223) return -20 + (v - 423) / 10
  if (v >= 123) return -40 + (v - 223) / 5
  return -138 + ((v - 1) * 78) / 122
}

export function dbToClfFader(db: number): number {
  if (!(db >= -138)) return 0
  if (db >= -20) return Math.min(1023, Math.round(823 + db * 20))
  if (db >= -40) return Math.round(423 + (db + 20) * 10)
  if (db >= -60) return Math.round(223 + (db + 40) * 5)
  return Math.max(1, Math.round(1 + ((db + 138) * 122) / 78))
}

export const clfFreqToHz = (i: number) => 1000 * 2 ** ((i - 72) / 12)
export const hzToClfFreq = (hz: number) => Math.round(72 + 12 * Math.log2(hz / 1000))

/** Read and write the fields above on a scene record. `rec` is the record's absolute offset. */
export class ClfScene {
  readonly b: Uint8Array
  readonly rec: number
  private readonly v: DataView
  constructor(b: Uint8Array, rec: number) {
    this.b = b
    this.rec = rec
    this.v = new DataView(b.buffer, b.byteOffset, b.byteLength)
  }
  on(i: number) {
    return (this.b[this.rec + CLF_FIELD.on + (i >> 3)] >> (i & 7)) & 1 ? true : false
  }
  setOn(i: number, on: boolean) {
    const at = this.rec + CLF_FIELD.on + (i >> 3)
    this.b[at] = on ? this.b[at] | (1 << (i & 7)) : this.b[at] & ~(1 << (i & 7))
  }
  pan = (i: number) => this.v.getInt8(this.rec + CLF_FIELD.pan + i)
  setPan = (i: number, p: number) => this.v.setInt8(this.rec + CLF_FIELD.pan + i, Math.max(-63, Math.min(63, Math.round(p))))
  fader = (i: number) => this.v.getUint16(this.rec + CLF_FIELD.fader + 2 * i)
  setFader = (i: number, f: number) => this.v.setUint16(this.rec + CLF_FIELD.fader + 2 * i, f)
  /** band 0 = LOW … 3 = HIGH */
  eqGain = (i: number, band: number) => this.v.getInt16(this.rec + CLF_FIELD.eqGain + CLF_EQ_BAND_STRIDE * band + 2 * i) / 10
  setEqGain = (i: number, band: number, db: number) =>
    this.v.setInt16(this.rec + CLF_FIELD.eqGain + CLF_EQ_BAND_STRIDE * band + 2 * i, Math.round(Math.max(-18, Math.min(18, db)) * 10))
  eqFreq = (i: number, band: number) => this.b[this.rec + CLF_FIELD.eqFreq + CLF_EQ_BAND_STRIDE * band + i]
  setEqFreq = (i: number, band: number, idx: number) => (this.b[this.rec + CLF_FIELD.eqFreq + CLF_EQ_BAND_STRIDE * band + i] = idx)
  eqQ = (i: number, band: number) => this.b[this.rec + CLF_FIELD.eqQ + CLF_EQ_BAND_STRIDE * band + i]
  setEqQ = (i: number, band: number, idx: number) => (this.b[this.rec + CLF_FIELD.eqQ + CLF_EQ_BAND_STRIDE * band + i] = idx)
  /** mix 0 = MIX1 */
  send = (i: number, mix: number) => this.v.getUint16(this.rec + CLF_FIELD.send + CLF_MIX_STRIDE * mix + 2 * i)
  setSend = (i: number, mix: number, f: number) => this.v.setUint16(this.rec + CLF_FIELD.send + CLF_MIX_STRIDE * mix + 2 * i, f)
  mixFader = (m: number) => this.v.getUint16(this.rec + CLF_FIELD.mixFader + 2 * m)
  setMixFader = (m: number, f: number) => this.v.setUint16(this.rec + CLF_FIELD.mixFader + 2 * m, f)
  stereoFader = (lr: number) => this.v.getUint16(this.rec + CLF_FIELD.stereoFader + 2 * lr)
  setStereoFader = (lr: number, f: number) => this.v.setUint16(this.rec + CLF_FIELD.stereoFader + 2 * lr, f)
  name(i: number): string {
    const a = this.rec + CLF_FIELD.nameA + 4 * i
    const z = this.rec + CLF_FIELD.nameB + 4 * i
    const bytes = [...this.b.subarray(a, a + 4), ...this.b.subarray(z, z + 4)]
    const end = bytes.indexOf(0)
    return String.fromCharCode(...(end < 0 ? bytes : bytes.slice(0, end))).trimEnd()
  }
  setName(i: number, name: string) {
    const ascii = [...name.slice(0, 8)].map((c) => { const n = c.charCodeAt(0); return n >= 32 && n < 127 ? n : 63 })
    while (ascii.length < 8) ascii.push(ascii.length < 4 ? 32 : 0) // short names: TODO(verify) the padding of the first 4
    this.b.set(ascii.slice(0, 4), this.rec + CLF_FIELD.nameA + 4 * i)
    this.b.set(ascii.slice(4), this.rec + CLF_FIELD.nameB + 4 * i)
  }
}
