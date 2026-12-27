// Opening windows from the OVERVIEW screen with their knob row on the multifunction knobs.

import { stripChannels } from '../../../model/banks'
import { centralogicStrips } from '../../../model/surface'
import { useStore } from '../../store'

/** Open the window for a destination with the LEVEL row on the multifunction knobs (RM p38 screenshot); no `col`: no knob touched. */
export function openSendWindow(dest: number, col?: number): void {
  const st = useStore.getState()
  st.openPopup({ kind: 'SEND', dest })
  st.editSurface((s) => {
    s.overviewFocus = 'snd:level'
    s.focusKnob = col === undefined ? null : `level@${col}`
  })
}


/** TO STEREO/MONO 8ch with the PAN row assigned (RM p34 screenshot). */
export function openToStereoWindow(col?: number): void {
  const st = useStore.getState()
  st.openPopup({ kind: 'TO_STEREO', tab: '8ch' })
  st.editSurface((s) => {
    s.overviewFocus = 'ts:pan'
    s.focusKnob = col === undefined ? null : `pan@${col}`
  })
}

/** Centralogic column of a channel, undefined when its strip is not in the OVERVIEW bank. */
export function columnOf(id: string): number | undefined {
  const col = centralogicStrips(useStore.getState().surface.centralogic.overviewBank).findIndex((t) => stripChannels(t).includes(id))
  return col < 0 ? undefined : col
}
