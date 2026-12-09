// The eight channels of the 8ch GAIN/PATCH and INPUT DELAY windows: the group of eight that holds
// the selected input channel, highlighted in blue (RM p32, p40-41 "the currently-selected input
// channel is indicated in blue"); the Centralogic bank keys then switch the group (RM p41 NOTE).
// Whichever of the two changed last decides.

export interface EightMemory {
  bank: string | null
  sel: string | null
  use: 'sel' | 'bank'
}

export const newEightMemory = (): EightMemory => ({ bank: null, sel: null, use: 'sel' })

/**
 * @param inputs every input channel id, in order
 * @param bankKey identity of the Centralogic bank now
 * @param bankInputs the bank's eight channels when they are all inputs, else []
 */
export function eightChannels(m: EightMemory, inputs: string[], selected: string, bankKey: string, bankInputs: string[]): string[] {
  if (m.bank !== null && m.bank !== bankKey) m.use = 'bank'
  m.bank = bankKey
  if (m.sel !== selected) {
    m.use = 'sel'
    m.sel = selected
  }
  const i = inputs.indexOf(selected)
  if ((m.use === 'bank' || i < 0) && bankInputs.length) return bankInputs
  const start = Math.floor(Math.max(0, i) / 8) * 8
  return inputs.slice(start, start + 8)
}
