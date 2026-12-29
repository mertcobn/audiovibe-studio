import { describe, expect, it } from 'vitest'
import { mixerFileApp, mixerFileModel, mixerFileName, readMixerState, writeMixerFile } from './mixerFile'

const now = new Date('2026-12-29T12:00:00Z')

describe('mixer file', () => {
  it('names the app audiovibe and the model', () => {
    expect(mixerFileApp('pm7')).toBe('audiovibe.pm7')
  })

  it('writes the shared header and the state', () => {
    expect(JSON.parse(writeMixerFile('dm7', { version: 3, a: 1 }, now))).toEqual({ app: 'audiovibe.dm7', version: 1, saved: '2026-12-29T12:00:00.000Z', state: { version: 3, a: 1 } })
  })

  it('reads the state back', () => {
    const data = JSON.parse(writeMixerFile('x32', { a: 2 }, now))
    expect(mixerFileModel(data)).toBe('x32')
    expect(readMixerState(data, 'x32')).toEqual({ a: 2 })
  })

  it('knows the CL5 file by its old and new name', () => {
    expect(mixerFileModel({ app: 'cl5-demo-learning', version: 1 })).toBe('cl5')
    expect(mixerFileModel({ app: 'audiovibe.cl5', version: 1 })).toBe('cl5')
  })

  it('refuses what is not a mixer file', () => {
    expect(mixerFileModel({ app: 'audiovibe-workspace', version: 1 })).toBeNull()
    expect(mixerFileModel(null)).toBeNull()
    expect(mixerFileModel([])).toBeNull()
    expect(mixerFileModel({ app: 'audiovibe.' })).toBeNull()
  })

  it('refuses another model, a newer version or a file without state', () => {
    expect(readMixerState({ app: 'audiovibe.dm7', version: 1, state: {} }, 'pm7')).toBeNull()
    expect(readMixerState({ app: 'audiovibe.dm7', version: 2, state: {} }, 'dm7')).toBeNull()
    expect(readMixerState({ app: 'audiovibe.dm7', version: 1 }, 'dm7')).toBeNull()
    expect(readMixerState({ app: 'audiovibe.dm7', version: 1, state: [1] }, 'dm7')).toBeNull()
  })

  it('makes a file name from the label', () => {
    expect(mixerFileName('FOH: DM7', 'DM7')).toBe('FOH  DM7.json')
    expect(mixerFileName(' / ', 'PM7')).toBe('PM7.json')
    expect(mixerFileName('Sahne', 'X32', '.scn')).toBe('Sahne.scn')
  })
})
