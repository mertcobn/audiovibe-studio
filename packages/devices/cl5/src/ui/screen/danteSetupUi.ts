// Opening the DANTE SETUP window (SETUP screen and I/O DEVICE screen, RM p226).

import { useStore } from '../store'

export function openDanteSetup(): void {
  useStore.getState().openPopup({ kind: 'DANTE_SETUP', tab: 'SETUP', pending: null, confirm: false, select: null, haSelect: null })
}
