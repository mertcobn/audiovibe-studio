// The Dante network the console sees (model/danteSetup.ts onlineDevices) as a store, so the screens
// that show VIRTUAL devices and the DEVICE LIST redraw when a Rio comes or goes.

import { create } from 'zustand'
import { mountOnline, onlineDevices, setOnlineDevices, type OnlineDevice } from '../model/danteSetup'
import { useStore } from './store'

export const useNetwork = create<{ online: OnlineDevice[] }>(() => ({ online: onlineDevices() }))

/** Mount the online devices that are not mounted yet (an edit of the console, like DEVICE MOUNT). */
export function mountNetwork(): void {
  const st = useStore.getState()
  const probe = structuredClone({ d: st.console.dante, s: st.console.system.danteSetup })
  if (!mountOnline(probe.d, probe.s)) return
  st.editConsole((c) => void mountOnline(c.dante, c.system.danteSetup))
}

/** The Rios on stage changed (audiovibe studio): UNIT ID and model of each switched-on one. */
export function setNetwork(list: { id: number; model: string }[]): void {
  const key = (l: { id: number; model: string }[]) => l.map((d) => `${d.id}:${d.model}`).sort().join()
  if (key(list) === key(onlineDevices())) return
  setOnlineDevices(list)
  useNetwork.setState({ online: onlineDevices() })
  mountNetwork()
}
