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

// Fields of a scene record. Offsets are from the record start: 20 more than the MEMAPI data offsets of
// show-file-skills (github.com/michaelkeithlewis/show-file-skills, MIT, references/FORMAT.md 3.2-3.8).
// "own" = seen in Mert's CL Editor samples; "load" = their written files loaded in CL Editor;
// "save" = their CL Editor saves only. Inputs are slots 0 … 95: CH1-72, ST IN 1L, 1R … 8R, 8 unused.
const M = 20
export const CLF_FIELD = {
  title: 20, // 16 bytes ASCII
  haPhantom: M + 1373, // OMNI 1-8 +48V, bit per port (load)
  haGain: M + 1377, // OMNI 1-8 gain, u8 dB + 6 (load)
  muteEngaged: M + 1264, // mute group 1-8 on, 1-byte mask (save)
  insertOn: M + 1962, // mask (save)
  insertPoint: M + 1974, // u8: 0 PRE EQ, 1 PRE FADER, 2 POST ON (save)
  directOn: M + 2070, // mask (save)
  directPoint: M + 2082, // u8: 0 PRE HPF, 1 PRE EQ, 2 PRE FADER, 3 POST ON (save)
  directLevel: M + 2178, // u16 fader rule (save)
  on: M + 2382, // mask, 1 = ON (own, load)
  pan: M + 2490, // i8, -63 … +63 (own)
  fader: M + 2586, // u16 fader rule (own, load)
  delayOn: M + 2778, // mask (save)
  delayTime: M + 2806, // u16, ms x 100 (save)
  att: M + 3404, // i16, dB x 10 (save)
  lcr: M + 1445, // mask, 1 = LCR (save)
  dyn1KeyIn: M + 3836, // u8: 0 SELF PRE EQ, 1 SELF POST EQ, 2-5 MIX OUT 21-24, 6-13 the 8 channels of the block (save)
  dyn2KeyIn: M + 5336, // u8, the same list (save)
  dyn1On: M + 3704, // mask (save)
  dyn1Type: M + 3716, // u8, DynType order (save)
  dyn1Attack: M + 4232, // u8 ms (save)
  dyn1Range: M + 4328, // i8 dB (save)
  dyn1Hold: M + 4424, // u8 time ladder (save)
  dyn1Decay: M + 4520, // u8 time ladder (save)
  dyn2On: M + 5204, // mask (save)
  dyn2Type: M + 5216, // u8 (save)
  dyn2Gain: M + 6212, // u8 dB x 10 (save)
  dyn2Knee: M + 6308, // u8: 0 hard, 1-5 (save)
  hpfOn: M + 6692, // mask (load)
  hpfFreq: M + 6704, // u8 index, CLF_HPF_HZ (load)
  eqOn: M + 6920, // mask (save)
  eqLowType: M + 6932, // u8: 0 PEQ, 1 shelf (save)
  eqHighType: M + 7028, // u8: 0 PEQ, 1 shelf (save), 2 LPF (own: CH46)
  eqGain: 7372, // i16 dB x 10; LOW, LOW MID, HIGH MID, HIGH every 396 bytes (own)
  eqFreq: 7372 - 96, // u8, 1/12 octave, 72 = 1 kHz (own)
  eqQ: 7372 - 192, // u8, Q table from the top: 23 = 0.70, 14 = 2.0 (own)
  muteAssign: M + 9908, // 8 masks, group g at +12(g-1) (load)
  dcaAssign: M + 10004, // 16 masks, DCA d at +12(d-1) (load)
  toSt: 10216, // mask, TO ST (tahmin: right after the DCA masks, all on in 01-bos) TODO(verify)
  toMono: 10228, // mask, TO MONO (tahmin: all off in 01-bos) TODO(verify)
  send: M + 10448, // MIX m at +216(m-1): ON mask, PRE mask, 96 x u16 levels (own, save)
  mixOn: M + 19091, // 3-byte mask (save)
  mixFader: M + 19118, // u16 per mix (own, save)
  mixPan: M + 20627, // i8 per mix (save)
  mtxOn: M + 20771, // 1-byte mask (save)
  mtxFader: M + 20780, // u16 per matrix (save)
  stOn: M + 21146, // u8: bit 0 ST L, 1 ST R, 2 MONO (save)
  stFader: M + 21150, // u16 ST L, ST R, MONO (own, save)
  dcaOff: M + 21389, // u16, bit n-1 set = DCA n off (save)
  dcaFader: M + 21458, // u16 per DCA (save)
  dcaName: M + 21524, // 16 names (load)
  nameA: M + 29240, // input names, 96 (own, load)
  nameB: M + 29240 + 384,
  mixName: M + 30604, // 24 names (load)
  mtxName: M + 30796, // 8 names (load)
  stName: M + 30860, // ST L, ST R, MONO (load)
  muteName: M + 34392, // 8 names (load)
  // own samples (Mert's CL Editor files 13-24):
  dyn1Threshold: 4924, // i16 dB x 10 per slot (CH41 -50)
  dyn2Attack: 5752, // u8 ms (CH44 80)
  dyn2Release: 6040, // u8 time ladder, slow (CH45 500 ms → 55)
  dyn2Ratio: 6136, // u8 index on the 16-step ratio list (CH43 8:1 → 12)
  dyn2Threshold: 6424, // i16 dB x 10 (CH42 -30)
  inPatch: M + 28971, // u8 per slot, CLF_PATCH codes (FORMAT.md 3.4; 01-bos: 1-72, ST IN 123-138)
  inIcon: M + 30008, // u8 icon code = CHANNEL_ICONS index (FORMAT.md 3.3)
  inColor: M + 30104, // u8 colour code = CHANNEL_COLORS index (CH49 red → 6, own)
  mixIcon: M + 30884,
  mixColor: M + 30908,
  mtxIcon: M + 30932,
  mtxColor: M + 30940,
  stIcon: M + 30948,
  stColor: M + 30951,
  // outputs (FORMAT.md 3.8 save cells, + 20; struct walks checked against 01-bos defaults)
  mixPair: M + 19166, // 3-byte mask, stereo pair (save)
  mixAtt: M + 19170, // i16 per mix, dB x 10 (save)
  mixLcr: M + 18935, // 3-byte mask (save)
  mixToSt: M + 20621, // 3-byte mask (save)
  mixCompOn: M + 19245, // 3-byte mask
  mixCompAttack: M + 19377, // u8 ms
  mixCompRelease: M + 19449, // u8 ladder
  mixCompRatio: M + 19473, // u8 ratio index
  mixCompGain: M + 19497, // u8 dB x 10
  mixCompKnee: M + 19521, // u8
  mixCompThreshold: M + 19546, // i16 dB x 10
  mixEqOn: M + 19624, // 3-byte mask
  mixEqLowType: M + 19627, // u8 per mix: 0 PEQ, 1 shelf
  mixEqHighType: M + 19651,
  mixToMtx: M + 20089, // MATRIX t: ON mask (3), PRE mask (3), 24 x u16 levels at the next even byte
  mixDca: M + 20681, // 3-byte mask per DCA
  mixMute: M + 20657, // 3-byte mask per mute group
  mtxAtt: M + 20798, // i16
  mtxCompOn: M + 20823, // mask
  mtxCompAttack: M + 20867,
  mtxCompRelease: M + 20891,
  mtxCompRatio: M + 20899,
  mtxCompGain: M + 20907,
  mtxCompKnee: M + 20915,
  mtxCompThreshold: M + 20924, // i16
  mtxEqOn: M + 20950, // mask
  mtxDca: M + 21112, // 1-byte mask per DCA
  mtxMute: M + 21104, // 1-byte mask per group
  stInsertOn: M + 21142, // u8 bits ST L, ST R
  stBalance: M + 21147, // i8 ST L, ST R
  stCompAttack: M + 21187, // u8 L, R, MONO
  stCompRelease: M + 21196,
  stCompRatio: M + 21199,
  stCompGain: M + 21202,
  stCompKnee: M + 21205,
  stCompThreshold: M + 21208, // i16 L, R, MONO
  stToMtx: M + 21287, // MATRIX t: ON bits (1), PRE bits (1), 3 x u16 levels at the next even byte (t = 1 saved)
  stDca: M + 21373, // u8 per DCA, bits L, R, MONO? (save: L and R)
  stMute: M + 21365,
  // output patch: u16 source code per port (own: 01-bos holds the factory patch)
  outOmni: 30220, // OMNI OUT 1-8
  outDante: 30252, // DANTE 1-64
  outSlot: 30380, // SLOT s output n at + 2((n - 1) x 3 + s - 1)
  outFxInL: 30552, // FX 1L … 8L (TODO(verify): R)
  outDigRec: 30616, // DIGITAL OUT L, R, REC IN L, R (TODO(verify): order)
  // head amps of the Dante I/O inputs, 256 ports p = 0 … 255 (own: DANTE 1, 3, 47, 48 seen)
  extHaGain: 31516, // u8 dB + 6 at (p % 8) x 32 + p div 8
  extPhantom: 32060, // bit (p div 8) % 8 of byte (p % 8) x 4 + p div 64
} as const
export const CLF_EQ_BAND_STRIDE = 396
export const CLF_MIX_STRIDE = 216
export const CLF_INPUTS = 88

