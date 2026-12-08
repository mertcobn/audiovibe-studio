// Opening the SURROUND PAN window for a channel (RM p45-46).

import { useStore } from '../store'

export const openSurroundPan = (id: string, tab: 'ch1' | 'ch48' | 'ch72' = 'ch1') =>
  useStore.getState().editSurface((s) => {
    s.selected = id
    s.popup = { kind: 'SURROUND_PAN', tab, clip: null }
  })
