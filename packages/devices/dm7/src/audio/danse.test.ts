import { describe, expect, it } from 'vitest'
import { Danse } from './danse'
import { danseDefaults } from '../model/danse'

const FS = 48000
const Q = 128
/** RMS of the last half of `blocks` quanta of `gen` through a DaNSe with `params`. */
function rms(params: Record<string, number>, gen: (t: number) => number, blocks = 400) {
  const d = new Danse(FS)
  d.configure(params)
  const x = new Float32Array(Q)
  const y = new Float32Array(Q)
  let sum = 0
  let n = 0
  for (let b = 0; b < blocks; b++) {
    for (let j = 0; j < Q; j++) x[j] = gen(b * Q + j)
    d.process(x, y, Q)
    if (b >= blocks / 2) for (let j = 0; j < Q; j++) { sum += y[j] * y[j]; n++ }
  }
  return Math.sqrt(sum / n)
}
let seed = 1
const noise = (amp: number) => () => { seed = (seed * 16807) % 2147483647; return amp * (seed / 1073741823.5 - 1) }
const sine = (amp: number, f: number) => (t: number) => amp * Math.sin((2 * Math.PI * f * t) / FS)

describe('DaNSe dynamic noise suppressor (RM p.456)', () => {
  it('quiet noise under THRESHOLD is pulled down by about GAIN', () => {
    const p = { ...danseDefaults(), THRESHOLD: -30 }
    const dry = rms({ ...p, GAIN1: 0, GAIN2: 0, GAIN3: 0, GAIN4: 0, GAIN5: 0, GAIN6: 0 }, noise(0.003))
    const wet = rms({ ...p, GAIN1: -24, GAIN2: -24, GAIN3: -24, GAIN4: -24, GAIN5: -24, GAIN6: -24 }, noise(0.003))
    expect(wet).toBeLessThan(dry * 0.35)
  })
  it('a loud signal above THRESHOLD passes almost untouched', () => {
    const p = { ...danseDefaults(), THRESHOLD: -50 }
    const dry = rms({ ...p, GAIN1: 0, GAIN2: 0, GAIN3: 0, GAIN4: 0, GAIN5: 0, GAIN6: 0 }, sine(0.5, 1000))
    const wet = rms({ ...p, GAIN1: -24, GAIN2: -24, GAIN3: -24, GAIN4: -24, GAIN5: -24, GAIN6: -24 }, sine(0.5, 1000))
    expect(wet / dry).toBeGreaterThan(0.85)
  })
  it('LEARN raises the band thresholds to the noise it hears, so the same noise is pulled down', () => {
    const p = { ...danseDefaults(), THRESHOLD: -80 }
    const d = new Danse(FS)
    d.configure({ ...p, LEARN: 1 })
    const x = new Float32Array(Q)
    const y = new Float32Array(Q)
    const g = noise(0.01)
    for (let b = 0; b < 400; b++) { for (let j = 0; j < Q; j++) x[j] = g(); d.process(x, y, Q) }
    d.configure({ ...p, LEARN: 0 })
    let sIn = 0
    let sOut = 0
    for (let b = 0; b < 400; b++) {
      for (let j = 0; j < Q; j++) x[j] = g()
      d.process(x, y, Q)
      if (b > 200) for (let j = 0; j < Q; j++) { sIn += x[j] * x[j]; sOut += y[j] * y[j] }
    }
    expect(Math.sqrt(sOut / sIn)).toBeLessThan(0.6)
  })
})
