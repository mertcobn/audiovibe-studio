import { expect, it } from 'vitest'
import { startupState } from './startup'
import { createDm7State } from './state'

it('plain start: factory console with every fader at 0 dB', () => {
  const s = startupState('plain')
  expect(s.channels.every((c) => c.fader === 0)).toBe(true)
  expect(s.channels[0].name).toBe(createDm7State().channels[0].name)
})

it('line check: CH 1-26 named like the site\'s tracks, CL5 head amps (same scale), OH panned', () => {
  const s = startupState('lineCheck')
  expect(s.channels[0]).toMatchObject({ name: 'Kick In', gain: 20, fader: 0 })
  expect(s.channels[24]).toMatchObject({ name: 'Lead Vox', gain: 35 })
  expect(s.channels[7].pan).toBe(-63)
  expect(s.channels[8].pan).toBe(63)
  expect(s.channels[26].name).toBe('ch 27')
})
