import { describe, expect, it } from 'vitest'
import { eightChannels, newEightMemory } from './eightGroup'

const inputs = Array.from({ length: 24 }, (_, i) => `CH${i + 1}`)
const bank2 = inputs.slice(8, 16)

describe('8ch window channels (RM p40-41)', () => {
  it('shows the selected channel group, not the Centralogic bank', () => {
    const m = newEightMemory()
    expect(eightChannels(m, inputs, 'CH1', 'b2', bank2)).toEqual(inputs.slice(0, 8))
  })
  it('a bank key switches the group; a new SEL brings the selected group back', () => {
    const m = newEightMemory()
    eightChannels(m, inputs, 'CH1', 'b2', bank2)
    expect(eightChannels(m, inputs, 'CH1', 'b3', inputs.slice(16, 24))).toEqual(inputs.slice(16, 24))
    expect(eightChannels(m, inputs, 'CH10', 'b3', inputs.slice(16, 24))).toEqual(bank2)
  })
  it('an output selected: the bank', () => {
    expect(eightChannels(newEightMemory(), inputs, 'MIX1', 'b2', bank2)).toEqual(bank2)
  })
})
