import { produce } from 'immer'
import { expect, it } from 'vitest'
import { convertStartup, startupState } from './startup'
import { createDm7State } from './state'

it('plain start: factory console with every fader at 0 dB', () => {
  const s = startupState('plain')
  expect(s.channels.every((c) => c.fader === 0)).toBe(true)
  expect(s.channels[0].name).toBe(createDm7State().channels[0].name)
})

it('line check: CH 33-58 (Rio Y1 over Dante) named like the site\'s tracks, CL5 head amps, OH panned; bays on CH 25-48', () => {
  const s = startupState('lineCheck')
  expect(s.channels[32]).toMatchObject({ name: 'Kick In', gain: 20, fader: 0 })
  expect(s.channels[56]).toMatchObject({ name: 'Lead Vox', gain: 35 })
  expect(s.channels[39].pan).toBe(-63)
  expect(s.channels[40].pan).toBe(63)
  expect(s.channels[0].name).toBe('ch 1')
  expect(s.channels[58].name).toBe('ch59')
  expect(s.ui).toMatchObject({ layerL: 2, layerC: 3 })
})

it('the source changes: untouched names, microphone gains and pans follow it, what the user set stays', () => {
  const lc = produce(startupState('lineCheck'), (d) => {
    d.channels[33].gain = 12
    d.channels[34].name = 'My Snare'
  })
  const plain = produce(lc, (d) => convertStartup(d, 'plain'))
  expect(plain.channels[32]).toMatchObject({ name: 'ch33', gain: -6, fader: 0 })
  expect(plain.channels[39].pan).toBe(0)
  expect(plain.channels[33].gain).toBe(12)
  expect(plain.channels[34]).toMatchObject({ name: 'My Snare', gain: -6 })
  const back = produce(plain, (d) => convertStartup(d, 'lineCheck'))
  expect(back.channels[32]).toMatchObject({ name: 'Kick In', gain: 20 })
  expect(back.channels[39].pan).toBe(-63)
  expect(back.channels[33].gain).toBe(12)
})
