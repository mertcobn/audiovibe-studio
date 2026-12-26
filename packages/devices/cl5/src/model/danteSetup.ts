// DANTE SETUP window (RM p226-234): CONSOLE ID, SECONDARY PORT, BIT, LATENCY, DANTE PATCH BY,
// PREFERRED MASTER; DEVICE MOUNT (24 I/O devices) and REMOTE HA ASSIGN (8 HA devices).
// The Dante network holds the stage Rios: on its own the CL5 sees one Rio3224-D (Y001); in audiovibe
// studio every switched-on Rio of the project (setOnlineDevices). Online devices are mounted when they
// appear; every other mounted device is VIRTUAL and sends no audio.

import { createHeadAmps } from './headamp'
import { isFactoryHa, LINE_CHECK_DEVICE, lineCheckHa, startupMode } from './lineCheck'
import { consoleDeviceId, unitLabel, type DanteState, type IoDevice } from './dante'

export { consoleDeviceId, deviceNumber, unitLabel } from './dante'

export type ConsoleId = 'OFF' | 1 | 2 | 3 | 4
export const LATENCIES = [0.25, 0.5, 1.0, 2.0, 5.0] // RM p227 7
export const MOUNT_SLOTS = 24 // RM p231
export const REMOTE_HA_SLOTS = 8 // RM p234

export interface DanteSetupState {
  consoleId: ConsoleId
  secondary: 'DAISY CHAIN' | 'REDUNDANT'
  bit: 24 | 32
  latency: number
  patchBy: 'THIS CONSOLE' | 'DANTE CONTROLLER'
  preferredMaster: boolean
  /** REMOTE HA ASSIGN #1-#8: the mounted device (by ID) and WITH RECALL. */
  remoteHa: ({ device: number; withRecall: boolean } | null)[]
}

/**
 * Factory: as on the RM p226 screenshot (#1, DAISY CHAIN, 24 bit, 1.0 ms, THIS CONSOLE);
 * PREFERRED MASTER on since V2.03 (RM p227 NOTE); the Rio on REMOTE HA #1 WITH RECALL
 * (RM p234 screenshot). TODO(verify)
 */
export function createDanteSetup(): DanteSetupState {
  return {
    consoleId: 1,
    secondary: 'DAISY CHAIN',
    bit: 24,
    latency: 1.0,
    patchBy: 'THIS CONSOLE',
    preferredMaster: true,
    remoteHa: [{ device: 1, withRecall: true }, ...Array(REMOTE_HA_SLOTS - 1).fill(null)],
  }
}

/** With CONSOLE ID OFF the DANTE PATCH BY field is fixed to DANTE CONTROLLER (RM p228 NOTE). */
export function effectivePatchBy(s: DanteSetupState): DanteSetupState['patchBy'] {
  return s.consoleId === 'OFF' ? 'DANTE CONTROLLER' : s.patchBy
}

/** Dante patching can be edited only with DANTE PATCH BY = THIS CONSOLE (RM p227 8 and NOTE). */
export function dantePatchEditable(s: DanteSetupState): boolean {
  return effectivePatchBy(s) === 'THIS CONSOLE'
}

/** Did the Dante input or output patch change? */
export function dantePatchChanged(a: DanteState, b: DanteState): boolean {
  const differ = (x: unknown, y: unknown) => x !== y && JSON.stringify(x) !== JSON.stringify(y)
  // a newly mounted device brings an empty output patch: that is not a patch change
  return differ(a.inputPatch, b.inputPatch) || Object.keys(b.outputPatch).some((k) => a.outputPatch[+k] !== undefined && differ(a.outputPatch[+k], b.outputPatch[+k]))
}

