// The dynamics processors run on real signals: steady-state levels follow the drawn curve (dynCurve).
import { describe, expect, it } from 'vitest'
import { Dynamics, dynCurve, dynSettings } from './dynDsp'
import { createDynamics, type DynamicsState, RATIOS } from '../model/dynamics'

const FS = 44100
const Q = 128

function sine(freq: number, db: number, n: number, phase0 = 0): Float32Array {
  const a = Math.pow(10, db / 20)
  return Float32Array.from({ length: n }, (_, i) => a * Math.sin((2 * Math.PI * freq * (i + phase0)) / FS))
}
const peakDb = (x: Float32Array, from: number) => {
  let p = 0
  for (let i = from; i < x.length; i++) p = Math.max(p, Math.abs(x[i]))
  return 20 * Math.log10(p + 1e-30)
}

/** Runs `x` through a processor block by block (key: same signal, or `key`), returns the output. */
function run(d: DynamicsState, x: Float32Array, key?: Float32Array): Float32Array {
  const p = new Dynamics(FS)
  p.set(dynSettings(d, FS))
  const out = new Float32Array(x.length)
  for (let i = 0; i < x.length; i += Q) {
    const xi = x.subarray(i, i + Q)
    const o = new Float32Array(xi.length)
    p.process(xi, key ? key.subarray(i, i + Q) : xi, o, xi.length)
    out.set(o, i)
  }
  return out
}
const dyn = (type: DynamicsState['type'], over: Partial<DynamicsState> = {}): DynamicsState => ({ ...createDynamics(type), on: true, ...over })
const ratio = (r: number) => RATIOS.indexOf(r)
const N = 344 * Q // about 1 s

describe('dynamics DSP (dynDsp.ts)', () => {
  it('OFF: no settings, the processor passes the signal bit for bit', () => {
    expect(dynSettings(createDynamics('COMPRESSOR'), FS)).toBeNull()
    const x = sine(1000, -6, Q * 10)
    const p = new Dynamics(FS)
    p.set(null)
    const o = new Float32Array(x.length)
    for (let i = 0; i < x.length; i += Q) p.process(x.subarray(i, i + Q), x.subarray(i, i + Q), o.subarray(i, i + Q), Q)
    expect(Array.from(o)).toEqual(Array.from(x))
    expect(p.active).toBe(false)
  })

  it('COMPRESSOR -8 dB 4:1 hard knee: a 0 dBFS sine comes out at -6 dB', () => {
    const out = run(dyn('COMPRESSOR', { threshold: -8, ratio: ratio(4), knee: 0, attack: 1, release: 50 }), sine(1000, 0, N))
    expect(peakDb(out, N / 2)).toBeCloseTo(-6, 0)
  })

  it('COMPRESSOR below the threshold leaves the level; OUTGAIN adds on', () => {
    const out = run(dyn('COMPRESSOR', { threshold: -8, ratio: ratio(4), knee: 0, outGain: 3 }), sine(1000, -20, N))
    expect(peakDb(out, N / 2)).toBeCloseTo(-17, 0)
  })

  it('GATE -26 dB, RANGE -∞: -40 dBFS is silenced, -10 dBFS passes', () => {
    const g = dyn('GATE', { threshold: -26, range: -Infinity, attack: 0, hold: 2, decay: 20 })
    expect(peakDb(run(g, sine(1000, -40, N)), N / 2)).toBeLessThan(-100)
    expect(peakDb(run(g, sine(1000, -10, N)), N / 2)).toBeCloseTo(-10, 0)
    expect(run(g, sine(1000, -40, N)).every(Number.isFinite)).toBe(true)
  })

  it('DUCKING: a loud key lowers the signal by RANGE', () => {
    const d = dyn('DUCKING', { threshold: -26, range: -20, attack: 0, hold: 2, decay: 50 })
    const x = sine(500, -10, N)
    expect(peakDb(run(d, x, sine(1000, -6, N)), N / 2)).toBeCloseTo(-30, 0)
    expect(peakDb(run(d, x, new Float32Array(N)), N / 2)).toBeCloseTo(-10, 0)
  })

  it('EXPANDER 2:1 below -26 dB: -36 dBFS comes out at -46 dB', () => {
    const out = run(dyn('EXPANDER', { threshold: -26, ratio: ratio(2), knee: 0, attack: 1, release: 50 }), sine(1000, -36, N))
    expect(peakDb(out, N / 2)).toBeCloseTo(-46, 0)
  })

  it('COMPANDER-H follows its curve above the threshold and in the width', () => {
    const d = dyn('COMPANDER-H', { threshold: -10, ratio: ratio(4), width: 6, outGain: 0, attack: 1, release: 50 })
    expect(peakDb(run(d, sine(1000, -2, N)), N / 2)).toBeCloseTo(dynCurve(dynSettings(d, FS)!, -2), 0)
    expect(peakDb(run(d, sine(1000, -13, N)), N / 2)).toBeCloseTo(-13, 0)
  })

  it('DE-ESSER lowers a loud 8 kHz and leaves 200 Hz', () => {
    const d = dyn('DE-ESSER', { threshold: -20, freq: 5000, deType: 'HPF', q: 1.6 })
    expect(peakDb(run(d, sine(8000, -3, N)), N / 2)).toBeLessThan(-8)
    expect(peakDb(run(d, sine(200, -3, N)), N / 2)).toBeCloseTo(-3, 0)
  })

  it('reports the gain reduction since it was last read', () => {
    const p = new Dynamics(FS)
    p.set(dynSettings(dyn('COMPRESSOR', { threshold: -20, ratio: ratio(Infinity), knee: 0, attack: 0 }), FS))
    const x = sine(1000, 0, Q)
    const o = new Float32Array(Q)
    for (let b = 0; b < 100; b++) p.process(x, x, o, Q)
    expect(20 * Math.log10(p.takeGr())).toBeLessThan(-15)
  })
})
