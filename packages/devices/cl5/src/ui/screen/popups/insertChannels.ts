// Channels and actions for the INSERT/DIRECT OUT window (RM p21-25).

import { stripChannels } from '../../../model/banks'
import { hasInsert } from '../../../model/insert'
import { INPUT_IDS, isInput, MATRIX_IDS, MIX_IDS, MONO_INPUT_IDS } from '../../../model/ids'
import { centralogicStrips } from '../../../model/surface'
import { useStore } from '../../store'

/** Channels that have inserts, in console order (PORT SELECT −/+ steps through them). */
export const INSERT_CHANNELS = [...MONO_INPUT_IDS, ...MIX_IDS, ...MATRIX_IDS, 'STL', 'STR', 'MONO']

/** 1ch: the selected channel, or CH1 when it has no insert (ST IN). */
export function insert1(): string {
  const { selected } = useStore.getState().surface
  return hasInsert(selected) ? selected : 'CH1'
}

/** 8ch: the OVERVIEW bank ('' for strips without an insert), or the block of eight around the selected input. */
export function insert8(): string[] {
  const { surface } = useStore.getState()
  const strips = centralogicStrips(surface.centralogic.overviewBank).map((t) => stripChannels(t)[0] ?? '')
  if (strips.some((id) => id && hasInsert(id))) return strips.map((id) => (id && hasInsert(id) ? id : ''))
  const i = Math.max(0, INPUT_IDS.indexOf(surface.selected))
  const start = Math.floor(Math.min(i, MONO_INPUT_IDS.length - 1) / 8) * 8
  return MONO_INPUT_IDS.slice(start, start + 8)
}

export function openInsertWindow(tab: '1ch' | 'ins8' | 'do8'): void {
  useStore.getState().openPopup({ kind: 'INSERT_DO', tab })
}

/** Direct out exists on mono input channels only (RM p24). */
export function hasDirectOut(id: string): boolean {
  return isInput(id) && MONO_INPUT_IDS.includes(id)
}
