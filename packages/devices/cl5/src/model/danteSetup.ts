// DANTE SETUP window (RM p226-234): CONSOLE ID, SECONDARY PORT, BIT, LATENCY, DANTE PATCH BY,
// PREFERRED MASTER; DEVICE MOUNT (24 I/O devices) and REMOTE HA ASSIGN (8 HA devices).
// The site's Dante network holds one device, the stage Rio3224-D (Y001): it is online, every other
// mounted device is VIRTUAL and sends no audio.

import { createHeadAmps } from './headamp'
import type { DanteState, IoDevice } from './dante'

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
  { model: 'CL1', inputs: 64, outputs: 64, ha: false },
  { model: 'CL3', inputs: 64, outputs: 64, ha: false },
  { model: 'CL5', inputs: 64, outputs: 64, ha: false },
  { model: 'QL1', inputs: 64, outputs: 64, ha: false },
  { model: 'QL5', inputs: 64, outputs: 64, ha: false },
  { model: 'Ri8-D', inputs: 8, outputs: 0, ha: true },
  { model: 'Rio1608-D', inputs: 16, outputs: 8, ha: true },
  { model: 'Rio3224-D', inputs: 32, outputs: 24, ha: true }, // [32IN/24OUT] on the RM p232 screenshot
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

/** Devices on the site's Dante network (DEVICE LIST, RM p232). */
export const ONLINE_DEVICES = [{ id: 1, model: 'Rio3224-D', label: 'Y001-Yamaha-Rio3224-D-0606f0', inputs: 32, outputs: 24 }]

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
  return !ONLINE_DEVICES.some((o) => o.id === dev.id && o.model === dev.model)
}

/** Device label "Y001" style: UNIT ID in hexadecimal (RM p233 NOTE). */
export function unitLabel(id: number): string {
  return `Y${id.toString(16).toUpperCase().padStart(3, '0')}`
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
  if (hasHa && !d.ha[dev.id]) d.ha[dev.id] = createHeadAmps(dev.inputs)
  if (!d.outputPatch[dev.id] || old?.id === dev.id) d.outputPatch[dev.id] = d.outputPatch[dev.id]?.length === dev.outputs ? d.outputPatch[dev.id] : Array(dev.outputs).fill(null)
  return true
}

/** HA devices that can go on REMOTE HA ASSIGN: the mounted devices with head amps (RM p234). */
export function haCandidates(d: DanteState): IoDevice[] {
  return d.devices.filter((x) => SUPPORTED_DEVICES.find((t) => t.model === x.model)?.ha)
}
