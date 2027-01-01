// The Dante network the console sees (model/danteSetup.ts onlineDevices) as a store, so the screens
// that show VIRTUAL devices and the DEVICE LIST redraw when a Rio comes or goes.

import { create } from 'zustand'
import { mountOnline, onlineDevices, setOnlineDevices, setPeerConsole, type OnlineDevice } from '../model/danteSetup'
import { REBOOT_MS } from '../model/danteAudio'
import { portKey } from '../model/sourceBasis'
import { useStore } from './store'

export const useNetwork = create<{ online: OnlineDevice[]; hpfHz: Record<string, number>; rebooting: boolean }>(() => ({ online: onlineDevices(), hpfHz: {}, rebooting: false }))

let rebootTimer: ReturnType<typeof setTimeout> | undefined

/** APPLY on DANTE SETUP restarts the network module: no Dante audio for about 30 seconds (danteAudio.ts). */
export function rebootNetwork(): void {
  clearTimeout(rebootTimer)
  useNetwork.setState({ rebooting: true })
  rebootTimer = setTimeout(endReboot, REBOOT_MS)
}

/** The module is up (also: another console is loaded, whose module runs). */
export function endReboot(): void {
  clearTimeout(rebootTimer)
  if (useNetwork.getState().rebooting) useNetwork.setState({ rebooting: false })
}

/** The HPF cutoffs set on Rio `unit`'s own panel, in Hz (index 0 = input 1): the Rio's setting, not the console's (no scene holds it). */
export function setHpfHz(unit: number, hz: number[]): void {
  const cur = useNetwork.getState().hpfHz
  const next = Object.fromEntries(hz.map((f, i) => [portKey(unit, i + 1), f]))
  if (Object.entries(next).some(([p, f]) => cur[p] !== f)) useNetwork.setState({ hpfHz: { ...cur, ...next } })
}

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
