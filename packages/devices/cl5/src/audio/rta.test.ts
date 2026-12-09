import { describe, expect, it } from 'vitest'
import { bandLevels, rtaBallistics, rtaHold, RTA_SIZE } from './rta'
import { RTA_BANDS } from '../model/meter'

const sine = (f: number, a: number, sr = 48000) => Float32Array.from({ length: RTA_SIZE }, (_, i) => a * Math.sin((2 * Math.PI * f * i) / sr))
const bandOf = (f: number) => RTA_BANDS.reduce((b, x, i) => (Math.abs(Math.log2(x / f)) < Math.abs(Math.log2(RTA_BANDS[b] / f)) ? i : b), 0)

describe('RTA (RM p121): 61 bands, 1/6 octave', () => {
  it('a full-scale 1 kHz sine reads about 0 dB in the 1 kHz band and far less away from it', () => {
    const l = bandLevels(sine(1000, 1), 48000)
    expect(l).toHaveLength(61)
    expect(l[bandOf(1000)]).toBeGreaterThan(-2)
    expect(l[bandOf(1000)]).toBeLessThan(1)
    expect(l[bandOf(100)]).toBeLessThan(-60)
    expect(l[bandOf(10000)]).toBeLessThan(-60)
  })
  it('-20 dB sine reads -20 dB; silence is -Infinity', () => {
    const l = bandLevels(sine(4000, 0.1), 48000)
    expect(l[bandOf(4000)]).toBeCloseTo(-20, 0)
    expect(bandLevels(new Float32Array(RTA_SIZE), 48000).every((v) => v === -Infinity)).toBe(true)
  })
  it('a low tone lands in its band too', () => {
    const l = bandLevels(sine(63, 0.5), 48000)
    const k = bandOf(63)
    expect(l.indexOf(Math.max(...l))).toBeGreaterThanOrEqual(k - 1)
    expect(l.indexOf(Math.max(...l))).toBeLessThanOrEqual(k + 1)
  })
  it('ballistics: rise at once, fall at a rate; HOLD keeps the peak', () => {
    expect(rtaBallistics([-10], [-50], 0.1, true, 'FAST')[0]).toBeCloseTo(-12.4)
    expect(rtaBallistics([-10], [-5], 0.1, true, 'SLOW')[0]).toBe(-5)
    expect(rtaBallistics([-10], [-50], 0.1, false, 'SLOW')[0]).toBe(-50)
    expect(rtaHold([-3], [-9])[0]).toBe(-3)
  })
})
