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

// Fields of a scene record (offsets from the record start). Only CH1 (and the CH1/CH2 fader pair)
// is checked against a file; the array layout for the other channels is TODO(verify) until the
// second set of sample files (13 … 18) arrives.
export const CLF_FIELD = {
  title: 20, // 16 bytes ASCII
  on: 2402, // bit per channel, CH1 = bit 0 of the first byte, 1 = ON
  fader: 2606, // uint16 per channel, CH2 at +2 (checked)
  pan: 2510, // int8, +63 = R63
  eqBand2Gain: 7768, // int16, 0.1 dB
  mix1Send: 10492, // uint16, fader scale
  name: 29260, // 4 ASCII bytes per channel (checked for CH1 … CH15)
  haGain: 31516, // dB + 6
  phantom: 32060, // 1 = +48V on
} as const

/** Fader value in the file: 20 steps per dB near the top. -10 dB = 623, -20 dB = 423 (checked). */
export const CLF_FADER_0DB = 823 // TODO(verify): from the 20 steps per dB slope, not a file
