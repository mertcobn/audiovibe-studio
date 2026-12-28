import { expect, it } from 'vitest'
import { produce } from 'immer'
import { createInitialConsole } from '../model/console'
import { createFrontPanel } from '../model/frontPanel'
import { applyLineCheck } from '../model/lineCheck'
import { mixArgs } from './audioBridge'
import { UNITY_STEP } from '../model/fader'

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

it('delays: INPUT DELAY per node; a listened jack with a delay is played from its delayed tap', () => {
  const d = produce(c, (x) => {
    x.channels.CH1.delay = { on: true, ms: 10 }
    x.patch.output.OMNIOUT1 = 'STL'
    x.patch.outPort.OMNIOUT1 = { ...x.patch.outPort.OMNIOUT1, delayOn: true, delayMs: 20 }
  })
  const m = mixArgs(d, createFrontPanel(), 'stage', [{ place: 'L', sub: false, inputs: ['OMNIOUT1', null] }])
  expect(m.graph.delays[0]).toBe(10)
  expect(m.taps.omniDelays[0]).toBe(20)
  const width = m.taps.omniOut[0].length
  const tap = width + m.taps.rioOut.length // OMNI OUT 1 is the tap after the Rio jacks
  expect(m.taps.speakers[0][tap]).toBe(1)
  // only through the delayed tap: none of the jack's own gains
  expect(m.taps.speakers[0].slice(0, width).some((g) => g !== 0)).toBe(false)
  // without a delay the jack's own row, as before
  const plain = mixArgs(c, createFrontPanel(), 'stage', [{ place: 'L', sub: false, inputs: ['OMNIOUT1', null] }])
  expect(plain.taps.speakers[0].length).toBe(width)
})

it('a Rio output the other console keeps (two CL5s, FOH first) carries nothing from this one', () => {
  const d = produce(c, (x) => {
    x.channels.CH5.sends[0].level = UNITY_STEP
    x.channels.MIX1.fader = UNITY_STEP
    x.dante.outputPatch[1][0] = 1
    x.dante.outputPatch[1][1] = 1
  })
  const all = mixArgs(d, createFrontPanel(), 'stage', [])
  const k1 = all.taps.rioJacks.indexOf('Y1.OUT1')
  const k2 = all.taps.rioJacks.indexOf('Y1.OUT2')
  expect(loud(all.taps.rioOut[k1])).toBe(true)
  const m = mixArgs(d, createFrontPanel(), 'stage', [], ['Y1.OUT1'])
  expect(loud(m.taps.rioOut[k1])).toBe(false)
  expect(m.taps.rioOut[k2]).toEqual(all.taps.rioOut[k2])
})

it('a listened Rio OUT jack goes to the Rio output stage (its OUTPUT GAIN, PHS, DLY), not to the speakers', async () => {
  const { setRioStage, stageFor } = await import('@audiovibe/engine')
  const d = produce(c, (x) => {
    x.channels.CH5.sends[0].level = UNITY_STEP
    x.channels.MIX1.fader = UNITY_STEP
    x.dante.outputPatch[1][0] = 1
  })
  const listeners = [{ place: 'L' as const, sub: false, inputs: ['Y1.OUT1'] }]
  const before = mixArgs(d, createFrontPanel(), 'stage', listeners)
  expect(before.taps.speakers.some(loud)).toBe(true)
  setRioStage({ jacks: stageFor(listeners, { 'Y1.OUT1': { trim: 1, delayMs: 30 } }), phones: null })
  try {
    const m = mixArgs(d, createFrontPanel(), 'stage', listeners)
    expect(m.taps.speakers.some(loud)).toBe(false)
    expect(loud(m.taps.stage![0])).toBe(true)
    expect(m.taps.stage!.slice(1).some(loud)).toBe(false)
  } finally {
    setRioStage({ jacks: [], phones: null })
  }
})
