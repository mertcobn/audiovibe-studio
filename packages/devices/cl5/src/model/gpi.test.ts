import { describe, expect, it } from 'vitest'
import { createGpi, GPI_OUT_FUNCTIONS, outLevel, turnThreshold } from './gpi'
import { FADER_TOP_STEP, stepToDb } from './fader'
import { columns } from './userSetup'

describe('GPI (RM p237-242)', () => {
  it('five ports each, thresholds −60 / −∞', () => {
    const g = createGpi()
    expect([g.in.length, g.out.length, g.faderStart.length]).toEqual([5, 5, 5])
    expect(stepToDb(g.upstroke)).toBeCloseTo(-60, 0)
    expect(g.downstroke).toBe(0)
  })
  it('output level follows polarity', () => {
    const o = createGpi().out[0]
    expect(outLevel(o, false)).toBe('H')
    expect(outLevel(o, true)).toBe('L')
    o.highActive = true
    expect(outLevel(o, true)).toBe('H')
  })
  it('GPI OUT functions and parameters', () => {
    const [fns, p1, p2] = columns(GPI_OUT_FUNCTIONS, { fn: 'GPI IN ACTIVE IND.', p1: 'SPECIFIC PORT', p2: 'PORT 1' })
    expect(fns).toContain('USER DEF. KEY ACTIVE IND.')
    expect(p1).toEqual(['SPECIFIC PORT'])
    expect(p2.length).toBe(5)
  })
  it('threshold stays in range', () => {
    expect(turnThreshold(FADER_TOP_STEP, 5, FADER_TOP_STEP)).toBe(FADER_TOP_STEP)
    expect(turnThreshold(0, -5, FADER_TOP_STEP)).toBe(0)
  })
})
