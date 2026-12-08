import { describe, expect, it } from 'vitest'
import {
  BLOCK_A_BANKS,
  BLOCK_A_STRIPS,
  BLOCK_C_BANKS,
  BLOCK_C_STRIPS,
  CENTRALOGIC_INPUT_BANKS,
  CENTRALOGIC_OUTPUT_BANKS,
  CENTRALOGIC_STRIPS,
  pairOf,
  stripChannels,
} from './banks'
import { ALL_CHANNEL_IDS } from './ids'

describe('banks', () => {
  it('every bank fills its block exactly', () => {
    for (const b of BLOCK_A_BANKS) expect(b.strips).toHaveLength(BLOCK_A_STRIPS)
    for (const b of [...CENTRALOGIC_INPUT_BANKS, ...CENTRALOGIC_OUTPUT_BANKS]) expect(b.strips).toHaveLength(CENTRALOGIC_STRIPS)
    for (const b of BLOCK_C_BANKS) expect(b.strips).toHaveLength(BLOCK_C_STRIPS)
  })

  it('has the Bank Select keys printed on the panel (OM p10)', () => {
    expect(BLOCK_A_BANKS.map((b) => b.label)).toEqual([
      '1-16', '17-32', '33-48', '49-64', '65-72', 'ST IN', 'DCA', 'CUSTOM A1', 'CUSTOM A2',
    ])
    expect(CENTRALOGIC_INPUT_BANKS).toHaveLength(9)
    expect(CENTRALOGIC_OUTPUT_BANKS).toHaveLength(9)
    expect(BLOCK_C_BANKS).toHaveLength(9)
  })

  it('Block A ST IN puts L on odd strips and R on even strips (OM p11)', () => {
    const stin = BLOCK_A_BANKS.find((b) => b.label === 'ST IN')!
    expect(stin.strips.slice(0, 4)).toEqual(['STIN1L', 'STIN1R', 'STIN2L', 'STIN2R'])
  })

  it('all channel ids used in banks exist', () => {
    const all = [...BLOCK_A_BANKS, ...CENTRALOGIC_INPUT_BANKS, ...CENTRALOGIC_OUTPUT_BANKS, ...BLOCK_C_BANKS]
    for (const b of all) for (const t of b.strips) for (const id of stripChannels(t)) expect(ALL_CHANNEL_IDS).toContain(id)
  })

  it('pair strips control both sides', () => {
    expect(stripChannels('ST')).toEqual(['STL', 'STR'])
    expect(stripChannels('STIN3')).toEqual(['STIN3L', 'STIN3R'])
    expect(stripChannels('DCA1')).toEqual([])
    expect(pairOf('STIN3R')).toBe('STIN3')
    expect(pairOf('CH3')).toBeUndefined()
  })
})
