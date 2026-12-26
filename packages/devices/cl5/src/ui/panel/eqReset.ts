// The channels of the SELECTED CHANNEL knobs, and EQ [Q]+[GAIN] pressed together.

import { stereoPartner } from '../../model/ids'
import { useStore } from '../store'

/** Channels edited by the SELECTED CHANNEL knobs: both sides of a stereo channel are linked (RM p6). */
export function selectedIds(selected: string): string[] {
  const partner = stereoPartner(selected)
  return partner ? [selected, partner] : [selected]
}

/** EQ [Q] and [GAIN] of a band pressed together: the band's gain goes back to 0 dB (OM p12). */
export function resetEqGain(band: number): void {
  const st = useStore.getState()
  if (st.surface.userKeys.alt) return // the EQ knobs do not work in Alternate mode (RM p198 NOTE)
  st.editChannels(selectedIds(st.surface.selected), (ch) => void (ch.eq.bands[band].gain = 0))
}
