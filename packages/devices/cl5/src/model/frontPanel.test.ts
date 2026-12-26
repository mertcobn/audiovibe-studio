import { describe, expect, it } from 'vitest'
import { createFrontPanel, monitorLevelGain, MONITOR_LEVEL_MAX } from './frontPanel'

describe('MONITOR LEVEL knob (OM p14)', () => {
  it('opens fully up, so the monitor is as loud as before the knob turned', () => {
    expect(createFrontPanel().monitorLevel).toBe(MONITOR_LEVEL_MAX)
    expect(monitorLevelGain(MONITOR_LEVEL_MAX)).toBeCloseTo(1)
    expect(monitorLevelGain(0)).toBe(0)
    expect(20 * Math.log10(monitorLevelGain(5))).toBeCloseTo(-12.04, 1)
  })
})
