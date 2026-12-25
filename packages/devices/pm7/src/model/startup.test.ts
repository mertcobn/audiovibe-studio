import { describe, expect, it } from 'vitest'
import { startupState } from './startup'

describe('PM7 with no saved settings', () => {
  it('the site\'s sounds: a line check on CH 1-26 from the first Rio, faders up', () => {
    const s = startupState('lineCheck')
    expect(s.channels[0]).toMatchObject({ name: 'Kick In', gain: 20, fader: 0 })
    expect(s.channels[7]).toMatchObject({ name: 'OH L', pan: -63 })
    expect(s.patch.inputs[0]).toBe('DANTE 1')
    expect(s.patch.outputs.slice(6, 8)).toEqual(['st a l', 'st a r'])
  })
  it('own sounds: patched 1 to 1, the channels as from the factory', () => {
    const s = startupState('plain')
    expect(s.channels[0].name).toBe('ch 1')
    expect(s.channels[0].gain).toBe(-6)
    expect(s.patch.inputs[119]).toBe('DANTE 120')
    expect(s.patch.dante.slice(14, 17)).toEqual(['st a l', 'st a r', ''])
  })
})
