// Opening windows from the OVERVIEW screen with their knob row on the multifunction knobs.

import { useStore } from '../../store'

/** Open the window for a destination with the LEVEL row on the multifunction knobs (RM p38 screenshot). */
export function openSendWindow(dest: number, col: number): void {
  const st = useStore.getState()
  st.openPopup({ kind: 'SEND', dest })
  st.editSurface((s) => {
    s.overviewFocus = 'snd:level'
    s.focusKnob = `level@${col}`
  })
}


/** TO STEREO/MONO 8ch with the PAN row assigned (RM p34 screenshot). */
export function openToStereoWindow(col: number): void {
  const st = useStore.getState()
  st.openPopup({ kind: 'TO_STEREO', tab: '8ch' })
  st.editSurface((s) => {
    s.overviewFocus = 'ts:pan'
    s.focusKnob = `pan@${col}`
  })
}
