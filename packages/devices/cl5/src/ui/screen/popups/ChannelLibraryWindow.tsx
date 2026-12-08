// INPUT / OUTPUT CHANNEL LIBRARY, opened from the LIBRARY tab of SELECTED CHANNEL VIEW
// (RM p48, p57; OM p23-26). Store and recall work on the selected channel (both sides of a pair).

import { chLib, recallChannel, snapshotChannel } from '../../../model/library'
import { useStore } from '../../store'
import { LibraryWindow } from './LibraryWindow'
import { displayId, withPartner } from './procChannels'

export function ChannelLibraryWindow() {
  const p = useStore((s) => s.surface.popup)
  const selected = useStore((s) => s.surface.selected)
  if (p?.kind !== 'CH_LIBRARY') return null
  const id = displayId(selected)
  return (
    <LibraryWindow
      kind={chLib(id)}
      ui={p.lib}
      id={id}
      targets={withPartner(id)}
      single
      snapshot={() => snapshotChannel(useStore.getState().console, id)}
      recall={(e) => useStore.getState().editConsole((x) => withPartner(id).forEach((t) => recallChannel(x, t, e)))}
      onClose={() => useStore.getState().closePopup()}
    />
  )
}
