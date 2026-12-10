import { describe, expect, it } from 'vitest'
import { DelayLine } from './delayDsp'

const Q = 128

describe('DelayLine (delayDsp.ts)', () => {
  it('delays a click by the set number of samples, across render quanta', () => {
    const d = new DelayLine(48000)
    d.set(300)
    const out: number[] = []
    for (let b = 0; b < 4; b++) {
      const x = new Float32Array(Q)
      if (b === 0) x[5] = 1
      d.process(x, Q)
      out.push(...x)
    }
    expect(out.indexOf(1)).toBe(305)
    expect(out.filter((v) => v !== 0)).toEqual([1])
  })

  it('0 samples: passes the signal unchanged', () => {
    const d = new DelayLine(48000)
    const x = Float32Array.from({ length: Q }, (_, i) => i / Q)
    const y = x.slice()
    d.process(y, Q)
    expect(y).toEqual(x)
  })

  it('rings while delayed sound is still inside, then stops', () => {
    const d = new DelayLine(48000)
    d.set(1000)
    const x = new Float32Array(Q)
    x[0] = 1
    d.process(x, Q)
    let blocks = 0
    while (d.ringing && blocks < 100) {
      d.process(new Float32Array(Q), Q)
      blocks++
    }
    expect(blocks).toBeGreaterThanOrEqual(Math.floor(1000 / Q))
    expect(blocks).toBeLessThan(20)
  })

  it('never more than its longest delay', () => {
    const d = new DelayLine(1000)
    d.set(5000)
    expect(d.samples).toBe(1000)
  })
})