/**
 * Fader rule, 0 … 1023 (0 = -∞), shown by CL Editor (show-file-skills FORMAT.md 3.5; our samples agree from
 * +10 to -60 dB): 1-15 → -141 + 3v, 15-33 → -111 + v, 33-223 → -78 + 0.2(v - 33), 223-423 → -40 + 0.1(v - 223),
 * 423-1023 → 0.05(v - 823).
 */
export function clfFaderToDb(v: number): number {
  if (v <= 0) return -Infinity
  if (v >= 423) return (Math.min(v, 1023) - 823) / 20
  if (v >= 223) return -40 + (v - 223) / 10
  if (v >= 33) return -78 + (v - 33) / 5
  if (v >= 15) return -111 + v
  return -141 + 3 * v
}

export function dbToClfFader(db: number): number {
  if (!(db >= -138)) return 0
  if (db >= -20) return Math.min(1023, Math.round(823 + db * 20))
  if (db >= -40) return Math.round(223 + (db + 40) * 10)
  if (db >= -78) return Math.round(33 + (db + 78) * 5)
  if (db >= -96) return Math.round(db + 111)
  return Math.max(1, Math.round((db + 141) / 3))
}

/**
 * EQ and HPF frequency index: 1/12 octave steps on the R40 preferred numbers, 4 = 20 Hz, 36 = 125 Hz,
 * 72 = 1 kHz, 124 = 20 kHz. The HPF list read in CL Editor (FORMAT.md 3.6) is this series, and the EQ
 * defaults 36, 72, 96, 112 are 125 Hz, 1 kHz, 4 kHz, 10 kHz.
 */
