// Opening the 8ch send windows with their knob row on the multifunction knobs.

import { useStore } from '../../store'
import { startWindowStrips, windowStrips } from './windowStrips'

/** Column of the pressed knob: the OVERVIEW column, or without `col` the selected channel's in its group of eight. */
function startColumn(col?: number): number {
  startWindowStrips(col === undefined ? 'sel' : 'bank')
  const { selected } = useStore.getState().surface
  return col ?? windowStrips().findIndex((ids) => ids.includes(selected))
}

/** Open the window for a destination with the LEVEL row on the multifunction knobs (RM p38 screenshot). */
export function openSendWindow(dest: number, col?: number): void {
  const st = useStore.getState()
  const at = startColumn(col)
  st.openPopup({ kind: 'SEND', dest })
  st.editSurface((s) => {
    s.overviewFocus = 'snd:level'
    s.focusKnob = `level@${at}`
  })
}

/** TO STEREO/MONO 8ch with the PAN row assigned (RM p34 screenshot). */
export function openToStereoWindow(col?: number): void {
  const st = useStore.getState()
  const at = startColumn(col)
  st.openPopup({ kind: 'TO_STEREO', tab: '8ch' })
  st.editSurface((s) => {
    s.overviewFocus = 'ts:pan'
    s.focusKnob = `pan@${at}`
  })
}
