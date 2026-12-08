// Channels shown by the TO STEREO/MONO window tabs (RM p34-35). Each entry is one strip:
// a mono channel, or both sides of an ST IN pair.

import { stripChannels } from '../../../model/banks'
import { INPUT_IDS, isInput, MIX_IDS, MONO_INPUT_IDS, ST_IN_COUNT } from '../../../model/ids'
import { centralogicStrips, type Popup } from '../../../model/surface'
import { useStore } from '../../store'

type Tab = Extract<Popup, { kind: 'TO_STEREO' }>['tab']

/** 8ch: the OVERVIEW bank when it shows input channels, otherwise the block of eight around the selected input. */
export function toStereo8(): string[][] {
  const { surface } = useStore.getState()
  const strips = centralogicStrips(surface.centralogic.overviewBank).map(stripChannels)
  if (strips.every((ids) => ids.length && isInput(ids[0]))) return strips
  const i = Math.max(0, INPUT_IDS.indexOf(surface.selected))
  const start = Math.floor(i / 8) * 8
  return INPUT_IDS.slice(start, start + 8).map((id) => [id])
}

/** Grid tabs: CH 1-48; CH 49-72 plus the eight ST IN pairs; OUTPUT: MIX 1-24 (TODO(verify) OUTPUT tab contents). */
export function toStereoGrid(tab: Tab): string[][] {
  if (tab === '1-48') return MONO_INPUT_IDS.slice(0, 48).map((id) => [id])
  if (tab === '49-72')
    return [...MONO_INPUT_IDS.slice(48).map((id) => [id]), ...Array.from({ length: ST_IN_COUNT }, (_, i) => [`STIN${i + 1}L`, `STIN${i + 1}R`])]
  if (tab === 'output') return MIX_IDS.map((id) => [id])
  return toStereo8()
}