const R40 = [
  1, 1.06, 1.12, 1.18, 1.25, 1.32, 1.4, 1.5, 1.6, 1.7, 1.8, 1.9, 2, 2.12, 2.24, 2.36, 2.5, 2.65, 2.8, 3, 3.15, 3.35, 3.55, 3.75, 4,
  4.25, 4.5, 4.75, 5, 5.3, 5.6, 6, 6.3, 6.7, 7.1, 7.5, 8, 8.5, 9, 9.5,
]
export function clfFreqToHz(i: number): number {
  const n = i - 4 + 12
  return Number((R40[((n % 40) + 40) % 40] * 10 ** (1 + Math.floor(n / 40))).toPrecision(3))
}
export function hzToClfFreq(hz: number): number {
  let best = 4
  for (let i = 0; i <= 127; i++) if (Math.abs(Math.log(clfFreqToHz(i) / hz)) < Math.abs(Math.log(clfFreqToHz(best) / hz))) best = i
  return best
}

/**
 * Input patch codes (show-file-skills FORMAT.md 3.4): 0 none, 1-64 DANTE, 65-72 OMNI, 73/74 PB OUT L/R,
 * 75-122 SLOT1-3 inputs 1-16, 123-138 FX 1L … 8R, 139-154 premium rack 1L … 8R.
 */
export function portToClfPatch(port: string | null): number | null {
  if (!port) return 0
  let m: RegExpExecArray | null
  if ((m = /^DANTE(\d+)$/.exec(port)) && +m[1] <= 64) return +m[1]
  if ((m = /^OMNI(\d+)$/.exec(port)) && +m[1] <= 8) return 64 + +m[1]
  if (port === 'PBOUTL') return 73
  if (port === 'PBOUTR') return 74
  if ((m = /^SLOT(\d)-(\d+)$/.exec(port))) return 75 + 16 * (+m[1] - 1) + +m[2] - 1
  if ((m = /^FX(\d)([LR])$/.exec(port))) return 123 + 2 * (+m[1] - 1) + (m[2] === 'R' ? 1 : 0)
  if ((m = /^PR(\d)([LR])$/.exec(port))) return 139 + 2 * (+m[1] - 1) + (m[2] === 'R' ? 1 : 0)
  return null // not a port the file knows: the template's code stays
}

