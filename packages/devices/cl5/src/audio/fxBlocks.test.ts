// The shared blocks of the effect types (fxBlocks.ts).
import { describe, expect, it } from 'vitest'
import { FracDelay } from './fxBlocks'

describe('FracDelay', () => {
  it('reads between samples', () => {
    const d = new FracDelay(100)
    for (let n = 0; n < 10; n++) d.write(n === 0 ? 1 : 0)
    expect(d.read(9)).toBe(1)
    expect(d.read(8.5)).toBeCloseTo(0.5, 6)
  })

  it('a delay a hair above a whole sample, at the buffer wrap, is never NaN', () => {
    const d = new FracDelay(1.4 * 48000)
    const t = 976 + 1e-12
    for (let n = 0; n < 977; n++) d.write(n === 0 ? 1 : 0)
    expect(d.read(t)).toBeCloseTo(1, 6)
  })
})
