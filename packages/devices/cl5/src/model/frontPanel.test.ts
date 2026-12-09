import { describe, expect, it } from 'vitest'
import { createFrontPanel, monitorLevelGain, MONITOR_LEVEL_MAX, phonesLevelGain, PHONES_LEVEL_MAX } from './frontPanel'

describe('front edge knobs (OM p16)', () => {
  it('the site opens with PHONES LEVEL fully up', () => {
    expect(createFrontPanel().phonesLevel).toBe(PHONES_LEVEL_MAX)
  })

  it('PHONES LEVEL taper: −∞ at 0, −12 dB at 5, 0 dB fully up', () => {
    expect(phonesLevelGain(0)).toBe(0)
    expect(20 * Math.log10(phonesLevelGain(5))).toBeCloseTo(-12.04, 1)
    expect(phonesLevelGain(10)).toBeCloseTo(1)
  })
})

describe('MONITOR LEVEL knob (OM p14)', () => {
  it('opens fully up, so the monitor is as loud as before the knob turned', () => {
    expect(createFrontPanel().monitorLevel).toBe(MONITOR_LEVEL_MAX)
    expect(monitorLevelGain(MONITOR_LEVEL_MAX)).toBeCloseTo(1)
    expect(monitorLevelGain(0)).toBe(0)
    expect(20 * Math.log10(monitorLevelGain(5))).toBeCloseTo(-12.04, 1)
  })
})
