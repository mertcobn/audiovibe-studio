import { describe, expect, it } from 'vitest'
import { createDelayScale, DELAY_MAX_MS, delayUnitLabel, formatDelay, turnDelay } from './delay'

describe('DELAY SCALE (RM p41)', () => {
  it('converts ms with the values of the DELAY SCALE window', () => {
    expect(formatDelay(1000, { unit: 'meter', frameRate: '30' })).toBe('343.6')
    expect(formatDelay(1000, { unit: 'feet', frameRate: '30' })).toBe('1127.3')
    expect(formatDelay(10, { unit: 'sample', frameRate: '30' })).toBe('480') // Fs = 48 kHz
    expect(formatDelay(1000, { unit: 'frame', frameRate: '25' })).toBe('25.0')
    expect(formatDelay(1000, { unit: 'frame', frameRate: '29.97D' })).toBe('30.0')
    expect(formatDelay(5, { unit: 'ms', frameRate: '30' })).toBe('') // ms is shown above the knob only
  })

  it('frames show as "fr"; the factory scale is meter', () => {
    expect(delayUnitLabel({ unit: 'frame', frameRate: '24' })).toBe('fr')
    expect(createDelayScale().unit).toBe('meter')
  })

  it('delay stays within 0-1000 ms (RM p299)', () => {
    expect(turnDelay(0, -3, false)).toBe(0)
    expect(turnDelay(999.5, 5, false)).toBe(DELAY_MAX_MS)
    expect(turnDelay(0, 1, true)).toBeCloseTo(1 / 48)
    expect(turnDelay(10, 2, false)).toBe(12)
  })
})
