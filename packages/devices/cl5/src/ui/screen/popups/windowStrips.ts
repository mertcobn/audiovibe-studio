// The eight strips of the MIX SEND / MATRIX SEND and TO STEREO/MONO 8ch windows. Opened from
// OVERVIEW they show its bank (RM p34, p38); opened from SELECTED CHANNEL VIEW the group of eight that
// holds the selected channel, as the other 8ch windows (eightGroup.ts). While the window is open the
// bank keys and [SEL] switch the group; whichever changed last decides. A strip is a mono channel or
// both sides of a stereo channel.

import { stripChannels } from '../../../model/banks'
import { isInput, MATRIX_IDS, MIX_IDS, MONO_BUS_ID, MONO_INPUT_IDS, ST_IN_COUNT, STEREO_IDS } from '../../../model/ids'
import { centralogicStrips } from '../../../model/surface'
import { useStore } from '../../store'

const INPUT_STRIPS = [...MONO_INPUT_IDS.map((id) => [id]), ...Array.from({ length: ST_IN_COUNT }, (_, i) => [`STIN${i + 1}L`, `STIN${i + 1}R`])]
const OUTPUT_STRIPS = [...[...MIX_IDS, ...MATRIX_IDS].map((id) => [id]), STEREO_IDS, [MONO_BUS_ID]]

const memory: { use: 'sel' | 'bank'; bank: string; sel: string } = { use: 'bank', bank: '', sel: '' }
const now = () => {
  const { centralogic, selected } = useStore.getState().surface
  return { bank: JSON.stringify(centralogic.overviewBank), sel: selected }
}

/** A window opens: it starts on the OVERVIEW bank or on the selected channel's group. */
export function startWindowStrips(use: 'sel' | 'bank'): void {
  Object.assign(memory, now(), { use })
}

export function windowStrips(): string[][] {
  const { bank, sel } = now()
  if (memory.bank !== bank) memory.use = 'bank'
  else if (memory.sel !== sel) memory.use = 'sel'
  Object.assign(memory, { bank, sel })
  const strips = centralogicStrips(useStore.getState().surface.centralogic.overviewBank).map(stripChannels)
  if (memory.use === 'bank' || strips.some((ids) => ids.includes(sel))) return strips
  const all = isInput(sel) ? INPUT_STRIPS : OUTPUT_STRIPS
  const start = Math.floor(all.findIndex((ids) => ids.includes(sel)) / 8) * 8
  return all.slice(start, start + 8)
}
