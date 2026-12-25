// Dante audio network patching (RM p17, p154-156).
// The console receives 64 Dante channels chosen from the I/O devices (DANTE INPUT PATCH),
// and each I/O device patches the console's 64 Dante outputs to its own output jacks (OUTPUT PATCH).

import { DANTE_CHANNELS } from './patch'
import { createHeadAmps, type HeadAmp } from './headamp'

export interface IoDevice {
  /** Dante device ID shown in the I/O device list (RM p154). */
  id: number
  model: string
  inputs: number
  outputs: number
  /** DEVICE MOUNT slot #1-#24 (0-based; RM p231). */
  slot?: number
  /** Device label (DVS / MANUAL / DEVICE LIST, RM p233). */
  label?: string
}

/** Rio3224-D: 32 inputs, 16 analog outputs + 8 AES/EBU outputs (plan §3.4). TODO(verify) output naming. */
export const RIO3224_D = { model: 'Rio3224-D', inputs: 32, outputs: 24 }

export interface DanteSource {
  device: number
  ch: number
}

export interface DanteState {
  devices: IoDevice[]
  /** DANTE 1-64 console inputs: which device channel each one receives, or null. */
  inputPatch: (DanteSource | null)[]
  /** Per device: output jack n ← console Dante output channel (1-64), or null. */
  outputPatch: Record<number, (number | null)[]>
  /** Per device: head amp of each input (RM p156, I/O DEVICE Rio page). */
  ha: Record<number, HeadAmp[]>
}

/**
 * Factory state: one Rio3224-D (ID 1) with its 32 inputs on DANTE 1-32 (RM p28 screenshot
 * shows DANTE1 = Y001-001). TODO(verify): Rio output patch at Initial Data; left empty here
 * so the user patches the outputs (plan §3.3).
 */
export function createFactoryDante(): DanteState {
  const rio: IoDevice = { id: 1, ...RIO3224_D, slot: 0 }
  return {
    devices: [rio],
    inputPatch: Array.from({ length: DANTE_CHANNELS }, (_, i) => (i < rio.inputs ? { device: rio.id, ch: i + 1 } : null)),
    outputPatch: { [rio.id]: Array(rio.outputs).fill(null) },
    ha: { [rio.id]: createHeadAmps(rio.inputs) },
  }
}

/** A CL console on the network has its CONSOLE ID, not a UNIT ID: device ids above every UNIT ID (0-FFF) and DVS slot. */
const CONSOLE_DEVICE = 0x2000
export const consoleDeviceId = (consoleId: number): number => CONSOLE_DEVICE + consoleId

/** The number of a device as the screens show it: its UNIT ID, or a console's CONSOLE ID. */
export const deviceNumber = (id: number): number => (id > CONSOLE_DEVICE ? id - CONSOLE_DEVICE : id)

/** Device label: "Y001", the UNIT ID in hexadecimal (RM p233 NOTE); a CL console is "CL#X" (RM p155 NOTE). */
export function unitLabel(id: number): string {
  return id > CONSOLE_DEVICE ? `CL#${deviceNumber(id)}` : `Y${id.toString(16).toUpperCase().padStart(3, '0')}`
}

/**
 * Upper row of a Dante port button: device ID (hexadecimal) and channel number (decimal) (RM p155),
 * e.g. "Y001-001". TODO(verify): the "Y" prefix and zero padding are copied from the RM p28 screenshot.
 */
export function danteSourceLabel(src: DanteSource | null): string {
  if (!src) return '----'
  return `${unitLabel(src.device)}-${String(src.ch).padStart(3, '0')}`
}

/** DANTE INPUT PATCH port select: pressing the patched source again clears it. */
export function pressDanteInput(d: DanteState, danteCh: number, src: DanteSource): void {
  const cur = d.inputPatch[danteCh - 1]
  d.inputPatch[danteCh - 1] = cur && cur.device === src.device && cur.ch === src.ch ? null : src
}

/** I/O device OUTPUT PATCH: jack ← console Dante output, or clear. */
export function setDeviceOutput(d: DanteState, device: number, jack: number, danteOut: number | null): void {
  d.outputPatch[device][jack - 1] = danteOut
}

/** AUTO SETUP: patch the devices' inputs to DANTE 1-64 in list order (RM p155). */
export function autoSetup(d: DanteState): void {
  const list: DanteSource[] = []
  for (const dev of d.devices) for (let ch = 1; ch <= dev.inputs; ch++) list.push({ device: dev.id, ch })
  d.inputPatch = Array.from({ length: DANTE_CHANNELS }, (_, i) => list[i] ?? null)
}
