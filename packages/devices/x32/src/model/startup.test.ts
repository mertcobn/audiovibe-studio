import { describe, expect, it } from 'vitest'
import { startupState } from './startup'

describe('X32 startup', () => {
  it('names CH 1-26 after the site tracks with the line check gains, pans the overheads', () => {
    const s = startupState('lineCheck')
    expect(s.strips[0].name).toBe('Kick In')
    expect(s.strips[0].gain).toBe(6)
    expect(s.strips[7].pan).toBe(-100)
    expect(s.strips[8].pan).toBe(100)
    expect(s.strips[26].name).toBe('')
    expect(s.main.fader).toBe(0)
    expect(s.strips[31].fader).toBe(0)
  })

  it('plain: factory names and gains, faders at 0 dB', () => {
    const s = startupState('plain')
    expect(s.strips[0].name).toBe('')
    expect(s.strips[0].gain).toBe(0)
    expect(s.strips[0].fader).toBe(0)
  })
})
