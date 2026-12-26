import { deviceModelContract } from '@audiovibe/device-kit/testing'
import { describe, expect, it } from 'vitest'
import { RPIO622_JACKS, rpio622Model } from './model'
import { jackPlace } from './layout'
import { createRpio622State, parseRpio622State } from './model/state'

deviceModelContract(rpio622Model, RPIO622_JACKS.map((j) => j.id))

describe('RPio622 as in the product photo', () => {
  it('has 64 mic/line inputs, 16 outputs and 8 + 8 AES/EBU connectors', () => {
    const of = (kind: string, direction: string) => RPIO622_JACKS.filter((j) => j.kind === kind && j.direction === direction).length
    expect([of('analog', 'in'), of('analog', 'out'), of('aes', 'in'), of('aes', 'out')]).toEqual([64, 16, 8, 8])
    expect(new Set(RPIO622_JACKS.map((j) => j.id)).size).toBe(96)
  })

  it('names a jack by its RY slot', () => {
    expect(rpio622Model.jackName('IN17')).toBe('RY2 INPUT 1')
    expect(rpio622Model.jackName('OUT16')).toBe('RY5 OUTPUT 16')
    expect(rpio622Model.jackName('AESIN12')).toBe('RY6 AES/EBU IN 1-2')
  })

  it('keeps UNIT ID within M1-M8 and S1-S8 (System Setup Guide p.36)', () => {
    expect(parseRpio622State({ ...createRpio622State(), unitId: 40 }).unitId).toBe(16)
  })

  it('has every connector of the photo at a place of its own', () => {
    expect(new Set(RPIO622_JACKS.map((j) => Object.values(jackPlace(j.id)).join())).size).toBe(96)
    expect(jackPlace('AESOUT12').y).toBeGreaterThan(jackPlace('AESIN12').y)
  })
})
