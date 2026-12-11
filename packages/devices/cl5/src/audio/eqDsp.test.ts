import { describe, expect, it } from 'vitest'
import { designEq, eqResponseDb, FilterStage, IDENTITY, type EqParams, type EqBandParams } from './eqDsp'
import { fastest } from './timing'

const FS = 44100
const BLOCK = 128

const flatBands = (): EqBandParams[] => [
  { type: 'hshelf', q: 0.7, freq: 10000, gain: 0 },
  { type: 'peak', q: 0.7, freq: 4000, gain: 0 },
  { type: 'peak', q: 0.7, freq: 1000, gain: 0 },
  { type: 'lshelf', q: 0.7, freq: 125, gain: 0 },
]

function params(edit: (p: EqParams) => void = () => {}): EqParams {
  const p: EqParams = { hpf: { on: false, freq: 80, slope: -12 }, eq: { on: true, type: 'I', att: 0, bands: flatBands() } }
  edit(p)
  return p
}

/** Runs a design through two stages (HPF, then ATT + bands), block by block. */
function run(p: EqParams, x: Float32Array): Float32Array {
  const d = designEq(FS, p)
  const a = new FilterStage()
  const b = new FilterStage()
  a.set(d.hpf, 1, true)
  b.set(d.bands, d.gain, true)
  const y = new Float32Array(x.length)
  for (let i = 0; i < x.length; i += BLOCK) {
    const n = Math.min(BLOCK, x.length - i)
    const blk = y.subarray(i, i + n)
    a.process(x.subarray(i, i + n), blk, n)
    b.process(blk, blk, n)
  }
  return y
}

const sine = (f: number, sec: number, amp = 0.5) => Float32Array.from({ length: Math.round(sec * FS) }, (_, i) => amp * Math.sin((2 * Math.PI * f * i) / FS))

/** RMS level in dB of the last half (after the filters settle). */
function levelDb(x: Float32Array): number {
  let s = 0
  const from = x.length >> 1
  for (let i = from; i < x.length; i++) s += x[i] * x[i]
  return 10 * Math.log10(s / (x.length - from))
}

/** Gain in dB of the running filters at frequency f, measured with a sine. */
const measured = (p: EqParams, f: number) => levelDb(run(p, sine(f, 0.5))) - levelDb(sine(f, 0.5))

