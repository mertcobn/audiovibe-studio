// The output jacks the CL5 feeds on stage: the Rio3224-D OUTPUT 1-16 (analog, through the Rio's
// OUTPUT PATCH, RM p155-156), its AES/EBU OUT 17-24, and the CL5's own OMNI OUT 1-8 and DIGITAL OUT
// (OUTPUT PORT, OM p16). The cables and the speakers are the panel's (audiovibe studio);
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

/** The console's own output ports on its rear jacks: OMNI OUT 1-8, then the two channels of DIGITAL OUT. */
export const REAR_PORTS = [...OMNI_JACKS, 'DIGOUTL', 'DIGOUTR']

/** AES/EBU connectors on a Rio: one XLR carries OUTPUT 17-18, 19-20… The panel names it by its first channel. */
export const aesFirst = (n: number): boolean => n > RIO_ANALOG_OUTS && n % 2 === 1

/**
 * What a listener hears of an AES/EBU cable's two channels: both, added at half level, as a powered speaker
 * with a digital input set to L+R does. TODO(verify): such a speaker can also be set to L or R alone.
 */
export function aesPair(a: Row, b: Row): Row {
  return Array.from({ length: Math.max(a.length, b.length) }, (_, i) => ((a[i] ?? 0) + (b[i] ?? 0)) / 2)
}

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

/** The Rio output jacks this console's Dante OUTPUT PATCH drives ("Y1.OUT3"), in unit and output order. */
export function patchedRioJacks(c: ConsoleState): string[] {
  return Object.entries(c.dante.outputPatch)
    .sort(([a], [b]) => Number(a) - Number(b))
    .flatMap(([unit, patch]) => patch.flatMap((n, k) => (n === null ? [] : [rioOutKey(Number(unit), k + 1)])))
}

/**
 * Two consoles on one network (FOH and monitor, audiovibe studio): a Rio output subscribes to one
 * Dante channel (RM p155-156), so when both consoles patch the same output only one of them drives
 * it. The FOH console (the project's first CL5) keeps it; these are the jacks `mine` gives up.
 * TODO(verify): on a real network the last console to patch the output wins.
 */
export function yieldedJacks(mine: ConsoleState, theirs: ConsoleState, iAmFoh: boolean): string[] {
  if (iAmFoh) return []
  const taken = new Set(patchedRioJacks(theirs))
  return patchedRioJacks(mine).filter((j) => taken.has(j))
}