export function clfPatchToPort(code: number): string | null | undefined {
  if (code === 0) return null
  if (code <= 64) return `DANTE${code}`
  if (code <= 72) return `OMNI${code - 64}`
  if (code === 73) return 'PBOUTL'
  if (code === 74) return 'PBOUTR'
  if (code <= 122) return `SLOT${Math.floor((code - 75) / 16) + 1}-${((code - 75) % 16) + 1}`
  if (code <= 138) return `FX${Math.floor((code - 123) / 2) + 1}${(code - 123) % 2 ? 'R' : 'L'}`
  if (code <= 154) return `PR${Math.floor((code - 139) / 2) + 1}${(code - 139) % 2 ? 'R' : 'L'}`
  return undefined // unknown code: the site's patch stays
}

/** EQ cells of the outputs: Q, frequency (u8) and gain (i16, dB x 10) per band LOW … HIGH. */
export const CLF_MIX_EQ = { q: [19704, 19803, 19903, 20003], f: [19728, 19827, 19927, 20027], g: [19752, 19852, 19952, 20052] }
export const CLF_MTX_EQ = { q: [20990, 21023, 21057, 21091], f: [20998, 21031, 21065, 21099], g: [21006, 21040, 21074, 21108] }
/** ST L, ST R, MONO: Q and frequency at + n, gain at + 2n. */
export const CLF_ST_EQ = { q: [21249, 21263, 21277, 21291], f: [21252, 21266, 21280, 21294], g: [21256, 21270, 21284, 21298] }

/** Output patch source codes (show-file-skills cl/README.md: MIX n, MATRIX 24 + n, ST L 33, ST R 34, MONO 35;
 * MONITOR L, R, C 38-40 and CUE L, R 41-42 from the factory patch in 01-bos). */
export function sourceToClfOut(src: string | null): number | null {
  if (!src) return 0
  let m: RegExpExecArray | null
  if ((m = /^MIX(\d+)$/.exec(src))) return +m[1]
  if ((m = /^MTRX(\d+)$/.exec(src))) return 24 + +m[1]
  const fixed: Record<string, number> = { STL: 33, STR: 34, MONO: 35, MONIL: 38, MONIR: 39, MONIC: 40, CUEL: 41, CUER: 42 }
  return fixed[src] ?? null
}
export function clfOutToSource(code: number): string | null | undefined {
  if (code === 0) return null
  if (code <= 24) return `MIX${code}`
  if (code <= 32) return `MTRX${code - 24}`
  const fixed: Record<number, string> = { 33: 'STL', 34: 'STR', 35: 'MONO', 38: 'MONIL', 39: 'MONIR', 40: 'MONIC', 41: 'CUEL', 42: 'CUER' }
  return fixed[code]
}

/** HPF frequency for index 4 … 63 (show-file-skills FORMAT.md 3.6, read in CL Editor). */
export const CLF_HPF_HZ: readonly number[] = [
  20, 21.2, 22.4, 23.6, 25, 26.5, 28, 30, 31.5, 33.5, 35.5, 37.5, 40, 42.5, 45, 47.5, 50, 53, 56, 60, 63, 67, 71, 75, 80, 85, 90,
  95, 100, 106, 112, 118, 125, 132, 140, 150, 160, 170, 180, 190, 200, 212, 224, 236, 250, 265, 280, 300, 315, 335, 355, 375, 400,
  425, 450, 475, 500, 530, 560, 600,
]
export const hpfIndexToHz = (i: number) => CLF_HPF_HZ[Math.max(0, Math.min(CLF_HPF_HZ.length - 1, i - 4))]
export function hzToHpfIndex(hz: number): number {
  let best = 0
  CLF_HPF_HZ.forEach((f, k) => Math.abs(Math.log(f / hz)) < Math.abs(Math.log(CLF_HPF_HZ[best] / hz)) && (best = k))
  return best + 4
}

