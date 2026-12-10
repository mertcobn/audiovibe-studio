// The meter of the DYNAMICS fields (RM p13: output level green, gain reduction orange when the
// dynamics is on, threshold a white line) on a -72 … 0 dB scale.
import { expect, it } from 'vitest'
import { dynMeterBars } from './dynFieldMeter'

it('level bar on the -72 … 0 dB scale; gain reduction shown above the level only while on', () => {
  expect(dynMeterBars(-36, 0, true)).toEqual({ level: 0.5, gr: null })
  expect(dynMeterBars(-36, -18, true)).toEqual({ level: 0.5, gr: [0.5, 0.75] })
  expect(dynMeterBars(-36, -18, false)).toEqual({ level: 0.5, gr: null })
  expect(dynMeterBars(-Infinity, -6, true)).toEqual({ level: 0, gr: null })
  expect(dynMeterBars(-10, -30, true)).toEqual({ level: 62 / 72, gr: [62 / 72, 1] })
  expect(dynMeterBars(6, 0, true).level).toBe(1)
})
