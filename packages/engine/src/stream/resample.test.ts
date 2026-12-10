import { expect, it } from 'vitest'
import { resampler } from './resample'

const sine = (hz: number, rate: number, n: number, from = 0) => Float32Array.from({ length: n }, (_, i) => Math.sin((2 * Math.PI * hz * (i + from)) / rate))

it('48 kHz → 44.1 kHz keeps a 1 kHz and a 15 kHz sine (error under -60 dB)', () => {
  const r = resampler(48000, 44100)
  for (const hz of [1000, 15000]) {
    const src = sine(hz, 48000, 48000)
    const out = r.range(src, 0, 1000, 40000)
    const want = sine(hz, 44100, 40000, 1000)
    let err = 0
    for (let i = 0; i < out.length; i++) err = Math.max(err, Math.abs(out[i] - want[i]))
    expect(err).toBeLessThan(0.001)
  }
})

it('a part taken from the middle matches the same part of the whole (segments join seamlessly)', () => {
  const r = resampler(48000, 44100)
  const src = Float32Array.from({ length: 48000 }, (_, i) => Math.sin(i * 0.37) * Math.cos(i * 0.011))
  const whole = r.range(src, 0, 0, 44100)
  // the input window a segment would decode: its frames ± the filter's reach
  const [a, b] = r.inputSpan(20000, 5000)
  const part = r.range(src.subarray(a, b), a, 20000, 5000)
  for (let i = 0; i < 5000; i++) expect(part[i]).toBeCloseTo(whole[20000 + i], 6)
})

it('frames outside the input are silence, and a 22 kHz tone is filtered out', () => {
  const r = resampler(48000, 44100)
  expect(Math.max(...r.range(new Float32Array(100).fill(1), 1000, 0, 100))).toBe(0)
  const out = r.range(sine(23000, 48000, 48000), 0, 1000, 40000)
  expect(Math.max(...out.map(Math.abs))).toBeLessThan(0.05)
})

it('the same rate is a plain copy', () => {
  const r = resampler(44100, 44100)
  const src = Float32Array.from({ length: 100 }, (_, i) => i)
  expect([...r.range(src, 10, 20, 5)]).toEqual([10, 11, 12, 13, 14])
})