/** Time ladder of gate hold, gate decay and comp release (FORMAT.md 3.8): index → 48 kHz samples. */
export function ladderSamples(i: number): number {
  if (i <= 32) return i + 1
  const k = Math.floor((i - 33) / 16) + 1
  const m = ((i - 33) % 16) + 1
  return 33 + 16 * (2 ** k - 2) + m * 2 ** k
}
/** ms for an index; hold counts samples / 48, decay and release samples x 256 / 48. */
export const ladderMs = (i: number, slow: boolean) => (ladderSamples(i) * (slow ? 256 : 1)) / 48
export function msToLadder(ms: number, slow: boolean): number {
  let best = 0
  for (let i = 0; i < 256; i++) if (Math.abs(ladderMs(i, slow) - ms) < Math.abs(ladderMs(best, slow) - ms)) best = i
  return best
}

/** Read and write the cells of a scene record. `rec` is the record's absolute offset. */
export class ClfScene {
  readonly b: Uint8Array
  readonly rec: number
  private readonly v: DataView
  constructor(b: Uint8Array, rec: number) {
    this.b = b
    this.rec = rec
    this.v = new DataView(b.buffer, b.byteOffset, b.byteLength)
  }
  u8 = (o: number) => this.b[this.rec + o]
  setU8 = (o: number, x: number) => void (this.b[this.rec + o] = Math.max(0, Math.min(255, Math.round(x))))
  i8 = (o: number) => this.v.getInt8(this.rec + o)
  setI8 = (o: number, x: number) => this.v.setInt8(this.rec + o, Math.max(-128, Math.min(127, Math.round(x))))
  u16 = (o: number) => this.v.getUint16(this.rec + o)
  setU16 = (o: number, x: number) => this.v.setUint16(this.rec + o, Math.max(0, Math.min(65535, Math.round(x))))
  i16 = (o: number) => this.v.getInt16(this.rec + o)
  setI16 = (o: number, x: number) => this.v.setInt16(this.rec + o, Math.max(-32768, Math.min(32767, Math.round(x))))
  /** bit n of a mask, least significant bit first */
  bit = (o: number, n: number) => ((this.b[this.rec + o + (n >> 3)] >> (n & 7)) & 1) === 1
  setBit(o: number, n: number, on: boolean) {
    const at = this.rec + o + (n >> 3)
    this.b[at] = on ? this.b[at] | (1 << (n & 7)) : this.b[at] & ~(1 << (n & 7))
  }
  /** 8-character name split in two tables: characters 5-8 sit 4 x count bytes after 1-4. */
  name(o: number, count: number, i: number): string {
    const a = this.rec + o + 4 * i
    const z = a + 4 * count
    const bytes = [...this.b.subarray(a, a + 4), ...this.b.subarray(z, z + 4)]
    const end = bytes.indexOf(0)
    return String.fromCharCode(...(end < 0 ? bytes : bytes.slice(0, end)))
  }
  setName(o: number, count: number, i: number, name: string) {
    const ascii = [...name.slice(0, 8)].map((c) => {
      const n = c.charCodeAt(0)
      return n >= 32 && n < 127 ? n : 63
    })
    while (ascii.length < 8) ascii.push(0) // zero padded (FORMAT.md 3.1)
    this.b.set(ascii.slice(0, 4), this.rec + o + 4 * i)
    this.b.set(ascii.slice(4), this.rec + o + 4 * count + 4 * i)
  }
  extGainAt = (p: number) => CLF_FIELD.extHaGain + (p % 8) * 32 + (p >> 3)
  extPhantomAt = (p: number): [number, number] => [CLF_FIELD.extPhantom + (p % 8) * 4 + (p >> 6), (p >> 3) % 8]
  // input shortcuts kept for the tests
  on = (i: number) => this.bit(CLF_FIELD.on, i)
  pan = (i: number) => this.i8(CLF_FIELD.pan + i)
  fader = (i: number) => this.u16(CLF_FIELD.fader + 2 * i)
  inputName = (i: number) => this.name(CLF_FIELD.nameA, 96, i)
  eqGain = (i: number, band: number) => this.i16(CLF_FIELD.eqGain + CLF_EQ_BAND_STRIDE * band + 2 * i) / 10
  eqFreq = (i: number, band: number) => this.u8(CLF_FIELD.eqFreq + CLF_EQ_BAND_STRIDE * band + i)
  eqQ = (i: number, band: number) => this.u8(CLF_FIELD.eqQ + CLF_EQ_BAND_STRIDE * band + i)
  send = (i: number, mix: number) => this.u16(CLF_FIELD.send + CLF_MIX_STRIDE * mix + 24 + 2 * i)
}

