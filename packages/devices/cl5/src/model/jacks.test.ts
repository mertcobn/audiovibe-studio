import { describe, expect, it } from 'vitest'
import { produce } from 'immer'
import { createInitialConsole } from './console'
import { applyLineCheck } from './lineCheck'
import { UNITY_STEP } from './fader'
import { setDeviceOutput } from './dante'
import { jackFeeds, OMNI_JACKS, RIO_JACKS, stageJacks } from './jacks'
import { zeroRow } from './consoleSources'

const start = produce(createInitialConsole(), applyLineCheck)
const H = Math.SQRT1_2

/** CH5 → MIX 1 at 0 dB; MIX 1 → DANTE 1 (factory patch, RM p16) → Rio OUTPUT 1. */
const wedgeMix = produce(start, (x) => {
  x.channels.CH5.sends[0].level = UNITY_STEP
  x.channels.MIX1.fader = UNITY_STEP
  setDeviceOutput(x.dante, 1, 1, 1)
})
const jacks = (c: typeof start) => jackFeeds(c, 1, 32)

describe('stage jacks (Rio OUTPUT PATCH, OMNI OUT)', () => {
  it('at the factory every Rio jack is silent (Rio OUTPUT PATCH empty); OMNI OUT 7/8 carry ST L/R (RM p16)', () => {
    const j = jacks(start)
    for (let n = 1; n <= 16; n++) expect(j[`RIO${n}`].every((g) => g === 0)).toBe(true)
    expect(j.OMNIOUT7[4]).toBeCloseTo(H * H) // CH5: pan −3 dB, BAL −3 dB
    expect(j.OMNIOUT1.every((g) => g === 0)).toBe(true) // MIX 1: no sends at Scene 000
  })

  it('Rio OUTPUT 1 ← DANTE 1 carries MIX 1', () => {
    expect(jacks(wedgeMix).RIO1[4]).toBeCloseTo(1)
  })

  it('16 Rio jacks and 8 OMNI OUT jacks; a missing row is silent', () => {
    expect(RIO_JACKS).toHaveLength(16)
    expect(OMNI_JACKS).toHaveLength(8)
    const j = stageJacks([], {}, 4)
    expect(Object.keys(j)).toHaveLength(24)
    expect(j.RIO16).toEqual(zeroRow(4))
  })
})
