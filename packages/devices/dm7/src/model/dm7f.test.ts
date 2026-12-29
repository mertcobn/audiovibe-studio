import { describe, expect, it } from 'vitest'
import { createDm7State } from './state'
import { decodeDm7f, decodeDm7File, dm7fName, encodeDm7f, encodeDm7Json } from './dm7f'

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
  it('the JSON file beside it: audiovibe.dm7, loads back like the .dm7f', () => {
    const s = createDm7State()
    s.channels[5].fader = -7
    const text = encodeDm7Json(s, new Date('2026-12-29T10:00:00Z'))
    expect(JSON.parse(text)).toMatchObject({ app: 'audiovibe.dm7', version: 1, saved: '2026-12-29T10:00:00.000Z' })
    expect(decodeDm7File(text)?.channels[5].fader).toBe(-7)
    expect(decodeDm7File(encodeDm7f(s))?.channels[5].fader).toBe(-7)
    expect(decodeDm7File(JSON.stringify({ app: 'audiovibe.pm7', version: 1, state: s }))).toBeNull()
    expect(decodeDm7File(JSON.stringify({ app: 'audiovibe.dm7', version: 1, state: { version: 99 } }))).toBeNull()
    expect(decodeDm7File('nonsense')).toBeNull()
  })
})
