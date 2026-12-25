// The columns a signal row starts with: the inputs the console hears. On its own the CL5 hears one
// I/O device (a device ID: its inputs 1…n are columns 0…n-1). In audiovibe studio it hears every Rio
// of the project and its own OMNI IN jacks: a basis lists those inputs ("Y1.5" = Dante device 1,
// input 5; "OMNI3" = OMNI IN 3), one column each, in order. The audio engine uses the same names.

import { consoleDeviceId, deviceNumber } from './dante'

export interface SourceBasis {
  ports: string[]
  index: Map<string, number>
}

/** The source of a signal row: one device ID, or a basis of inputs. */
export type Source = number | SourceBasis

/** Name of input `ch` of Dante device `device`; another CL console's Dante output: "CL2.40". */
export const portKey = (device: number, ch: number): string => (device > consoleDeviceId(0) ? `CL${deviceNumber(device)}.${ch}` : `Y${device}.${ch}`)

/** Name of the console's OMNI IN jack n. */
export const omniInKey = (n: number): string => `OMNI${n}`

export function makeBasis(ports: string[]): SourceBasis {
  return { ports, index: new Map(ports.map((p, i) => [p, i])) }
}

/** Column of a device input in a row, or -1 when the row has no column for it. */
export function sourceColumnOf(src: Source, input: { device: number; ch: number }, inputs: number): number {
  if (typeof src === 'number') return input.device === src && input.ch <= inputs ? input.ch - 1 : -1
  return src.index.get(portKey(input.device, input.ch)) ?? -1
}

/** Column of an OMNI IN jack, or -1. */
export function omniColumnOf(src: Source, n: number): number {
  return typeof src === 'number' ? -1 : (src.index.get(omniInKey(n)) ?? -1)
}
