import { describe, expect, it } from 'vitest'
import { createInitialConsole } from './console'
import { ALL_CHANNEL_IDS } from './ids'
import { headAmpOf } from './headamp'

describe('Scene 000 console state', () => {
  const c = createInitialConsole()

  it('has every CL5 channel', () => {
    expect(Object.keys(c.channels)).toHaveLength(ALL_CHANNEL_IDS.length)
    expect(ALL_CHANNEL_IDS.filter((id) => id.startsWith('CH'))).toHaveLength(72)
    expect(c.dcas).toHaveLength(16)
  })

  it('input channels: 24 MIX + 8 MATRIX sends; MIX: 8 MATRIX sends; MATRIX: none', () => {
    expect(c.channels.CH1.sends).toHaveLength(32)
    expect(c.channels.STIN1L.sends).toHaveLength(32)
    expect(c.channels.MIX1.sends).toHaveLength(8)
    expect(c.channels.STL.sends).toHaveLength(8)
    expect(c.channels.MTRX1.sends).toHaveLength(0)
  })

  it('factory names are four characters (RM p13, p18, p32)', () => {
    expect(c.channels.CH1.name).toBe('ch 1')
    expect(c.channels.CH49.name).toBe('ch49')
    expect(c.channels.MIX10.name).toBe('MX10')
    expect(c.channels.STIN1L.name).toBe('Rt1L')
  })

  it('input defaults from the manual', () => {
    const ch = c.channels.CH1
    expect(ch.name).toBe('ch 1')
    expect(headAmpOf(c, 'CH1')?.gain).toBe(-6) // RM p31
    expect(ch.on).toBe(true)
    expect(ch.fader).toBe(0) // -∞
    expect(ch.toStereo).toBe(true)
    expect(ch.toMono).toBe(false)
  })
})

describe('head amps follow the input patch (RM p29-31)', () => {
  const c = createInitialConsole()
  it('CH1 uses Rio input 1, CH65 uses OMNI 1, ST IN has none', () => {
    expect(headAmpOf(c, 'CH1')).toBe(c.dante.ha[1][0])
    expect(headAmpOf(c, 'CH65')).toBe(c.omniHa[0])
    expect(headAmpOf(c, 'STIN1L')).toBeUndefined()
  })
  it('DANTE 33-64 carry no Rio input at Initial Data', () => {
    expect(headAmpOf(c, 'CH40')).toBeUndefined()
  })
  it('two channels on the same port share one head amp', () => {
    const d = { ...c, patch: { ...c.patch, input: { ...c.patch.input, CH2: 'DANTE1' } } }
    expect(headAmpOf(d, 'CH2')).toBe(headAmpOf(d, 'CH1'))
  })
})
