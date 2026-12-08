import { describe, expect, it } from 'vitest'
import { createFrontPanel, phonesLevelGain, PHONES_LEVEL_MAX } from './frontPanel'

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