/** I/O device types of the SUPPORTED DEVICE list (RM p232 screenshot). TODO(verify) the full list and the CL/QL counts */
export type DeviceKind = 'console' | 'rio' | 'amp' | 'wireless' | 'other'
export const SUPPORTED_DEVICES: { model: string; inputs: number; outputs: number; ha: boolean; kind?: DeviceKind }[] = [
  { model: 'CL1', inputs: 64, outputs: 64, ha: false, kind: 'console' },
  { model: 'CL3', inputs: 64, outputs: 64, ha: false, kind: 'console' },
  { model: 'CL5', inputs: 64, outputs: 64, ha: false, kind: 'console' },
  { model: 'QL1', inputs: 64, outputs: 64, ha: false, kind: 'console' },
  { model: 'QL5', inputs: 64, outputs: 64, ha: false, kind: 'console' },
  { model: 'Ri8-D', inputs: 8, outputs: 0, ha: true },
  { model: 'Rio1608-D', inputs: 16, outputs: 8, ha: true },
  { model: 'Rio3224-D', inputs: 32, outputs: 24, ha: true }, // [32IN/24OUT] on the RM p232 screenshot
  // The later generations: same channel counts (Rio3224-D2 OM p.9, Rio3224-D3 RM p.9). TODO(verify) their names in the list
  { model: 'Rio3224-D2', inputs: 32, outputs: 24, ha: true },
  { model: 'Rio3224-D3', inputs: 32, outputs: 24, ha: true },
  { model: 'RMio64-D', inputs: 64, outputs: 64, ha: false },
  { model: 'Ro8-D', inputs: 0, outputs: 8, ha: false },
  { model: 'ULXD4D', inputs: 2, outputs: 0, ha: false, kind: 'wireless' },
  { model: 'ULXD4Q', inputs: 4, outputs: 0, ha: false, kind: 'wireless' },
  // amplifiers on the RM p159 screenshot (AMP page). TODO(verify) their channel counts
  { model: 'XMV4140-D', inputs: 0, outputs: 4, ha: false, kind: 'amp' },
  { model: 'XMV4280-D', inputs: 0, outputs: 4, ha: false, kind: 'amp' },
  { model: 'XMV8140-D', inputs: 0, outputs: 8, ha: false, kind: 'amp' },
  { model: 'XMV8280-D', inputs: 0, outputs: 8, ha: false, kind: 'amp' },
]

/** I/O DEVICE page of a model: Rio (head amps), AMP or WIRELESS (RM p156-160). */
export function deviceKind(model: string): DeviceKind {
  const t = SUPPORTED_DEVICES.find((x) => x.model === model)
  return t?.kind ?? (t?.ha ? 'rio' : 'other')
}

export interface OnlineDevice {
  /** UNIT ID. */
  id: number
  model: string
  /** Dante device label (DEVICE LIST, RM p232). */
  label: string
  inputs: number
  outputs: number
}

/** Dante device label: "Y001-Yamaha-Rio3224-D-0606f0" (RM p232 screenshot); the end is the unit's MAC, made up here. */
export function onlineLabel(id: number, model: string): string {
  const sum = (m: string) => [...m].reduce((a, ch) => a + ch.charCodeAt(0), 0)
  const mac = (0x0606f0 + (id - 1) * 0x1011 + sum(model) - sum('Rio3224-D')) & 0xffffff
  return `${unitLabel(id)}-Yamaha-${model}-${mac.toString(16).padStart(6, '0')}`
}

/** An online device of a supported model. */
export function onlineDevice(id: number, model: string): OnlineDevice {
  const t = SUPPORTED_DEVICES.find((x) => x.model === model)
  return { id, model, label: onlineLabel(id, model), inputs: t?.inputs ?? 0, outputs: t?.outputs ?? 0 }
}

let online: OnlineDevice[] = [onlineDevice(1, 'Rio3224-D')]

/** The project's other CL5 on the network (audiovibe studio), or null. */
let peer: OnlineDevice | null = null

export type Clash = 'CONFLICT' | 'DUPLICATE'
/** UNIT IDs more than one device on the network has. */
let clashes = new Map<number, Clash>()

/** Devices on the Dante network now (DEVICE LIST, RM p232), by UNIT ID; another CL console last. */
export function onlineDevices(): OnlineDevice[] {
  return peer ? [...online, peer] : online
}

/** The I/O devices among them (the project's Rios). */
export function onlineIo(): OnlineDevice[] {
  return online
}

/** The other CL5 joined with this CONSOLE ID, or left (null). It is not mounted by itself: the user does it in DEVICE MOUNT. */
export function setPeerConsole(consoleId: number | null): void {
  peer = consoleId === null ? null : onlineDevice(consoleDeviceId(consoleId), 'CL5')
}

/** Devices sharing one UNIT ID (RM p154): different models CONFLICT, the same model DUPLICATE. */
export function clashOf(id: number): Clash | null {
  return clashes.get(id) ?? null
}

/**
 * The network changed (audiovibe studio: the project's switched-on Rios). Mount them with mountOnline.
 * Of several devices with one UNIT ID only the first works; the ID is marked (clashOf).
 */
export function setOnlineDevices(list: { id: number; model: string }[]): void {
  clashes = new Map()
  const first = new Map<number, string>()
  for (const d of list) {
    const model = first.get(d.id)
    if (model === undefined) first.set(d.id, d.model)
    else if (model !== d.model) clashes.set(d.id, 'CONFLICT')
    else if (!clashes.has(d.id)) clashes.set(d.id, 'DUPLICATE')
  }
  online = [...first].sort(([a], [b]) => a - b).map(([id, model]) => onlineDevice(id, model))
}

/**
 * Mount every online device that is not mounted yet, as the user would in DEVICE MOUNT (RM p231), and
 * put the ones with head amps on a free REMOTE HA ASSIGN slot (RM p234) so the console controls them.
 * A mounted device under the same UNIT ID that is not on the network (the factory Rio3224-D when the
 * stage has a D2) takes the online model in its slot and keeps its patch and head amps. Returns true
 * when anything changed.
 */
