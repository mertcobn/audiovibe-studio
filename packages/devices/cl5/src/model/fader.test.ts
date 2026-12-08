import { describe, expect, it } from 'vitest'
import { dbToStep, FADER_TOP_STEP, formatDb, formatPan, formatStep, stepToDb, UNITY_STEP } from './fader'

describe('fader law', () => {
  it('bottom of travel is -∞ and top is +10 dB (RM p299)', () => {
    expect(stepToDb(0)).toBe(-Infinity)
    expect(stepToDb(FADER_TOP_STEP)).toBe(10)
  })

  it('round-trips the printed scale marks', () => {
    for (const db of [10, 5, 0, -5, -10, -20, -30, -40, -50, -60]) {
      expect(stepToDb(dbToStep(db))).toBeCloseTo(db, 0)
    }
  })

  it('is monotonic', () => {
    let prev = -Infinity
    for (let s = 1; s <= FADER_TOP_STEP; s++) {
      const db = stepToDb(s)
      expect(db).toBeGreaterThan(prev)
      prev = db
    }
  })

  it('has a unity step near 0 dB', () => {
    expect(Math.abs(stepToDb(UNITY_STEP))).toBeLessThan(0.1)
  })

  it('lowest non-zero step is -138 dB', () => {
    expect(stepToDb(1)).toBeCloseTo(-138, 0)
  })
})

describe('formatting', () => {
  it('formats levels', () => {
    expect(formatDb(-Infinity)).toBe('-∞')
    expect(formatDb(0)).toBe('0.00')
    expect(formatDb(5)).toBe('+5.00')
    expect(formatDb(-12.34)).toBe('-12.3')
  })

  it('formats pan as L63 … C … R63', () => {
    expect(formatPan(0)).toBe('C')
    expect(formatPan(-63)).toBe('L63')
    expect(formatPan(12)).toBe('R12')
  })
})

describe('scale marks read exactly', () => {
  it('the unity step shows 0.00 and the -10 mark shows -10.0', () => {
    expect(formatStep(UNITY_STEP)).toBe('0.00')
    expect(formatStep(dbToStep(-10))).toBe('-10.0')
  })
})
