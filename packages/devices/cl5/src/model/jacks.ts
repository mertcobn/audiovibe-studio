// The output jacks the CL5 feeds on stage: the Rio3224-D OUTPUT 1-16 (analog, through the Rio's
// OUTPUT PATCH, RM p155-156) and the CL5's own OMNI OUT 1-8 (OUTPUT PORT, OM p16). The Rio's AES/EBU
// outputs 17-24 take no speaker cable. The cables and the speakers are the panel's (audiovibe studio);
// the console only says what signal each jack carries.

import type { ConsoleState } from './console'
import { OMNI_COUNT } from './patch'
import { deviceOutputFeeds, portFeeds } from './outputPorts'
import type { BusFeeds } from './signalPath'
import { zeroRow } from './consoleSources'

type Row = number[]

/** Analog output jacks of the Rio3224-D (OUTPUT 1-16); 17-24 are AES/EBU. */
export const RIO_ANALOG_OUTS = 16

export const rioJack = (n: number) => `RIO${n}`
export const omniJack = (n: number) => `OMNIOUT${n}`
export const RIO_JACKS = Array.from({ length: RIO_ANALOG_OUTS }, (_, i) => rioJack(i + 1))
export const OMNI_JACKS = Array.from({ length: OMNI_COUNT }, (_, i) => omniJack(i + 1))

/** Stage jacks from the Rio's jack rows (index 0 = OUTPUT 1) and the OMNI OUT port rows. */
export function stageJacks(rioRows: Row[], omni: Record<string, Row>, inputs: number): Record<string, Row> {
  const out: Record<string, Row> = {}
  RIO_JACKS.forEach((j, i) => (out[j] = rioRows[i] ?? zeroRow(inputs)))
  for (const j of OMNI_JACKS) out[j] = omni[j] ?? zeroRow(inputs)
  return out
}

/**
 * The signal at every stage jack, as linear gains from each input of the source I/O device:
 * Rio jacks through the Rio's OUTPUT PATCH, OMNI OUT jacks straight from their output port.
 */
export function jackFeeds(c: ConsoleState, rio: number, inputs: number, bus?: BusFeeds): Record<string, Row> {
  return stageJacks(deviceOutputFeeds(c, rio, rio, inputs, bus), portFeeds(c, rio, inputs, OMNI_JACKS, bus), inputs)
}

/** A Rio's analog output jack on stage: "Y1.OUT3" (UNIT ID 1, OUTPUT 3), as the panel names it. */
export const rioOutKey = (unit: number, n: number): string => `Y${unit}.OUT${n}`
