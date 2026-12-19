import { deviceModelContract } from '@audiovibe/device-kit/testing'
import { expect, it } from 'vitest'
import { DM7_JACKS, dm7Model } from './model'

deviceModelContract(dm7Model, DM7_JACKS.map((j) => j.id))

it('has 52 cable jacks named as printed', () => {
  expect(DM7_JACKS).toHaveLength(52)
  expect(dm7Model.jackName('IN5')).toBe('INPUT 5')
  expect(dm7Model.jackName('OUT16')).toBe('OMNI OUT 16')
  expect(dm7Model.jackName('AESOUT34')).toBe('AES/EBU OUT 3/4')
})