/** Absolute offset of the type 3 record that holds a block item (its 8-byte header), or -1. */
function itemRecord(b: Uint8Array, blockId: number, itemId: number): number {
  const it = itemData(b, blockId, itemId)
  return it ? it.offset - 8 : -1
}

/**
 * Replace the data of block items (for example stored scenes), growing or shrinking their records. Every
 * index in the file holds absolute offsets, so each one past a changed record moves by the size change.
 * The records tile the file (show-file-skills FORMAT.md 2.1), so a linear walk finds every index.
 */
export function replaceItems(b: Uint8Array, blockId: number, items: Map<number, Uint8Array>): Uint8Array {
  const edits = [...items]
    .map(([id, data]) => ({ at: itemRecord(b, blockId, id), data }))
    .filter((e) => e.at >= 0)
    .sort((x, y) => x.at - y.at)
  if (!edits.length) return b
  const oldSize = (at: number) => u32(b, at + 4)
  const shift = (v: number) => edits.reduce((d, e) => (v > e.at ? d + e.data.length - oldSize(e.at) : d), 0)
  const parts: Uint8Array[] = []
  let p = 0
  for (const e of edits) {
    parts.push(b.subarray(p, e.at))
    const head = new Uint8Array(8)
    head.set(b.subarray(e.at, e.at + 4))
    new DataView(head.buffer).setUint32(4, e.data.length)
    parts.push(head, e.data)
    p = e.at + 8 + oldSize(e.at)
  }
  parts.push(b.subarray(p))
  const out = new Uint8Array(parts.reduce((n, x) => n + x.length, 0))
  let o = 0
  for (const x of parts) out.set(x, (o += x.length) - x.length)
  // fix every index entry (type 0x0200 records, the top directory included)
  const v = new DataView(out.buffer)
  for (let q = 0; q + 8 <= out.length; ) {
    const type = v.getUint16(q)
    const len = v.getUint32(q + 4)
    if (type === 0x0200) for (let k = q + 8; k < q + 8 + len; k += 8) v.setUint32(k + 4, v.getUint32(k + 4) + shift(v.getUint32(k + 4)))
    q += 8 + len
  }
  return out
}

/** Block 0x12 (scene status): u16 at data 28 and data 88 both became the scene number after a store to scene 1.
 * TODO(verify): which of them is the current and which the last scene. Ends with a NOT(sum) checksum. */
export function setSceneStatus(b: Uint8Array, current: number, last: number): void {
  const it = firstItem(b, 0x12)
  if (!it || it.size < 92) return
  const v = new DataView(b.buffer, b.byteOffset)
  v.setUint16(it.offset + 28, current)
  v.setUint16(it.offset + 88, last)
  let sum = 0
  for (let p = it.offset; p < it.offset + it.size - 4; p += 4) sum = (sum + u32(b, p)) >>> 0
  v.setUint32(it.offset + it.size - 4, ~sum >>> 0)
}

function firstItem(b: Uint8Array, blockId: number): { offset: number; size: number } | null {
  const blk = readBlocks(b).find((x) => x.id === blockId)
  if (!blk) return null
  let p = blk.offset
  p += 8 + u32(b, p + 4)
  const at = u32(b, p + 8 + 4)
  return { offset: at + 8, size: u32(b, at + 4) }
}

/** Scene title: 16 ASCII bytes at the start of the MEMAPI data (stored scenes zero padded, FORMAT.md 3.2). */
export function setSceneTitle(b: Uint8Array, rec: number, title: string): void {
  for (let k = 0; k < 16; k++) {
    const n = title.charCodeAt(k)
    b[rec + 20 + k] = k < title.length && n >= 32 && n < 127 ? n : 0
  }
}
export function sceneTitle(b: Uint8Array, rec: number): string {
  const bytes = [...b.subarray(rec + 20, rec + 36)]
  const end = bytes.indexOf(0)
  return String.fromCharCode(...(end < 0 ? bytes : bytes.slice(0, end))).trimEnd()
}
