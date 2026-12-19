import { describe, expect, it } from 'vitest'
import { RTA_FREQS, RTA_FLOOR, RtaBank } from './rta'

const FS = 48000
function sine(f: number, amp: number, seconds = 0.5) {
  const n = Math.round(FS * seconds)
  const x = new Float32Array(n)
  for (let i = 0; i < n; i++) x[i] = amp * Math.sin((2 * Math.PI * f * i) / FS)
  return x
}
function measure(x: Float32Array) {
  const bank = new RtaBank(FS)
  // settle, then measure
  for (let i = 0; i + 128 <= x.length / 2; i += 128) bank.process(x.subarray(i, i + 128), 128)
  bank.read([])
  for (let i = x.length / 2; i + 128 <= x.length; i += 128) bank.process(x.subarray(i, i + 128), 128)
  return bank.read([])
}

describe('DM7 RTA', () => {
  it('a 1 kHz sine at −20 dBFS reads −20 dB in the 1 kHz band and far less two octaves away', () => {
    const v = measure(sine(1000, 0.1))
    const k = RTA_FREQS.indexOf(1000)
    expect(v[k]).toBeCloseTo(-20, 0)
    expect(v[RTA_FREQS.indexOf(250)]).toBeLessThan(-45)
    expect(v[RTA_FREQS.indexOf(4000)]).toBeLessThan(-45)
  })

  it('the loudest band follows the tone', () => {
    for (const f of [63, 400, 2500, 10000]) {
      const v = measure(sine(f, 0.5))
      expect(RTA_FREQS[v.indexOf(Math.max(...v))]).toBe(f)
    }
  })

  it('silence reads the floor and leaves no ringing state', () => {
    const bank = new RtaBank(FS)
    bank.process(sine(1000, 1, 0.1), 4800)
    bank.read([])
    const z = new Float32Array(128)
    for (let i = 0; i < 2000; i++) bank.process(z, 128)
    bank.read([])
    bank.process(z, 128)
    expect(bank.read([]).every((d) => d === RTA_FLOOR)).toBe(true)
  })
})
