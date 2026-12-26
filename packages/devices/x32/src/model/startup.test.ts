import { describe, expect, it } from 'vitest'
import { produce } from 'immer'
import { convertStartup, startupState } from './startup'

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

describe('the source changes on an open console', () => {
  it('site → DAW: line check names, microphone gains and pans go back to factory; the user’s stay', () => {
    const s = produce(startupState('lineCheck'), (d) => {
      d.strips[1].gain = 3
      d.strips[2].name = 'Snare'
      convertStartup(d, 'plain')
    })
    expect([s.strips[0].name, s.strips[0].gain]).toEqual(['', 0])
    expect([s.strips[1].name, s.strips[1].gain]).toEqual(['', 3])
    expect([s.strips[2].name, s.strips[2].gain]).toEqual(['Snare', 0])
    expect(s.strips[7].pan).toBe(0)
  })
  it('DAW → site: untouched channels take the line check, a changed one stays', () => {
    const s = produce(startupState('plain'), (d) => {
      d.strips[1].gain = 3
      convertStartup(d, 'lineCheck')
    })
    expect([s.strips[0].name, s.strips[0].gain]).toEqual(['Kick In', 6])
    expect([s.strips[1].name, s.strips[1].gain]).toEqual(['', 3])
  })
})
