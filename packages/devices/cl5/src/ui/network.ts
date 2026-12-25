// The Dante network the console sees (model/danteSetup.ts onlineDevices) as a store, so the screens
// that show VIRTUAL devices and the DEVICE LIST redraw when a Rio comes or goes.

import { create } from 'zustand'
import { mountOnline, onlineDevices, setOnlineDevices, setPeerConsole, type OnlineDevice } from '../model/danteSetup'
import { useStore } from './store'

export const useNetwork = create<{ online: OnlineDevice[] }>(() => ({ online: onlineDevices() }))

/** Mount the online devices that are not mounted yet (an edit of the console, like DEVICE MOUNT). */
export function mountNetwork(): void {
  const st = useStore.getState()
  const probe = structuredClone({ d: st.console.dante, s: st.console.system.danteSetup })
  if (!mountOnline(probe.d, probe.s)) return
  st.editConsole((c) => void mountOnline(c.dante, c.system.danteSetup))
}

let told = '1:Rio3224-D'

/** The Rios on stage changed (audiovibe studio): UNIT ID and model of each switched-on one. */
export function setNetwork(list: { id: number; model: string }[]): void {
  // the order too: of two with one UNIT ID the first is the one that works
  const key = list.map((d) => `${d.id}:${d.model}`).join()
  if (key === told) return
  told = key
  setOnlineDevices(list)
  useNetwork.setState({ online: onlineDevices() })
  mountNetwork()
}

const identifySubs = new Set<(unit: number) => void>()

/** The LEDs of the Rio with this UNIT ID blink (a held button on the I/O page, RM p156). */
export function identifyUnit(unit: number): void {
  identifySubs.forEach((cb) => cb(unit))
}
export function onIdentify(cb: (unit: number) => void): () => void {
  identifySubs.add(cb)
  return () => void identifySubs.delete(cb)
}

/** The project's other CL5 joined the network with this CONSOLE ID, changed it, or left (null). */
export function setPeer(consoleId: number | null): void {
  const before = onlineDevices().at(-1)?.id
  setPeerConsole(consoleId)
  if (onlineDevices().at(-1)?.id !== before) useNetwork.setState({ online: onlineDevices() })
}