describe('EQ DSP (RM p57-60, p299)', () => {
  it('flat EQ and HPF off pass the signal unchanged, sample for sample', () => {
    const x = sine(440, 0.1)
    expect(run(params(), x)).toEqual(x)
    expect(run(params((p) => (p.eq.on = false)), x)).toEqual(x)
    const d = designEq(FS, params())
    expect(d.hpf).toEqual([])
    expect(d.gain).toBe(1)
    for (const q of d.bands) expect(q).toEqual(IDENTITY)
  })

  it('a peaking band boosts its frequency by its gain and leaves far frequencies alone', () => {
    const p = params((p) => Object.assign(p.eq.bands[2], { gain: 12, freq: 1000, q: 2 }))
    expect(eqResponseDb(p, 1000)).toBeCloseTo(12, 1)
    expect(measured(p, 1000)).toBeCloseTo(12, 0)
    expect(Math.abs(measured(p, 100))).toBeLessThan(0.3)
    expect(Math.abs(measured(p, 10000))).toBeLessThan(0.3)
    // cut is the mirror of boost
    const cut = params((p) => Object.assign(p.eq.bands[2], { gain: -12, freq: 1000, q: 2 }))
    expect(eqResponseDb(cut, 1000)).toBeCloseTo(-12, 1)
  })

  it('a higher Q makes a narrower band', () => {
    const wide = params((p) => Object.assign(p.eq.bands[2], { gain: 12, q: 0.5 }))
    const narrow = params((p) => Object.assign(p.eq.bands[2], { gain: 12, q: 8 }))
    expect(eqResponseDb(wide, 1500)).toBeGreaterThan(eqResponseDb(narrow, 1500) + 5)
  })

  it('shelves: half the gain at their frequency, the full gain beyond', () => {
    const lo = params((p) => (p.eq.bands[3].gain = 10))
    expect(eqResponseDb(lo, 125)).toBeCloseTo(5, 0)
    expect(eqResponseDb(lo, 25)).toBeCloseTo(10, 0)
    expect(Math.abs(eqResponseDb(lo, 5000))).toBeLessThan(0.1)
    const hi = params((p) => (p.eq.bands[0].gain = -8))
    expect(eqResponseDb(hi, 10000)).toBeCloseTo(-4, 0)
    expect(Math.abs(eqResponseDb(hi, 200))).toBeLessThan(0.1)
    expect(measured(hi, 18000)).toBeLessThan(-6)
  })

  it('LPF on the HIGH band and HPF on an output LOW band: -3 dB at the frequency, -12 dB/oct; OFF passes', () => {
    const lpf = params((p) => Object.assign(p.eq.bands[0], { type: 'lpf', freq: 2000 }))
    expect(eqResponseDb(lpf, 2000)).toBeCloseTo(-3, 0)
    expect(eqResponseDb(lpf, 8000)).toBeLessThan(-22)
    expect(Math.abs(eqResponseDb(lpf, 200))).toBeLessThan(0.1)
    const off = params((p) => Object.assign(p.eq.bands[0], { type: 'lpf', freq: 2000, filterOff: true }))
    expect(eqResponseDb(off, 8000)).toBeCloseTo(0, 5)
    const hpf = params((p) => {
      p.hpf = null
      Object.assign(p.eq.bands[3], { type: 'hpf', freq: 200 })
    })
    expect(eqResponseDb(hpf, 200)).toBeCloseTo(-3, 0)
    expect(eqResponseDb(hpf, 50)).toBeLessThan(-22)
  })

  it('input HPF: -12 or -6 dB/oct, works with EQ OFF, ignores the gain of the bands', () => {
    const h12 = params((p) => Object.assign(p.hpf!, { on: true, freq: 100, slope: -12 }))
    const h6 = params((p) => Object.assign(p.hpf!, { on: true, freq: 100, slope: -6 }))
    expect(eqResponseDb(h12, 100)).toBeCloseTo(-3, 0)
    expect(eqResponseDb(h6, 100)).toBeCloseTo(-3, 0)
    // one octave and two below: about 12 and 6 dB more per octave
    const slope = (p: EqParams) => eqResponseDb(p, 25) - eqResponseDb(p, 12.5)
    expect(slope(h12)).toBeCloseTo(12, 0)
    expect(slope(h6)).toBeCloseTo(6, 0)
    expect(measured(h12, 30)).toBeLessThan(-18)
    const eqOff = params((p) => {
      Object.assign(p.hpf!, { on: true, freq: 100 })
      p.eq.on = false
    })
    expect(eqResponseDb(eqOff, 30)).toBeLessThan(-18)
  })

  it('ATT attenuates before the bands; EQ OFF switches it off too', () => {
    const p = params((p) => (p.eq.att = -10))
    expect(eqResponseDb(p, 1000)).toBeCloseTo(-10, 5)
    expect(measured(p, 1000)).toBeCloseTo(-10, 1)
    expect(eqResponseDb(params((p) => ((p.eq.att = -10), (p.eq.on = false))), 1000)).toBe(0)
  })

  it('TYPE I adds overlapping bands up; TYPE II reaches each set gain at its frequency', () => {
    const set = (t: 'I' | 'II') =>
      params((p) => {
        p.eq.type = t
        Object.assign(p.eq.bands[1], { gain: 9, freq: 2000, q: 0.7 })
        Object.assign(p.eq.bands[2], { gain: 9, freq: 1000, q: 0.7 })
      })
    expect(eqResponseDb(set('I'), 1000)).toBeGreaterThan(12)
    expect(eqResponseDb(set('II'), 1000)).toBeCloseTo(9, 1)
    expect(eqResponseDb(set('II'), 2000)).toBeCloseTo(9, 1)
    // a single band is the same in both types
    const one = (t: 'I' | 'II') => params((p) => ((p.eq.type = t), Object.assign(p.eq.bands[2], { gain: 6 })))
    expect(eqResponseDb(one('II'), 1000)).toBeCloseTo(eqResponseDb(one('I'), 1000), 6)
  })

  it('stays stable at every extreme: no NaN, no growth', () => {
    const p = params((p) => {
      Object.assign(p.hpf!, { on: true, freq: 600, slope: -12 })
      Object.assign(p.eq.bands[0], { type: 'peak', gain: 18, freq: 20000, q: 10 })
      Object.assign(p.eq.bands[1], { gain: 18, freq: 20, q: 10 })
      Object.assign(p.eq.bands[2], { gain: -18, freq: 20, q: 0.1 })
      Object.assign(p.eq.bands[3], { type: 'lshelf', gain: 18, freq: 20 })
    })
    const x = new Float32Array(FS)
    x[0] = 1
    const y = run(p, x)
    expect(y.every(Number.isFinite)).toBe(true)
    let tail = 0
    for (let i = FS - 4410; i < FS; i++) tail = Math.max(tail, Math.abs(y[i]))
    expect(tail).toBeLessThan(1e-3)
  })

  it('a broken parameter (NaN) never reaches the sound', () => {
    const s = new FilterStage()
    s.set([[NaN, 0, 0, 0, 0]], NaN, true)
    const x = sine(440, 0.01)
    const y = new Float32Array(x.length)
    s.process(x, y, BLOCK)
    expect(y.subarray(0, BLOCK).every(Number.isFinite)).toBe(true)
  })

  it('silence in, silence out: the stage stops ringing and reports it', () => {
    const p = params((p) => Object.assign(p.eq.bands[2], { gain: 18, q: 10 }))
    const d = designEq(FS, p)
    const s = new FilterStage()
    s.set(d.bands, d.gain, true)
    const x = new Float32Array(BLOCK)
    x[0] = 1
    const y = new Float32Array(BLOCK)
    s.process(x, y, BLOCK)
    expect(s.ringing).toBe(true)
    x[0] = 0
    for (let k = 0; k < 4000 && s.ringing; k++) s.process(x, y, BLOCK)
    expect(s.ringing).toBe(false)
    expect(y.every((v) => Math.abs(v) < 1e-12)).toBe(true)
    s.process(x, y, BLOCK)
    expect(y.every((v) => v === 0)).toBe(true)
  })

  it('a change glides in without a click', () => {
    // a steady sine through a band switched from 0 to +18 dB: no sample jumps more than the sine can
    const s = new FilterStage()
    const x = sine(1000, 0.3, 0.25)
    const y = new Float32Array(x.length)
    const loud = designEq(FS, params((p) => Object.assign(p.eq.bands[2], { gain: 18, freq: 1000, q: 1 })))
    for (let i = 0; i < x.length; i += BLOCK) {
      if (i === BLOCK * 40) s.set(loud.bands, loud.gain)
      const n = Math.min(BLOCK, x.length - i)
      s.process(x.subarray(i, i + n), y.subarray(i, i + n), n)
    }
    // the largest step of a 1 kHz sine at the final level (×7.94 × 0.25) is about 0.28
    let jump = 0
    for (let i = 1; i < y.length; i++) jump = Math.max(jump, Math.abs(y[i] - y[i - 1]))
    expect(jump).toBeLessThan(0.3)
    expect(levelDb(y)).toBeCloseTo(levelDb(x) + 18, 0)
  })

  it('is fast: 72 channels of HPF + 4 bands use a small share of real time', () => {
    const p = params((p) => {
      Object.assign(p.hpf!, { on: true })
      p.eq.bands.forEach((b) => (b.gain = 3))
    })
    const d = designEq(FS, p)
    const stages = Array.from({ length: 72 }, () => {
      const a = new FilterStage()
      const b = new FilterStage()
      a.set(d.hpf, 1, true)
      b.set(d.bands, d.gain, true)
      return [a, b]
    })
    const x = sine(220, BLOCK / FS)
    const y = new Float32Array(BLOCK)
    const blocks = Math.round(FS / BLOCK) // one second
    const ms = fastest(250, () => {
      for (let k = 0; k < blocks; k++)
        for (const [a, b] of stages) {
          a.process(x, y, BLOCK)
          b.process(y, y, BLOCK)
        }
    })
    console.log(`EQ: 72 channels, 1 s of audio in ${ms.toFixed(0)} ms`)
    expect(ms).toBeLessThan(250)
  })
})
