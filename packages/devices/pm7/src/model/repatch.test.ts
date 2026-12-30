import { describe, expect, it } from 'vitest'
import { produce } from 'immer'
import { createPm7State, parsePm7State } from './state'
import { packMix, unpackMix } from './scenes'
import { mountDevice, onlineDevice } from './dante'
import { patchStrays, repatch } from './repatch'
import { startupState } from './startup'

const moves = new Map(Array.from({ length: 32 }, (_, i) => [`Y1.${i + 1}`, `M1.${i + 1}`] as const))
const back = new Map([...moves].map(([a, b]) => [b, a] as const))

describe('the PM7 patch follows a source that moved to another stage box', () => {
  it('INPUT A and B of the moved ports; everything else stays, and it comes back the same', () => {
    const s = produce(startupState('lineCheck'), (d) => { d.patch.inputs[1] = 'DANTE 40'; d.patch.inputs[2] = 'OMNI 3'; d.patch.inputsB[0] = 'DANTE 9' })
    const next = repatch(s, moves)
    expect(next.patch.inputs.slice(0, 4)).toEqual(['RPIO 1', 'DANTE 40', 'OMNI 3', 'RPIO 4'])
    expect(next.patch.inputsB[0]).toBe('RPIO 9')
    expect(next.patch.outputs).toBe(s.patch.outputs)
    expect(repatch(next, back).patch).toEqual(s.patch)
  })
  it('goes by the DANTE PATCH of HY SLOT2, not by the number', () => {
    const s = produce(startupState('lineCheck'), (d) => { mountDevice(d, 0, onlineDevice({ unit: 1, model: 'Rio3224-D3' })); d.dante.ins[0] = 'Y1.5'; d.dante.ins[4] = '' })
    expect(repatch(s, moves).patch.inputs.slice(0, 6)).toEqual(['RPIO 5', 'RPIO 2', 'RPIO 3', 'RPIO 4', 'DANTE 5', 'RPIO 6'])
  })
  it('the scenes too: a recall does not bring the old box back', () => {
    const s = startupState('lineCheck')
    const data = packMix(structuredClone(s))
    const next = repatch({ ...s, scenes: [{ num: 100, data }] }, moves)
    expect(unpackMix(next.scenes[0].data).patch.inputs[3]).toBe('RPIO 4')
    expect(unpackMix(next.scenes[0].data).channels[3]).toEqual(s.channels[3])
  })
  it('nothing to move, or a broken save: the same object', () => {
    const s = createPm7State()
    expect(repatch(s, moves)).toBe(s)
    for (const raw of [undefined, null, 'x', { version: 1, patch: 3, scenes: 'x' }]) expect(repatch(raw, moves)).toBe(raw)
    expect(parsePm7State(repatch(JSON.parse(JSON.stringify(startupState('lineCheck'))), moves)).patch.inputs[0]).toBe('RPIO 1')
  })
})

it('opening: a track no channel plays yet gets its own channel', () => {
  const s = startupState('plain', 1, true)
  const next = patchStrays(s, [...Array.from({ length: 64 }, (_, i) => `M1.${i + 1}`), 'Y3.1', 'Y3.2'])
  expect(next.patch.inputs.slice(62, 67)).toEqual(['RPIO 63', 'RPIO 64', 'DANTE 65', 'DANTE 66', ''])
  // moved by hand: its input is on the console already
  expect(patchStrays(s, ['M1.9'])).toBe(s)
})

it('a console opened on the RPio622 still feeds the outputs of a Rio', () => {
  const s = startupState('lineCheck', 1)
  expect(s.patch.dante.slice(14, 16)).toEqual(['st a l', 'st a r'])
  expect(s.patch.twin.slice(14, 16)).toEqual(['st a l', 'st a r'])
})
