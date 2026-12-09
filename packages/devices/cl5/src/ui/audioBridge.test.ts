import { expect, it } from 'vitest'
import { produce } from 'immer'
import { createInitialConsole } from '../model/console'
import { createFrontPanel } from '../model/frontPanel'
import { applyLineCheck } from '../model/lineCheck'
import { mixArgs } from './audioBridge'

// A project with two CL5s runs the second one from its saved state with the same mixArgs (device.ts).
const c = produce(createInitialConsole(), applyLineCheck)
const loud = (row: number[]) => row.some((g) => g !== 0)

it('PHONES plays the console\'s headphone output; a stage with nobody listening is silent', () => {
  const phones = mixArgs(c, createFrontPanel(), 'phones', [])
  expect(phones.taps.speakers.some(loud)).toBe(true)
  const stage = mixArgs(c, createFrontPanel(), 'stage', [])
  expect(stage.taps.speakers.some(loud)).toBe(false)
  expect(stage.taps.subs.some(loud)).toBe(false)
  // the console itself runs the same either way
  expect(stage.graph).toEqual(phones.graph)
})
