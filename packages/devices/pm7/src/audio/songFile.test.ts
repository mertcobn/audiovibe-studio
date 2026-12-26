import { describe, expect, it } from 'vitest'
import { id3Of, mp3Of, SongFile } from './songFile'

const tone = (n: number, fs: number, hz = 1000) => Float32Array.from({ length: n }, (_, i) => 0.5 * Math.sin((2 * Math.PI * hz * i) / fs))
const write = async (format: string, rate: number, n = 44100) => {
  const f = await SongFile.open(format, 44100, rate)
  const x = tone(n, 44100)
  for (let i = 0; i < n; i += 9600) f.add(x.subarray(i, i + 9600), x.subarray(i, i + 9600))
  return f.end()
}
const text = (d: ArrayBuffer, at: number, n = 4) => String.fromCharCode(...new Uint8Array(d, at, n))

describe('the files of the USB recorder', () => {
  it.each([['WAV 16bit', 44100, 2], ['WAV 24bit', 96000, 3], ['WAV 16bit', 48000, 2]])('%s at %i Hz', async (format, rate, bytes) => {
    const d = await write(format, rate)
    const v = new DataView(d)
    expect([text(d, 0), text(d, 8), v.getUint16(22, true), v.getUint32(24, true), v.getUint16(34, true)]).toEqual(['RIFF', 'WAVE', 2, rate, bytes * 8])
    expect(v.getUint32(4, true)).toBe(d.byteLength - 8)
    // one second, and still the tone it was
    const frames = (d.byteLength - 44) / 2 / bytes
    expect(Math.abs(frames - rate)).toBeLessThan(3)
    let [err, peak] = [0, 0]
    for (let i = 200; i < frames - 200; i++) {
      const at = 44 + i * 2 * bytes
      const got = bytes === 2 ? v.getInt16(at, true) / 32768 : ((v.getUint8(at) | (v.getUint8(at + 1) << 8) | (v.getInt8(at + 2) << 16)) / 8388608)
      err = Math.max(err, Math.abs(got - 0.5 * Math.sin((2 * Math.PI * 1000 * i) / rate)))
      peak = Math.max(peak, got)
    }
    expect(peak).toBeGreaterThan(0.49)
    expect(err).toBeLessThan(0.002)
  })
  it.each([[192, 48000], [320, 44100]])('MP3 %i kbps at %i Hz is MPEG-1 Layer 3 of that size', async (kbps, rate) => {
    const d = await write(`MP3 ${kbps}kbps`, rate)
    const v = new DataView(d)
    const head = v.getUint32(0)
    expect(head >>> 17).toBe(0b111111111111101)
    expect([0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320][(head >> 12) & 15]).toBe(kbps)
    expect([44100, 48000, 32000][(head >> 10) & 3]).toBe(rate)
    expect(Math.abs(d.byteLength - kbps * 125)).toBeLessThan(kbps * 125 * 0.12)
  })
})

describe('ID3', () => {
  it('reads bit rate and sample rate of an MP3 behind its tag', async () => {
    const d = new Uint8Array(await write('MP3 256kbps', 48000))
    const t = new Uint8Array(tag(3, frame('TIT2', [0, 65])).slice(0, 22))
    const all = new Uint8Array(t.length + d.length)
    all.set(t); all.set(d, t.length)
    expect(mp3Of(all.buffer)).toEqual({ kbps: 256, rate: 48000 })
    expect(mp3Of(new ArrayBuffer(50))).toBeNull()
  })
  const frame = (id: string, body: number[], v4 = false) => { const n = body.length; return [...id].map((c) => c.charCodeAt(0)).concat(v4 ? [0, 0, n >> 7, n & 127] : [0, 0, n >> 8, n & 255], [0, 0], body) }
  const tag = (ver: number, frames: number[]) => { const n = frames.length; return Uint8Array.from([0x49, 0x44, 0x33, ver, 0, 0, 0, 0, n >> 7, n & 127, ...frames, 0xff, 0xfb]).buffer }
  it('reads title and artist of 2.3 (UTF-16) and 2.4 (UTF-8)', () => {
    const utf16 = (s: string) => [1, 0xff, 0xfe, ...[...s].flatMap((c) => [c.charCodeAt(0) & 255, c.charCodeAt(0) >> 8])]
    expect(id3Of(tag(3, [...frame('TIT2', utf16('Şarkı')), ...frame('TPE1', [0, 65, 98])]))).toEqual({ title: 'Şarkı', artist: 'Ab' })
    expect(id3Of(tag(4, frame('TIT2', [3, ...new TextEncoder().encode('Gün'), 0], true)))).toEqual({ title: 'Gün', artist: '' })
  })
  it('reads the old tag at the end, and nothing where there is none', () => {
    const old = new Uint8Array(200)
    old.set(new TextEncoder().encode('TAGSong'), 72)
    old.set(new TextEncoder().encode('Band'), 72 + 33)
    expect(id3Of(old.buffer)).toEqual({ title: 'Song', artist: 'Band' })
    expect(id3Of(new ArrayBuffer(20))).toEqual({ title: '', artist: '' })
  })
})
