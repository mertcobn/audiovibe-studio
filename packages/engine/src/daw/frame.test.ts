import { describe, expect, it } from 'vitest'
import { decodeFrame, encodeFrame } from './frame'

describe('DAW frame (wire format v1, packages/daw-plugin/core/Frame.h)', () => {
  it('decode(encode(x)) equals x', () => {
    const data = new Int16Array([1, -2, 3, -32767, 0, 32767])
    const buf = encodeFrame({ pos: 123456789012, frames: 3, seq: 42, channels: new Uint8Array([4, 7]), data, flags: 1 })
    const f = decodeFrame(buf)!
    expect(f.playing).toBe(true)
    expect(f.closing).toBe(false)
    expect(f.pos).toBe(123456789012)
    expect(f.frames).toBe(3)
    expect(f.seq).toBe(42)
    expect([...f.channels]).toEqual([4, 7])
    expect([...f.data]).toEqual([...data])
  })

  it('matches the C++ layout: 20-byte header, channel list padded to even length', () => {
    const buf = encodeFrame({ pos: 0x0102030405, frames: 1, seq: 0x0a0b, channels: new Uint8Array([9]), data: new Int16Array([0x1122]), flags: 2 })
    const b = new Uint8Array(buf)
    expect(b.length).toBe(24)
    expect([...b.slice(0, 8)]).toEqual([1, 2, 1, 0, 0x44, 0xac, 0, 0])
    expect([...b.slice(8, 13)]).toEqual([5, 4, 3, 2, 1])
    expect([b[16], b[17], b[18], b[19], b[20], b[21], b[22], b[23]]).toEqual([1, 0, 0x0b, 0x0a, 9, 0, 0x22, 0x11])
    expect(decodeFrame(buf)!.closing).toBe(true)
  })

  it('version other than 1 or a short buffer gives null', () => {
    const buf = encodeFrame({ pos: 0, frames: 2, seq: 0, channels: new Uint8Array([1]), data: new Int16Array(2) })
    expect(decodeFrame(buf.slice(0, buf.byteLength - 1))).toBeNull()
    expect(decodeFrame(buf.slice(0, 10))).toBeNull()
    new Uint8Array(buf)[0] = 2
    expect(decodeFrame(buf)).toBeNull()
  })
})
