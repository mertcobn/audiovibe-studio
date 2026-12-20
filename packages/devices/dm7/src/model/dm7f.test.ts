import { describe, expect, it } from 'vitest'
import { createDm7State } from './state'
import { decodeDm7f, dm7fName, encodeDm7f } from './dm7f'

describe('DM7 .dm7f settings file (RM p.368)', () => {
  it('saves and loads the settings; refuses anything that is not this site\'s file', () => {
    const s = createDm7State()
    s.channels[3].fader = -12
    const back = decodeDm7f(encodeDm7f(s, 'x'.repeat(80)))
    expect(back?.channels[3].fader).toBe(-12)
    expect(JSON.parse(encodeDm7f(s, 'x'.repeat(80))).comment).toHaveLength(54)
    expect(decodeDm7f('\u0000YAMAHA binary')).toBeNull()
    expect(decodeDm7f('{"data":{}}')).toBeNull()
  })
  it('names: up to 16 characters and .dm7f', () => {
    expect(dm7fName('Konser 2026 Aralik Final')).toBe('Konser_2026_Aral.dm7f')
  })
})
