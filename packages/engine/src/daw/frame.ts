// The DAW plugin's wire format v1 (packages/daw-plugin/core/Frame.h; keep the two in step), little-endian:
// u8 version=1, u8 flags (bit0 playing, bit1 closing), u16 count, u32 rate=44100, u64 pos, u16 frames,
// u16 seq, u8[count] channel (+1 zero byte when count is odd), i16[count*frames] planar.

export interface DawFrame {
  playing: boolean
  closing: boolean
  /** Position of the first sample on the DAW's 44.1 kHz timeline. */
  pos: number
  frames: number
  seq: number
  /** Wire channel numbers 0..143. */
  channels: Uint8Array
  /** Planar: channel k's samples are data[k*frames .. (k+1)*frames). */
  data: Int16Array
}

const HEADER = 20
const VERSION = 1
const RATE = 44100
const padded = (count: number) => count + (count & 1)

export function decodeFrame(buf: ArrayBuffer): DawFrame | null {
  if (buf.byteLength < HEADER) return null
  const v = new DataView(buf)
  if (v.getUint8(0) !== VERSION) return null
  const flags = v.getUint8(1)
  const count = v.getUint16(2, true)
  const frames = v.getUint16(16, true)
  const at = HEADER + padded(count)
  if (buf.byteLength !== at + count * frames * 2) return null
  return {
    playing: (flags & 1) !== 0,
    closing: (flags & 2) !== 0,
    pos: Number(v.getBigUint64(8, true)),
    frames,
    seq: v.getUint16(18, true),
    channels: new Uint8Array(buf, HEADER, count),
    data: new Int16Array(buf, at, count * frames),
  }
}

export function encodeFrame(f: { pos: number; frames: number; seq: number; channels: Uint8Array; data: Int16Array; flags?: number }): ArrayBuffer {
  const count = f.channels.length
  const at = HEADER + padded(count)
  const buf = new ArrayBuffer(at + count * f.frames * 2)
  const v = new DataView(buf)
  v.setUint8(0, VERSION)
  v.setUint8(1, f.flags ?? 0)
  v.setUint16(2, count, true)
  v.setUint32(4, RATE, true)
  v.setBigUint64(8, BigInt(f.pos), true)
  v.setUint16(16, f.frames, true)
  v.setUint16(18, f.seq, true)
  new Uint8Array(buf, HEADER, count).set(f.channels)
  new Int16Array(buf, at, count * f.frames).set(f.data.subarray(0, count * f.frames))
  return buf
}
