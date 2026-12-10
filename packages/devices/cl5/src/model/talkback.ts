// The talkback signal (RM p114-116, signal flow on RM p114). The TALKBACK jack on the front panel
// (OM p16) goes through the TALKBACK LEVEL knob and an AD converter; the input port picked in
// INPUT TO TALKBACK (DANTE IN 1-64, OMNI IN 1-8) is added to it; with TALKBACK ON the sum goes onto
// the buses of the ASSIGN field (MIX, MATRIX, STEREO L/R, MONO). The settings live in monitor.ts.
//
// On this site the computer's microphone is the mic on the TALKBACK jack (Mert, decision 45); the
// audio engine applies the TALKBACK LEVEL knob and the AD (engine.ts), so the jack is one column of
// the signal rows at unity (consoleSources.ts "TB IN").

import { omniColumnOf, sourceColumnOf, type Source } from './sourceBasis'
import type { ConsoleState } from './console'
import { sourceColumn, zeroRow } from './consoleSources'

/** The TALKBACK jack after TALKBACK LEVEL and AD, measured by the engine for the TALKBACK IN meter. */
export const TB_PORT = 'TB IN'

/**
 * The device input carried by the INPUT TO TALKBACK port: a DANTE IN port through the DANTE INPUT
 * PATCH. Null when none (an OMNI IN port is a column of its own, talkbackRow).
 */
export function talkbackInputSource(c: ConsoleState): { device: number; ch: number } | null {
  const m = /^DANTE(\d+)$/.exec(c.monitor.talkback.inputPort ?? '')
  return (m && c.dante.inputPatch[Number(m[1]) - 1]) || null
}

/** The talkback signal as a signal row (jack + INPUT TO TALKBACK), whether or not talkback is on. */
export function talkbackRow(c: ConsoleState, device: Source, inputs: number): number[] {
  const row = zeroRow(inputs)
  row[sourceColumn(inputs, 'TB IN')] = 1
  const src = talkbackInputSource(c)
  const omni = /^OMNI(\d+)$/.exec(c.monitor.talkback.inputPort ?? '')
  const col = src ? sourceColumnOf(device, src, inputs) : omni ? omniColumnOf(device, Number(omni[1])) : -1
  if (col >= 0) row[col] += 1
  return row
}

/** True when talkback is on and sent to this bus (RM p116: TALKBACK ON). */
export function talkbackTo(c: ConsoleState, bus: string): boolean {
  const t = c.monitor.talkback
  return t.on && t.assign.includes(bus)
}

/** The TALKBACK jack alone as a signal row, for its meter. */
export function talkbackJackRow(inputs: number): number[] {
  const row = zeroRow(inputs)
  row[sourceColumn(inputs, 'TB IN')] = 1
  return row
}
