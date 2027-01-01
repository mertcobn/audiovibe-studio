import { expect, it } from 'vitest'
import { danteAudio } from './danteAudio'
import { createDanteSetup } from './danteSetup'

it('LATENCY carries the daisy chain the DANTE SETUP table says: 3, 5, 10, 20 devices; longer ones lose packets', () => {
  const late = (latency: number, devices: number, secondary: 'DAISY CHAIN' | 'REDUNDANT' = 'DAISY CHAIN') => danteAudio({ ...createDanteSetup(), latency, secondary }, devices, false).late
  expect([late(0.25, 3), late(0.25, 4)]).toEqual([false, true])
  expect([late(0.5, 5), late(0.5, 6)]).toEqual([false, true])
  expect([late(1, 10), late(1, 11)]).toEqual([false, true])
  expect([late(2, 20), late(2, 21), late(5, 99)]).toEqual([false, true, false])
  // a star on one switch has few hops however many devices it has
  expect(late(0.25, 9, 'REDUNDANT')).toBe(false)
})
