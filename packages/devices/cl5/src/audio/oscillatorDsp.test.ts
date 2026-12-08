import { describe, expect, it } from 'vitest'
import { OscGenerator, PINK_RMS, type OscParams } from './oscillatorDsp'

const RATE = 44100
const base: OscParams = {
  mode: 'SINE WAVE',
  freq: 1000,
  freqR: 400,
  hpf: { on: false, freq: 80 },
  lpf: { on: false, freq: 10000 },
  width: 0.1,
  interval: 1,
  running: true,
}

/** Renders `seconds` of both outputs. */
function render(p: Partial<OscParams>, seconds = 1) {
  const g = new OscGenerator(RATE)
  g.set({ ...base, ...p })
  const n = Math.round(seconds * RATE)
  const odd = new Float32Array(n)
  const even = new Float32Array(n)
  for (let i = 0; i < n; i += 128) g.render(odd.subarray(i, Math.min(n, i + 128)), even.subarray(i, Math.min(n, i + 128)))
  return { odd, even }
}

const peak = (a: Float32Array) => a.reduce((m, v) => Math.max(m, Math.abs(v)), 0)
const rms = (a: Float32Array) => Math.sqrt(a.reduce((s, v) => s + v * v, 0) / a.length)
/** Zero crossings upward per second. */
const freqOf = (a: Float32Array) => {
  let k = 0
  for (let i = 1; i < a.length; i++) if (a[i - 1] < 0 && a[i] >= 0) k++
  return k / (a.length / RATE)
}

describe('oscillator waveforms (RM p117-118)', () => {
  it('OUTPUT off: silence', () => {
    const { odd, even } = render({ running: false })
    expect(peak(odd) + peak(even)).toBe(0)
  })

  it('SINE WAVE: full-level sine at FREQ on ODD(L), nothing on EVEN(R)', () => {
    const { odd, even } = render({ freq: 1000 })
    expect(peak(odd)).toBeCloseTo(1, 3)
    expect(freqOf(odd)).toBeCloseTo(1000, -1)
    expect(peak(even)).toBe(0)
  })

  it('SINE WAVE 2CH: ODD(L) at FREQ, EVEN(R) at its own FREQ (1 kHz and 400 Hz by default)', () => {
    const { odd, even } = render({ mode: 'SINE WAVE 2CH' })
    expect(freqOf(odd)).toBeCloseTo(1000, -1)
    expect(freqOf(even)).toBeCloseTo(400, -1)
  })

  it('PINK NOISE: the RMS of a sine at the same level; HPF and LPF take level away', () => {
    const plain = rms(render({ mode: 'PINK NOISE' }, 4).odd)
    expect(plain).toBeGreaterThan(PINK_RMS * 0.85)
    expect(plain).toBeLessThan(PINK_RMS * 1.15)
    expect(rms(render({ mode: 'PINK NOISE', hpf: { on: true, freq: 2000 } }, 2).odd)).toBeLessThan(plain * 0.7)
    expect(rms(render({ mode: 'PINK NOISE', lpf: { on: true, freq: 100 } }, 2).odd)).toBeLessThan(plain * 0.75)
  })

  it('BURST NOISE: WIDTH of noise, then INTERVAL of silence', () => {
    const { odd } = render({ mode: 'BURST NOISE', width: 0.1, interval: 0.4 }, 1)
    const at = (s: number, e: number) => peak(odd.subarray(Math.round(s * RATE), Math.round(e * RATE)))
    expect(at(0, 0.1)).toBeGreaterThan(0.1)
    expect(at(0.1, 0.5)).toBe(0)
    expect(at(0.5, 0.6)).toBeGreaterThan(0.1)
    expect(at(0.6, 1)).toBe(0)
  })
})
