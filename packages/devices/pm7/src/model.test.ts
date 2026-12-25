import { deviceModelContract } from '@audiovibe/device-kit/testing'
import { expect, it } from 'vitest'
import { PM7_JACKS, pm7Model } from './model'

deviceModelContract(pm7Model, PM7_JACKS.map((j) => j.id))

it('has the 24 audio jacks of the CSD-R7 rear, named as printed (OM p.7)', () => {
  expect(PM7_JACKS).toHaveLength(24)
  expect(new Set(PM7_JACKS.map((j) => j.id)).size).toBe(24)
  expect(pm7Model.jackName('IN8')).toBe('OMNI IN 8')
  expect(pm7Model.jackName('OUT1')).toBe('OMNI OUT 1')
  expect(pm7Model.jackName('AESIN78')).toBe('AES/EBU IN 7/8')
})