export function mountOnline(d: DanteState, s: DanteSetupState, list: OnlineDevice[] = online): boolean {
  let changed = false
  for (const o of list) {
    if (d.devices.some((x) => x.id === o.id && x.model === o.model)) continue
    const stale = d.devices.find((x) => x.id === o.id && !list.some((y) => y.id === x.id && y.model === x.model))
    let slot = stale ? slotOf(d, stale) : -1
    if (slot < 0) for (let k = 0; k < MOUNT_SLOTS && slot < 0; k++) if (!deviceAt(d, k)) slot = k
    if (slot < 0) continue
    if (stale) {
      const keepHa = d.ha[o.id]
      const keepOut = d.outputPatch[o.id]
      mountDevice(d, slot, { id: o.id, model: o.model, inputs: o.inputs, outputs: o.outputs })
      if (keepHa?.length === o.inputs) d.ha[o.id] = keepHa
      if (keepOut?.length === o.outputs) d.outputPatch[o.id] = keepOut
    } else mountDevice(d, slot, { id: o.id, model: o.model, inputs: o.inputs, outputs: o.outputs })
    changed = true
  }
  // A joining Rio (head amps untouched) starts at the line check gains; Y001 has them from startup (lineCheck.ts).
  // Not with the user's own sounds (plain start): the panel gives those their own gains.
  for (const o of startupMode() === 'lineCheck' ? list : []) {
    const ha = d.ha[o.id]
    if (o.id === LINE_CHECK_DEVICE || !ha?.length || !isFactoryHa(ha)) continue
    lineCheckHa(ha)
    changed = true
  }
  for (const dev of haCandidates(d)) {
    if (!list.some((o) => o.id === dev.id && o.model === dev.model) || s.remoteHa.some((r) => r?.device === dev.id)) continue
    const free = s.remoteHa.findIndex((r) => r === null)
    if (free < 0) break
    s.remoteHa[free] = { device: dev.id, withRecall: true }
    changed = true
  }
  return changed
}

/** Mount slot of a device: its own, or its place in the list for older saves. */
export function slotOf(d: DanteState, dev: IoDevice): number {
  return dev.slot ?? d.devices.indexOf(dev)
}

export function deviceAt(d: DanteState, slot: number): IoDevice | undefined {
  return d.devices.find((x) => slotOf(d, x) === slot)
}

/** VIRTUAL: not found on the network, or CONSOLE ID OFF (RM p228 NOTE, p154). */
export function isVirtual(s: DanteSetupState, dev: IoDevice): boolean {
  if (s.consoleId === 'OFF') return true
  return !onlineDevices().some((o) => o.id === dev.id && o.model === dev.model)
}

/** First UNIT ID not used by a mounted device. */
export function freeUnitId(d: DanteState): number {
  let id = 1
  while (d.devices.some((x) => x.id === id)) id++
  return id
}

/**
 * Mount (or unmount with null) the device of a slot. Head amps and output patch are created for a
 * new device. A UNIT ID used by another model is refused: the site keys the output patch and head
 * amps by UNIT ID. TODO(verify): the console mounts it and shows DUPLICATE (RM p154)
 */
export function mountDevice(d: DanteState, slot: number, dev: Omit<IoDevice, 'slot'> | null): boolean {
  if (dev && d.devices.some((x) => x.id === dev.id && x.model !== dev.model && slotOf(d, x) !== slot)) return false
  const old = deviceAt(d, slot)
  if (old) d.devices.splice(d.devices.indexOf(old), 1)
  if (!dev) return true
  // one device per ID and model: a device mounted elsewhere moves here
  const dup = d.devices.find((x) => x.id === dev.id && x.model === dev.model)
  if (dup) d.devices.splice(d.devices.indexOf(dup), 1)
  d.devices.push({ ...dev, slot })
  const hasHa = SUPPORTED_DEVICES.find((t) => t.model === dev.model)?.ha ?? false
  // a rack of another size with the same ID: the inputs both have keep their settings
  if (hasHa) {
    const ha = d.ha[dev.id] ?? []
    if (ha.length !== dev.inputs) d.ha[dev.id] = createHeadAmps(dev.inputs).map((h, i) => ha[i] ?? h)
  } else delete d.ha[dev.id]
  if (!d.outputPatch[dev.id] || old?.id === dev.id) d.outputPatch[dev.id] = d.outputPatch[dev.id]?.length === dev.outputs ? d.outputPatch[dev.id] : Array(dev.outputs).fill(null)
  return true
}

/** HA devices that can go on REMOTE HA ASSIGN: the mounted devices with head amps (RM p234). */
export function haCandidates(d: DanteState): IoDevice[] {
  return d.devices.filter((x) => SUPPORTED_DEVICES.find((t) => t.model === x.model)?.ha)
}
