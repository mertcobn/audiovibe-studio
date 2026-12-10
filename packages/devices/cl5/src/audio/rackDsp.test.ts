// GEQ and PEQ racks as filters (rackDsp.ts): designs, responses and a real signal through a unit.
import { describe, expect, it } from 'vitest'
import { geqDesign, peqDesign, RackSide, rackSideSettings, cascadeDb } from './rackDsp'
import { createPeqUnit } from '../model/peq'

const FS = 44100
const flat = () => Array<number>(31).fill(0)
const at = (bands: number[], i: number, db: number) => {
  const b = bands.slice()
  b[i] = db
  return b
}
const K1 = 17 // 1 kHz band (geq.ts GEQ_FREQS)

describe('GEQ (31 bands, Flex15)', () => {
  it('flat: no filter at all', () => {
    expect(geqDesign(FS, flat())).toBeNull()
  })
  it('1 kHz -12 dB: -12 dB at 1 kHz, nothing at 100 Hz and 10 kHz', () => {
    const d = geqDesign(FS, at(flat(), K1, -12))!
    expect(d).toHaveLength(1)
    expect(cascadeDb(d, 1000, FS)).toBeCloseTo(-12, 0)
    expect(Math.abs(cascadeDb(d, 100, FS))).toBeLessThan(0.5)
    expect(Math.abs(cascadeDb(d, 10000, FS))).toBeLessThan(0.5)
  })
  it('a neighbour band raised as well: both frequencies near their setting (±1.5 dB)', () => {
    const d = geqDesign(FS, at(at(flat(), K1, 6), K1 + 1, 6))!
    expect(cascadeDb(d, 1000, FS)).toBeGreaterThan(4.5)
    expect(cascadeDb(d, 1250, FS)).toBeGreaterThan(4.5)
    expect(cascadeDb(d, 1000, FS)).toBeLessThan(9)
  })
})

describe('8BandPEQ', () => {
  it('the initial unit is flat: no filter', () => {
    expect(peqDesign(FS, createPeqUnit())).toBeNull()
  })
  it('a band, the HPF at -24 dB/oct and a notch', () => {
    const u = createPeqUnit()
    u.bands[4].gain = 9 // 1.25 kHz
    u.hpf = { on: true, freq: 100, slope: -24 }
    u.notch[2].on = true // 4 kHz
    const d = peqDesign(FS, u)!
    expect(cascadeDb(d, 1250, FS)).toBeCloseTo(9, 0)
    expect(cascadeDb(d, 25, FS)).toBeLessThan(-40)
    expect(cascadeDb(d, 4000, FS)).toBeLessThan(-30)
    expect(Math.abs(cascadeDb(d, 300, FS))).toBeLessThan(1)
  })
  it('a bypassed band does nothing; LPF -6 dB/oct', () => {
    const u = createPeqUnit()
    u.bands[0].gain = 9
    u.bands[0].bypass = true
    u.lpf = { on: true, freq: 1000, slope: -6 }
    const d = peqDesign(FS, u)!
    expect(cascadeDb(d, 1000, FS)).toBeCloseTo(-3, 0)
    expect(Math.abs(cascadeDb(d, 80, FS))).toBeLessThan(0.2)
  })
})

describe('a rack unit on a signal', () => {
  it('GEQ 1 kHz -12 dB lowers a 1 kHz sine by 12 dB; null passes it exactly', () => {
    const side = new RackSide(FS)
    side.set(rackSideSettings({ kind: 'geq', bands: at(flat(), K1, -12) }, FS))
    let e0 = 0
    let e1 = 0
    const x = new Float32Array(128)
    const y = new Float32Array(128)
    for (let b = 0; b < 400; b++) {
      for (let i = 0; i < 128; i++) x[i] = Math.sin((2 * Math.PI * 1000 * (b * 128 + i)) / FS)
      side.process(x, y, 128)
      if (b > 200)
        for (let i = 0; i < 128; i++) {
          e0 += x[i] * x[i]
          e1 += y[i] * y[i]
        }
    }
    expect(10 * Math.log10(e1 / e0)).toBeCloseTo(-12, 0)
    side.set(null)
    side.process(x, y, 128)
    expect(Array.from(y)).toEqual(Array.from(x))
  })
})
