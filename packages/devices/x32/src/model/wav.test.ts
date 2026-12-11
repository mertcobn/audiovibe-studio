import { describe, expect, it } from 'vitest'
import { decodeWav, encodeWav, recordingName } from './wav'

describe('USB recorder WAV files', () => {
  it('writes 16-bit stereo and reads it back', () => {
    const l = Float32Array.from([0, 0.5, -0.5, 1])
    const r = Float32Array.from([0.25, -1, 0, 0])
    const buf = encodeWav(l, r, 48000)
    expect(buf.byteLength).toBe(44 + 16)
    const w = decodeWav(buf)!
    expect(w.rate).toBe(48000)
    expect(w.l[1]).toBeCloseTo(0.5, 3)
    expect(w.r[1]).toBeCloseTo(-1, 3)
  })

  it('refuses what is not a 16-bit WAV', () => {
    expect(decodeWav(new ArrayBuffer(10))).toBeNull()
    expect(decodeWav(new TextEncoder().encode('x'.repeat(60)).buffer as ArrayBuffer)).toBeNull()
  })

  it('names recordings by date', () => {
    expect(recordingName(new Date(2026, 11, 11, 9, 5, 7))).toBe('R_20261211-090507.wav')
  })
})
