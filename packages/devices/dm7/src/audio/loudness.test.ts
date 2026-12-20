import { describe, expect, it } from 'vitest'
import { kWeighting, Loudness } from './loudness'

describe('LOUDNESS METER (ITU-R BS.1770)', () => {
  it('the K-weighting gives the standard\'s 48 kHz coefficients', () => {
    const [s, h] = kWeighting(48000)
    expect(s.b0).toBeCloseTo(1.53512485958697, 6)
    expect(s.b1).toBeCloseTo(-2.69169618940638, 6)
    expect(s.b2).toBeCloseTo(1.19839281085285, 6)
    expect(s.a1).toBeCloseTo(-1.69065929318241, 6)
    expect(s.a2).toBeCloseTo(0.73248077421585, 6)
    expect(h.a1).toBeCloseTo(-1.99004745483398, 6)
    expect(h.a2).toBeCloseTo(0.99007225036621, 6)
  })

  it('a 1 kHz sine at −20 dBFS on both channels reads −20 LUFS (Momentary and Short-Term)', () => {
    const fs = 48000
    const m = new Loudness(fs)
    const n = fs * 4
    const l = new Float32Array(n)
    for (let i = 0; i < n; i++) l[i] = 0.1 * Math.sin((2 * Math.PI * 1000 * i) / fs)
    m.process(l, l)
    expect(m.momentary()).toBeCloseTo(-20, 0)
    expect(m.shortTerm()).toBeCloseTo(-20, 0)
  })

  it('silence reads −∞', () => {
    const m = new Loudness(48000)
    m.process(new Float32Array(48000), new Float32Array(48000))
    expect(m.momentary()).toBe(-Infinity)
  })
})
